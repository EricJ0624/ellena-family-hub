import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServerClient } from '@/lib/api-helpers';
import { requireAuthUser, requireSystemAdmin } from '@/lib/api-guards';
import { writeAdminAuditLog, getAuditRequestMeta } from '@/lib/admin-audit';
import { DASHBOARD_WIDGET_KEYS, type DashboardWidgetKey } from '@/lib/widgets/types';
import { isValidLang } from '@/lib/language-fonts';

const BUCKET = 'showroom-preview-videos';
const MAX_BYTES = 20 * 1024 * 1024;
const SIGNED_URL_SECONDS = 60 * 10;

const ALLOWED_TYPES = new Map<string, string>([
  ['video/mp4', 'mp4'],
  ['video/webm', 'webm'],
]);

type PreviewRow = {
  id: string;
  widget_key: string;
  lang: string;
  storage_path: string;
  prefer_video: boolean;
  created_at: string;
};

function isWidgetKey(value: string): value is DashboardWidgetKey {
  return (DASHBOARD_WIDGET_KEYS as readonly string[]).includes(value);
}

const VIDEO_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function extensionFromContentType(contentType: string): string | null {
  return ALLOWED_TYPES.get(contentType) ?? null;
}

function isOwnedStoragePath(widgetKey: string, lang: string, path: string, extension: string): boolean {
  const expected = new RegExp(
    `^${widgetKey.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/${lang.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/\\d+\\.${extension}$`,
  );
  return expected.test(path);
}

async function ensureBucket(
  supabase: ReturnType<typeof getSupabaseServerClient>,
  options?: { alignLimits?: boolean },
) {
  const { data } = await supabase.storage.getBucket(BUCKET);
  if (!data) {
    const { error } = await supabase.storage.createBucket(BUCKET, {
      public: false,
      fileSizeLimit: MAX_BYTES,
      allowedMimeTypes: [...ALLOWED_TYPES.keys()],
    });
    return error;
  }
  if (options?.alignLimits) {
    // 기존 버킷도 20MB·허용 MIME에 맞춤 (공개/RLS 정책은 변경하지 않음)
    const { error } = await supabase.storage.updateBucket(BUCKET, {
      public: false,
      fileSizeLimit: MAX_BYTES,
      allowedMimeTypes: [...ALLOWED_TYPES.keys()],
    });
    if (error) {
      console.warn('쇼룸 미리보기 버킷 한도 갱신 경고:', error.message);
    }
  }
  return null;
}

async function guard(request: NextRequest) {
  const authResult = await requireAuthUser(request);
  if (authResult instanceof NextResponse) return authResult;
  const adminCheck = await requireSystemAdmin(authResult.user.id);
  if (adminCheck instanceof NextResponse) return adminCheck;
  return authResult.user;
}

export async function GET(request: NextRequest) {
  try {
    const user = await guard(request);
    if (user instanceof NextResponse) return user;

    const supabase = getSupabaseServerClient();
    const bucketError = await ensureBucket(supabase);
    if (bucketError) {
      console.error('쇼룸 미리보기 버킷 오류:', bucketError);
      return NextResponse.json({ error: '미리보기 저장소를 준비하지 못했습니다.' }, { status: 500 });
    }

    const { data, error } = await supabase
      .from('showroom_preview_videos')
      .select('id, widget_key, lang, storage_path, prefer_video, created_at')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('쇼룸 미리보기 조회 오류:', error);
      return NextResponse.json({ error: '미리보기 영상을 불러오지 못했습니다.' }, { status: 500 });
    }

    const { data: publications, error: publicationError } = await supabase
      .from('showroom_preview_lang_publications')
      .select('lang, published')
      .eq('published', true);
    if (publicationError) {
      console.error('쇼룸 언어 공개 조회 오류:', publicationError);
      return NextResponse.json({ error: '미리보기 영상을 불러오지 못했습니다.' }, { status: 500 });
    }

    const rows = (data ?? []) as PreviewRow[];
    const videos = await Promise.all(
      rows.map(async (row) => {
        const { data: signed } = await supabase.storage
          .from(BUCKET)
          .createSignedUrl(row.storage_path, SIGNED_URL_SECONDS);
        return {
          id: row.id,
          widgetKey: row.widget_key,
          lang: row.lang,
          url: signed?.signedUrl ?? null,
          preferVideo: row.prefer_video === true,
        };
      }),
    );

    const publishedLangs = ((publications ?? []) as { lang: string }[])
      .map((row) => row.lang)
      .filter((lang) => isValidLang(lang) && lang !== 'ko');

    return NextResponse.json({ videos, publishedLangs });
  } catch (error) {
    console.error('쇼룸 미리보기 조회 실패:', error);
    return NextResponse.json({ error: '미리보기 영상을 불러오지 못했습니다.' }, { status: 500 });
  }
}

