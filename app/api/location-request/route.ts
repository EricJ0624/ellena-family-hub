import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { requireAuthUser, requireGroupMember } from '@/lib/api-guards';
import { notifyFamily } from '@/lib/notifications/notify';

// 환경 변수 안전하게 가져오기 (Non-null assertion 제거)
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

// 환경 변수 검증 (런타임 에러 방지)
if (!supabaseUrl || !supabaseServiceKey) {
  throw new Error('필수 환경 변수가 설정되지 않았습니다. NEXT_PUBLIC_SUPABASE_URL과 SUPABASE_SERVICE_ROLE_KEY를 확인해주세요.');
}

// TypeScript 타입 안전성: 환경 변수 체크 후에는 undefined가 아님을 보장
const SUPABASE_URL: string = supabaseUrl;
const SUPABASE_SERVICE_KEY: string = supabaseServiceKey;

// 위치 요청 생성 API
export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAuthUser(request);
    if (authResult instanceof NextResponse) return authResult;
    const { user } = authResult;

    const body = await request.json();
    const targetId = typeof body.targetId === 'string' ? body.targetId.trim() : body.targetId;
    const requesterId = typeof body.requesterId === 'string' ? body.requesterId.trim() : body.requesterId;
    const groupId = typeof body.groupId === 'string' ? body.groupId.trim() : body.groupId;
    const requestTypeRaw = typeof body.requestType === 'string' ? body.requestType.trim() : 'where';
    const requestType = requestTypeRaw === 'come_here' ? 'come_here' : 'where';
    const destinationLat = body.destinationLat != null ? Number(body.destinationLat) : null;
    const destinationLng = body.destinationLng != null ? Number(body.destinationLng) : null;

    if (!targetId || !requesterId || !groupId) {
      return NextResponse.json(
        { error: 'targetId, requesterId, groupId가 필요합니다.' },
        { status: 400 }
      );
    }

    if (requesterId !== user.id) {
      return NextResponse.json(
        { error: '요청자 정보가 올바르지 않습니다.' },
        { status: 403 }
      );
    }

    if (targetId === requesterId) {
      return NextResponse.json(
        { error: '자기 자신에게 위치 요청을 보낼 수 없습니다.' },
        { status: 400 }
      );
    }

    if (requestType === 'come_here') {
      if (
        destinationLat == null ||
        destinationLng == null ||
        !Number.isFinite(destinationLat) ||
        !Number.isFinite(destinationLng)
      ) {
        return NextResponse.json(
          { error: '일루와 요청에는 destinationLat, destinationLng가 필요합니다.' },
          { status: 400 }
        );
      }
    }

    const memberCheck = await requireGroupMember(user.id, groupId);
    if (memberCheck instanceof NextResponse) return memberCheck;

    // Service role key를 사용하여 RLS 우회 (서버 사이드 검증)
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    });

    // 대상 사용자가 같은 그룹에 속하는지 확인
    const { data: groupData, error: groupError } = await supabase
      .from('groups')
      .select('owner_id')
      .eq('id', groupId)
      .single();

    if (groupError || !groupData) {
      return NextResponse.json(
        { error: '그룹을 찾을 수 없습니다.' },
        { status: 404 }
      );
    }

    // .single()은 0건이면 null, 2건 이상이면 에러로 null 반환 → 멤버인데 중복 행 시 잘못 거절됨. limit(1)로 존재 여부만 확인
    const { data: membershipRows, error: membershipError } = await supabase
      .from('memberships')
      .select('user_id')
      .eq('group_id', groupId)
      .eq('user_id', targetId)
      .limit(1);

    if (membershipError) {
      console.error('위치 요청 API memberships 조회 오류:', membershipError);
      return NextResponse.json(
        { error: '멤버 확인 중 오류가 발생했습니다.', details: membershipError.message },
        { status: 500 }
      );
    }

    const isMember = membershipRows != null && membershipRows.length > 0;
    const isTargetOwner = (groupData.owner_id && String(groupData.owner_id).toLowerCase() === String(targetId).toLowerCase());
    if (!isMember && !isTargetOwner) {
      return NextResponse.json(
        { error: '대상 사용자는 해당 그룹의 멤버가 아닙니다.' },
        { status: 400 }
      );
    }

    // 이미 pending 요청이 있는지 확인
    const { data: existingRequest } = await supabase
      .from('location_requests')
      .select('id, status')
      .eq('requester_id', requesterId)
      .eq('target_id', targetId)
      .eq('group_id', groupId)
      .eq('status', 'pending')
      .single();

    if (existingRequest) {
      return NextResponse.json(
        { error: '이미 보류 중인 위치 요청이 있습니다.' },
        { status: 409 }
      );
    }

    // 이미 승인된 요청이 있는지 확인
    const { data: acceptedRequest } = await supabase
      .from('location_requests')
      .select('id')
      .or(`and(requester_id.eq.${requesterId},target_id.eq.${targetId}),and(requester_id.eq.${targetId},target_id.eq.${requesterId})`)
      .eq('group_id', groupId)
      .eq('status', 'accepted')
      .neq('request_type', 'im_here')
      .single();

    if (acceptedRequest) {
      return NextResponse.json(
        { error: '이미 승인된 위치 공유 관계가 있습니다.' },
        { status: 409 }
      );
    }

    // 위치 요청 생성 (1시간 후 만료)
    const insertRow: Record<string, unknown> = {
      requester_id: requesterId,
      target_id: targetId,
      group_id: groupId,
      status: 'pending',
      request_type: requestType,
      expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    };
    if (requestType === 'come_here') {
      insertRow.destination_lat = destinationLat;
      insertRow.destination_lng = destinationLng;
    }

    const { data, error } = await supabase
      .from('location_requests')
      .insert(insertRow)
      .select()
      .single();

    if (error) {
      console.error('위치 요청 생성 오류:', error);
      return NextResponse.json(
        { error: '위치 요청 생성에 실패했습니다.', details: error.message },
        { status: 500 }
      );
    }

    // 요청자 정보 조회 (푸시 알림용)
    const { data: requesterProfile } = await supabase
      .from('profiles')
      .select('nickname, email')
      .eq('id', requesterId)
      .single();

    const requesterName = requesterProfile?.nickname || requesterProfile?.email || '알 수 없음';

    // 알림 직접 발송 (APP_URL self-fetch 제거 — 배포에서도 동작). 실패해도 요청은 성공.
    try {
      const isComeHere = requestType === 'come_here';
      const result = await notifyFamily({
        groupId,
        actorUserId: requesterId,
        recipientUserIds: [targetId],
        widgetKey: 'location',
        eventType: 'LOCATION_REQUEST',
        title: isComeHere ? '📍 일루와 요청' : '📍 위치 요청',
        body: isComeHere
          ? `${requesterName}님이 당신에게 일루와를 요청했습니다.`
          : `${requesterName}님이 당신의 위치를 요청했습니다.`,
        url: '/dashboard?locationRequest=' + data.id,
        entityId: data.id,
        payload: { requestId: data.id, requestType, name: requesterName },
        messageKey: isComeHere ? 'LOCATION_COME_HERE' : 'LOCATION_REQUEST',
        messageParams: { name: requesterName },
        tag: data.id,
      });
      if (result.pushSent === 0) {
        console.warn('위치 요청 알림: 푸시 미전송(토큰 없음/설정 off/실패)', result);
      }
    } catch (pushError) {
      console.warn('위치 요청 알림 전송 중 오류 (요청은 성공):', pushError);
    }

    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : '알 수 없는 오류';
    console.error('위치 요청 API 오류:', error);
    return NextResponse.json(
      { error: '서버 오류가 발생했습니다.', details: errorMessage },
      { status: 500 }
    );
  }
}

