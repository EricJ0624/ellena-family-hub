-- 베타 기간 중 그룹 소유 1개 제한 + 할인 코드 사용 앱당 유저 1회 제한
-- 1) create_group: beta_period_enabled = true이면 비시스템관리자는 앱당 소유 1개로 제한
-- 2) billing_promo_redemptions: (app_id, user_id) 유니크 인덱스 → 한 앱에서 계정당 한 그룹만 50% 할인

-- ─── 1. create_group 갱신 ─────────────────────────────────────────────────────

DROP FUNCTION IF EXISTS public.create_group(text, text);
DROP FUNCTION IF EXISTS public.create_group(text, text, uuid);
DROP FUNCTION IF EXISTS public.create_group(text, text, uuid, boolean);
DROP FUNCTION IF EXISTS public.create_group(text, text, uuid, boolean, text);

CREATE FUNCTION public.create_group(
  group_name text,
  invite_code_param text,
  owner_id_param uuid DEFAULT NULL,
  display_name_pending_param boolean DEFAULT false,
  app_id_param text DEFAULT 'hearth_family'
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  new_group_id UUID;
  current_uid UUID;
  final_owner_id UUID;
  final_name TEXT;
  final_pending BOOLEAN;
  final_app_id TEXT;
  owned_count INTEGER;
  beta_on BOOLEAN;
BEGIN
  current_uid := auth.uid();
  IF current_uid IS NULL THEN
    RAISE EXCEPTION 'User must be authenticated';
  END IF;

  final_app_id := COALESCE(NULLIF(trim(app_id_param), ''), 'hearth_family');
  IF final_app_id NOT IN ('hearth_family', 'hearth_couple', 'hearth_biker', 'hearth_camper') THEN
    RAISE EXCEPTION 'invalid app_id';
  END IF;

  IF owner_id_param IS NOT NULL THEN
    IF owner_id_param != current_uid THEN
      RAISE EXCEPTION 'owner_id must match authenticated user';
    END IF;
    final_owner_id := owner_id_param;
  ELSE
    final_owner_id := current_uid;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(current_uid::text || ':' || final_app_id, 0));

  IF NOT public.is_system_admin(current_uid)
     AND public.user_has_only_suspended_groups(current_uid) THEN
    RAISE EXCEPTION 'ALL_GROUPS_SUSPENDED';
  END IF;

  SELECT count(*)::integer INTO owned_count
  FROM public.groups g
  WHERE g.owner_id = final_owner_id AND g.app_id = final_app_id;

  IF NOT public.is_system_admin(current_uid) AND owned_count > 0 THEN
    -- 연타 방지 (기존)
    IF EXISTS (
      SELECT 1 FROM public.groups g
      WHERE g.owner_id = final_owner_id
        AND g.app_id = final_app_id
        AND g.created_at > (now() - interval '15 seconds')
    ) THEN
      RAISE EXCEPTION 'GROUP_CREATE_BURST';
    END IF;

    -- 베타 기간 중 소유 그룹 1개 초과 방지 (신규)
    SELECT p.beta_period_enabled INTO beta_on
    FROM public.billing_plans p
    WHERE p.app_id = final_app_id;

    IF COALESCE(beta_on, true) THEN
      RAISE EXCEPTION 'GROUP_BETA_LIMIT';
    END IF;
  END IF;

  final_pending := COALESCE(display_name_pending_param, false);
  IF final_pending THEN
    final_name := '__display_name_pending__';
  ELSE
    final_name := NULLIF(trim(group_name), '');
    IF final_name IS NULL THEN
      RAISE EXCEPTION 'group_name is required when display_name_pending is false';
    END IF;
  END IF;

  INSERT INTO public.groups (name, invite_code, owner_id, display_name_pending, app_id)
  VALUES (final_name, invite_code_param, final_owner_id, final_pending, final_app_id)
  RETURNING id INTO new_group_id;

  INSERT INTO public.memberships (user_id, group_id, role)
  VALUES (final_owner_id, new_group_id, 'ADMIN')
  ON CONFLICT (user_id, group_id) DO NOTHING;

  RETURN new_group_id;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.create_group(text, text, uuid, boolean, text) TO authenticated, service_role;

-- ─── 2. billing_promo_redemptions: 앱당 유저 1회 할인 유니크 제약 ─────────────

-- 기존 group_id 기준 유니크는 유지하고, user_id 기준 유니크를 추가한다.
-- 레이스 컨디션 방지용 DB 레벨 제약.
CREATE UNIQUE INDEX IF NOT EXISTS idx_billing_promo_redemptions_app_user
  ON public.billing_promo_redemptions (app_id, user_id);