/**
 * phase=init → Storage signed upload URL 발급 (파일 본문은 API를 거치지 않음)
 * phase=complete → 업로드된 path만 DB에 기록
 */
export async function POST(request: NextRequest) {
  try {
    const user = await guard(request);
    if (user instanceof NextResponse) return user;

    const body = (await request.json().catch(() => null)) as {
      phase?: unknown;
      widgetKey?: unknown;
      lang?: unknown;
      contentType?: unknown;
      fileSize?: unknown;
      storagePath?: unknown;
    } | null;

    const phase = body?.phase === 'complete' ? 'complete' : body?.phase === 'init' ? 'init' : null;
    const widgetKey = typeof body?.widgetKey === 'string' ? body.widgetKey : '';
    const lang = typeof body?.lang === 'string' ? body.lang : '';

    if (!phase || !isWidgetKey(widgetKey) || !isValidLang(lang)) {
      return NextResponse.json({ error: '위젯 또는 언어가 올바르지 않습니다.' }, { status: 400 });
    }

    const supabase = getSupabaseServerClient();
    const bucketError = await ensureBucket(supabase, { alignLimits: true });
    if (bucketError) {
      console.error('쇼룸 미리보기 버킷 오류:', bucketError);
      return NextResponse.json({ error: '미리보기 저장소를 준비하지 못했습니다.' }, { status: 500 });
    }

    if (phase === 'init') {
      const contentType = typeof body?.contentType === 'string' ? body.contentType : '';
      const fileSize = typeof body?.fileSize === 'number' ? body.fileSize : NaN;
      const extension = extensionFromContentType(contentType);
      if (!extension) {
        return NextResponse.json({ error: 'mp4 또는 webm 파일만 올릴 수 있습니다.' }, { status: 400 });
      }
      if (!Number.isFinite(fileSize) || fileSize <= 0 || fileSize > MAX_BYTES) {
        return NextResponse.json({ error: '영상은 20MB 이하만 저장할 수 있습니다.' }, { status: 400 });
      }

      const storagePath = `${widgetKey}/${lang}/${Date.now()}.${extension}`;
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUploadUrl(storagePath);
      if (error || !data?.token || !data.path) {
        console.error('쇼룸 미리보기 업로드 URL 오류:', error);
        return NextResponse.json({ error: '영상을 저장하지 못했습니다.' }, { status: 500 });
      }

      return NextResponse.json({
        bucket: BUCKET,
        path: data.path,
        token: data.token,
        contentType,
      });
    }

    const storagePath = typeof body?.storagePath === 'string' ? body.storagePath : '';
    const contentType =
      typeof body?.contentType === 'string' && ALLOWED_TYPES.has(body.contentType)
        ? body.contentType
        : storagePath.endsWith('.webm')
          ? 'video/webm'
          : 'video/mp4';
    const extension = extensionFromContentType(contentType);
    if (!extension || !isOwnedStoragePath(widgetKey, lang, storagePath, extension)) {
      return NextResponse.json({ error: '영상 경로가 올바르지 않습니다.' }, { status: 400 });
    }

    const { data: objectExists, error: objectError } = await supabase.storage.from(BUCKET).exists(storagePath);
    if (objectError) {
      console.error('쇼룸 미리보기 객체 확인 오류:', objectError);
      return NextResponse.json({ error: '영상을 저장하지 못했습니다.' }, { status: 500 });
    }
    if (!objectExists) {
      return NextResponse.json({ error: '업로드된 영상을 찾지 못했습니다.' }, { status: 400 });
    }

    const { data: existing, error: existingError } = await supabase
      .from('showroom_preview_videos')
      .select('id, storage_path')
      .eq('widget_key', widgetKey)
      .eq('lang', lang)
      .maybeSingle();
    if (existingError) {
      console.error('쇼룸 미리보기 조회 오류:', existingError);
      return NextResponse.json({ error: '영상을 저장하지 못했습니다.' }, { status: 500 });
    }

    const previous = existing as { id: string; storage_path: string } | null;
    const { error: saveError } = previous
      ? await supabase
          .from('showroom_preview_videos')
          .update({ storage_path: storagePath, created_by: user.id, created_at: new Date().toISOString() })
          .eq('id', previous.id)
      : await supabase.from('showroom_preview_videos').insert({
          widget_key: widgetKey,
          lang,
          storage_path: storagePath,
          created_by: user.id,
        });

    if (saveError) {
      await supabase.storage.from(BUCKET).remove([storagePath]);
      console.error('쇼룸 미리보기 기록 오류:', saveError);
      return NextResponse.json({ error: '영상을 저장하지 못했습니다.' }, { status: 500 });
    }

    if (previous?.storage_path && previous.storage_path !== storagePath) {
      await supabase.storage.from(BUCKET).remove([previous.storage_path]);
    }

    const meta = getAuditRequestMeta(request);
    await writeAdminAuditLog(supabase, {
      adminId: user.id,
      action: 'showroom_preview_save',
      resourceType: 'showroom_preview_video',
      resourceId: `${widgetKey}:${lang}`,
      details: { widgetKey, lang },
      ...meta,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('쇼룸 미리보기 저장 실패:', error);
    return NextResponse.json({ error: '영상을 저장하지 못했습니다.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await guard(request);
    if (user instanceof NextResponse) return user;

    const body = (await request.json().catch(() => null)) as { id?: unknown } | null;
    const id = typeof body?.id === 'string' ? body.id : '';
    if (!VIDEO_ID.test(id)) {
      return NextResponse.json({ error: '삭제할 영상이 없습니다.' }, { status: 400 });
    }

    const supabase = getSupabaseServerClient();
    const { data, error } = await supabase
      .from('showroom_preview_videos')
      .select('id, widget_key, lang, storage_path')
      .eq('id', id)
      .maybeSingle();
    if (error || !data) {
      return NextResponse.json({ error: '삭제할 영상이 없습니다.' }, { status: 404 });
    }

    const row = data as { id: string; widget_key: string; lang: string; storage_path: string };
    const { error: deleteError } = await supabase.from('showroom_preview_videos').delete().eq('id', id);
    if (deleteError) {
      console.error('쇼룸 미리보기 삭제 오류:', deleteError);
      return NextResponse.json({ error: '영상을 삭제하지 못했습니다.' }, { status: 500 });
    }
    await supabase.storage.from(BUCKET).remove([row.storage_path]);

    const meta = getAuditRequestMeta(request);
    await writeAdminAuditLog(supabase, {
      adminId: user.id,
      action: 'showroom_preview_delete',
      resourceType: 'showroom_preview_video',
      resourceId: id,
      details: { widgetKey: row.widget_key, lang: row.lang },
      ...meta,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('쇼룸 미리보기 삭제 실패:', error);
    return NextResponse.json({ error: '영상을 삭제하지 못했습니다.' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await guard(request);
    if (user instanceof NextResponse) return user;

    const body = (await request.json().catch(() => null)) as {
      lang?: unknown;
      published?: unknown;
      id?: unknown;
      preferVideo?: unknown;
    } | null;

    const supabase = getSupabaseServerClient();
    const meta = getAuditRequestMeta(request);

    // 위젯+언어: 사용자에게 영상 우선 여부
    if (typeof body?.id === 'string' && typeof body?.preferVideo === 'boolean') {
      const id = body.id;
      if (!VIDEO_ID.test(id)) {
        return NextResponse.json({ error: '영상을 찾을 수 없습니다.' }, { status: 400 });
      }
      const { data: row, error: findError } = await supabase
        .from('showroom_preview_videos')
        .select('id, widget_key, lang')
        .eq('id', id)
        .maybeSingle();
      if (findError || !row) {
        return NextResponse.json({ error: '영상을 찾을 수 없습니다.' }, { status: 404 });
      }
      const { error } = await supabase
        .from('showroom_preview_videos')
        .update({ prefer_video: body.preferVideo })
        .eq('id', id);
      if (error) {
        console.error('쇼룸 영상우선 저장 오류:', error);
        return NextResponse.json({ error: '영상우선 설정을 저장하지 못했습니다.' }, { status: 500 });
      }
      const preview = row as { id: string; widget_key: string; lang: string };
      await writeAdminAuditLog(supabase, {
        adminId: user.id,
        action: 'showroom_preview_prefer_video',
        resourceType: 'showroom_preview_video',
        resourceId: id,
        details: {
          widgetKey: preview.widget_key,
          lang: preview.lang,
          preferVideo: body.preferVideo,
        },
        ...meta,
      });
      return NextResponse.json({ ok: true });
    }

    const lang = typeof body?.lang === 'string' ? body.lang : '';
    const published = body?.published;
    if (!isValidLang(lang) || lang === 'ko' || typeof published !== 'boolean') {
      return NextResponse.json({ error: '공개할 언어가 올바르지 않습니다.' }, { status: 400 });
    }

    const { error } = await supabase.from('showroom_preview_lang_publications').upsert({
      lang,
      published,
      updated_by: user.id,
      updated_at: new Date().toISOString(),
    });
    if (error) {
      console.error('쇼룸 언어 공개 저장 오류:', error);
      return NextResponse.json({ error: '언어 공개 설정을 저장하지 못했습니다.' }, { status: 500 });
    }

    await writeAdminAuditLog(supabase, {
      adminId: user.id,
      action: 'showroom_preview_publish',
      resourceType: 'showroom_preview_lang',
      resourceId: lang,
      details: { lang, published },
      ...meta,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('쇼룸 설정 저장 실패:', error);
    return NextResponse.json({ error: '설정을 저장하지 못했습니다.' }, { status: 500 });
  }
}