// 위치 요청 목록 조회 API
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const type = searchParams.get('type'); // 'sent' | 'received' | 'all'
    const groupId = searchParams.get('groupId');

    if (!userId || !groupId) {
      return NextResponse.json(
        { error: 'userId와 groupId가 필요합니다.' },
        { status: 400 }
      );
    }

    const authResult = await requireAuthUser(request);
    if (authResult instanceof NextResponse) return authResult;
    const { user } = authResult;

    if (userId !== user.id) {
      return NextResponse.json(
        { error: '요청자 정보가 올바르지 않습니다.' },
        { status: 403 }
      );
    }

    const memberCheck = await requireGroupMember(user.id, groupId);
    if (memberCheck instanceof NextResponse) return memberCheck;

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    });

    // profiles 테이블 조인을 위해 별도로 조회
    let query = supabase
      .from('location_requests')
      .select('*')
      .eq('group_id', groupId)
      .order('created_at', { ascending: false });

    // 타입에 따라 필터링
    if (type === 'sent') {
      query = query.eq('requester_id', userId);
    } else if (type === 'received') {
      query = query.eq('target_id', userId);
    } else {
      // all: 요청자 또는 대상자인 모든 요청
      query = query.or(`requester_id.eq.${userId},target_id.eq.${userId}`);
    }

    const { data, error } = await query;

    if (error) {
      console.error('위치 요청 조회 오류:', error);
      return NextResponse.json(
        { error: '위치 요청 조회에 실패했습니다.', details: error.message },
        { status: 500 }
      );
    }

    // 사용자 정보 조회 (profiles 테이블 또는 auth.users)
    if (data && data.length > 0) {
      const userIds = new Set<string>();
      data.forEach((req: any) => {
        userIds.add(req.requester_id);
        userIds.add(req.target_id);
      });

      // profiles 테이블에서 사용자 정보 조회
      const { data: profilesData } = await supabase
        .from('profiles')
        .select('id, email, nickname')
        .in('id', Array.from(userIds));

      const profilesMap = new Map(
        (profilesData || []).map((p: any) => [p.id, p])
      );

      // 요청 데이터에 사용자 정보 추가
      const enrichedData = data.map((req: any) => ({
        ...req,
        requester: profilesMap.get(req.requester_id) || {
          id: req.requester_id,
          email: req.requester_id,
          nickname: null
        },
        target: profilesMap.get(req.target_id) || {
          id: req.target_id,
          email: req.target_id,
          nickname: null
        }
      }));

      return NextResponse.json({ success: true, data: enrichedData }, { status: 200 });
    }

    return NextResponse.json({ success: true, data: [] }, { status: 200 });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : '알 수 없는 오류';
    console.error('위치 요청 조회 API 오류:', error);
    return NextResponse.json(
      { error: '서버 오류가 발생했습니다.', details: errorMessage },
      { status: 500 }
    );
  }
}

