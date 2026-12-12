/**
 * POST /api/admin/billing/beta-notice
 * 베타 자격자에게 출시 안내 이메일을 일괄 발송합니다.
 *
 * Body: { appId: string, launchDate: string (YYYY-MM-DD), force?: boolean }
 *   force=true 이면 24시간 쿨다운을 무시하고 재발송.
 *
 * 필수 환경 변수: RESEND_API_KEY, RESEND_FROM
 *
 * GET /api/admin/billing/beta-notice?appId=...
 * 앱별 마지막 발송 시각 조회.
 */
import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServerClient } from '@/lib/api-helpers';
import { requireAuthUser, requireSystemAdmin } from '@/lib/api-guards';
import { APP_ID_LABELS, isAppId, type AppId } from '@/lib/apps';
import { listQualifiedBetaTesterIds } from '@/lib/beta-testers';
import { isValidLaunchDate, sendBetaLaunchNoticeBatch } from '@/lib/email-resend';
import { getAuditRequestMeta, writeAdminAuditLog } from '@/lib/admin-audit';

export const dynamic = 'force-dynamic';

/** 중복 발송 방지 쿨다운 (24시간) */
const COOLDOWN_MS = 24 * 60 * 60 * 1000;

// ─────────────────────────────────────────────
// GET — 마지막 발송 시각 조회
// ─────────────────────────────────────────────
export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuthUser(request);
    if (authResult instanceof NextResponse) return authResult;
    const adminCheck = await requireSystemAdmin(authResult.user.id);
    if (adminCheck instanceof NextResponse) return adminCheck;

    const appId = request.nextUrl.searchParams.get('appId')?.trim() ?? '';
    if (!isAppId(appId)) {
      return NextResponse.json({ error: '유효한 appId가 필요합니다.' }, { status: 400 });
    }

    const supabase = getSupabaseServerClient();
    const { data, error } = await supabase
      .from('billing_plans')
      .select('beta_notice_sent_at')
      .eq('app_id', appId)
      .maybeSingle();
    if (error) throw error;

    return NextResponse.json({
      success: true,
      lastSentAt: data?.beta_notice_sent_at ?? null,
    });
  } catch (err) {
    console.error('beta-notice GET 오류:', err);
    return NextResponse.json({ error: '조회에 실패했습니다.' }, { status: 500 });
  }
}

// ─────────────────────────────────────────────
// POST — 일괄 발송
// ─────────────────────────────────────────────
export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAuthUser(request);
    if (authResult instanceof NextResponse) return authResult;
    const { user } = authResult;
    const adminCheck = await requireSystemAdmin(user.id);
    if (adminCheck instanceof NextResponse) return adminCheck;

    const body = await request.json().catch(() => ({}));
    if (!isAppId(body.appId)) {
      return NextResponse.json({ error: '유효한 appId가 필요합니다.' }, { status: 400 });
    }
    if (!isValidLaunchDate(body.launchDate)) {
      return NextResponse.json(
        { error: '출시일(launchDate)이 필요합니다. YYYY-MM-DD 형식이어야 합니다.' },
        { status: 400 },
      );
    }

    // Resend API 키 확인
    if (!process.env.RESEND_API_KEY) {
      return NextResponse.json(
        { error: 'RESEND_API_KEY 환경 변수가 설정되지 않았습니다.' },
        { status: 503 },
      );
    }

    const appId = body.appId as AppId;
    const launchDate = body.launchDate as string;
    const force = body.force === true;
    const supabase = getSupabaseServerClient();

    // 24시간 쿨다운 체크
    if (!force) {
      const { data: plan } = await supabase
        .from('billing_plans')
        .select('beta_notice_sent_at')
        .eq('app_id', appId)
        .maybeSingle();
      if (plan?.beta_notice_sent_at) {
        const elapsed = Date.now() - new Date(plan.beta_notice_sent_at).getTime();
        if (elapsed < COOLDOWN_MS) {
          const remainingMin = Math.ceil((COOLDOWN_MS - elapsed) / 60_000);
          return NextResponse.json(
            {
              error: `마지막 발송으로부터 24시간이 지나지 않았습니다. (${remainingMin}분 후 재발송 가능)`,
              code: 'cooldown',
              lastSentAt: plan.beta_notice_sent_at,
            },
            { status: 429 },
          );
        }
      }
    }

    // 베타 자격자 + 그룹 소유자 + 시스템 관리자
    const [qualifiedIds, ownedGroupsResult, systemAdminsResult] = await Promise.all([
      listQualifiedBetaTesterIds(appId),
      supabase.from('groups').select('owner_id').eq('app_id', appId),
      supabase.from('system_admins').select('user_id'),
    ]);
    if (ownedGroupsResult.error) throw ownedGroupsResult.error;
    if (systemAdminsResult.error) throw systemAdminsResult.error;

    const ownerIds = new Set<string>();
    for (const row of ownedGroupsResult.data ?? []) {
      if (row.owner_id) ownerIds.add(row.owner_id);
    }

    const systemAdminIds = new Set<string>();
    for (const row of systemAdminsResult.data ?? []) {
      if (row.user_id) systemAdminIds.add(row.user_id);
    }

    const appName = APP_ID_LABELS[appId] ?? appId;
    const CHUNK = 10;
    type NoticeRecipient = {
      email: string;
      lang: string;
      isOwner: boolean;
      adminPreview?: boolean;
    };
    const batchItems: NoticeRecipient[] = [];

    // 자격자 + 시스템 관리자 프로필/이메일을 한 번에 조회
    const lookupIds = Array.from(new Set([...qualifiedIds, ...systemAdminIds]));
    const langByUserId = new Map<string, string>();
    if (lookupIds.length > 0) {
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, preferred_language')
        .in('id', lookupIds);
      for (const profile of profiles ?? []) {
        if (profile.id && profile.preferred_language) {
          langByUserId.set(profile.id, profile.preferred_language);
        }
      }
    }

    const emailByUserId = new Map<string, string>();
    for (let i = 0; i < lookupIds.length; i += CHUNK) {
      const chunk = lookupIds.slice(i, i + CHUNK);
      const results = await Promise.all(
        chunk.map((id) => supabase.auth.admin.getUserById(id)),
      );
      for (const result of results) {
        if (result.error || !result.data.user) continue;
        const { id, email } = result.data.user;
        if (!email) continue;
        emailByUserId.set(id, email);
      }
    }

    // 일반 베타 자격자 (시스템 관리자는 제외 — 아래에서 확인용 2통으로 발송)
    for (const id of qualifiedIds) {
      if (systemAdminIds.has(id)) continue;
      const email = emailByUserId.get(id);
      if (!email) continue;
      batchItems.push({
        email,
        lang: langByUserId.get(id) ?? 'en',
        isOwner: ownerIds.has(id),
      });
    }

    const ownerCount = batchItems.filter((u) => u.isOwner).length;
    const memberCount = batchItems.length - ownerCount;

    // 시스템 관리자: 소유자용 + 멤버용 미리보기 각 1통
    let adminPreviewCount = 0;
    for (const adminId of systemAdminIds) {
      const email = emailByUserId.get(adminId);
      if (!email) continue;
      const lang = langByUserId.get(adminId) ?? 'ko';
      batchItems.push({ email, lang, isOwner: true, adminPreview: true });
      batchItems.push({ email, lang, isOwner: false, adminPreview: true });
      adminPreviewCount += 2;
    }

    if (batchItems.length === 0) {
      return NextResponse.json({
        success: true,
        sentCount: 0,
        failedCount: 0,
        ownerCount: 0,
        memberCount: 0,
        adminPreviewCount: 0,
      });
    }

    const { sent, failed } = await sendBetaLaunchNoticeBatch(
      batchItems.map(({ email, lang, isOwner, adminPreview }) => ({
        to: email,
        lang,
        appName,
        launchDate,
        isOwner,
        adminPreview,
      })),
    );

    // 1건이라도 성공했을 때만 쿨다운 시각 기록 (전부 실패 시 재시도 가능해야 함)
    const sentAt = new Date().toISOString();
    if (sent > 0) {
      await supabase
        .from('billing_plans')
        .update({ beta_notice_sent_at: sentAt, updated_at: sentAt })
        .eq('app_id', appId);
    }

    const meta = getAuditRequestMeta(request);
    await writeAdminAuditLog(supabase, {
      adminId: user.id,
      action: 'CREATE',
      resourceType: 'beta_notice_email',
      resourceId: appId,
      details: {
        appId,
        launchDate,
        sentCount: sent,
        failedCount: failed,
        ownerCount,
        memberCount,
        adminPreviewCount,
        force,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    if (sent === 0 && failed > 0) {
      return NextResponse.json(
        {
          error: '이메일 발송에 모두 실패했습니다. Resend 설정을 확인해 주세요.',
          sentCount: 0,
          failedCount: failed,
          ownerCount,
          memberCount,
          adminPreviewCount,
        },
        { status: 502 },
      );
    }

    return NextResponse.json({
      success: true,
      sentCount: sent,
      failedCount: failed,
      ownerCount,
      memberCount,
      adminPreviewCount,
    });
  } catch (err) {
    console.error('beta-notice POST 오류:', err);
    const message = err instanceof Error ? err.message : '이메일 발송에 실패했습니다.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
