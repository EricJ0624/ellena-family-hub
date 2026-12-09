-- 관리자 쇼룸 미리보기 영상. 대시보드 입장 권한과 무관.
-- 클라이언트 역할에는 권한을 주지 않는다. 서버 service role API만 읽고 쓴다.

create table if not exists public.showroom_preview_videos (
  id uuid primary key default gen_random_uuid(),
  widget_key text not null,
  lang text not null,
  storage_path text not null,
  -- false = 코드 연출 우선, true = 가족 쇼룸에서 영상 우선
  prefer_video boolean not null default false,
  created_by uuid not null,
  created_at timestamptz not null default now(),
  constraint showroom_preview_videos_widget_lang_key unique (widget_key, lang)
);

-- 기존 DB 호환
alter table public.showroom_preview_videos
  add column if not exists prefer_video boolean not null default false;

alter table public.showroom_preview_videos enable row level security;

revoke all on table public.showroom_preview_videos from anon, authenticated;

comment on table public.showroom_preview_videos is
  'Admin-only showroom preview videos. Not a dashboard access grant.';

-- 한국어 외 언어를 사용자 쇼룸에 공개할지. 한국어는 항상 열려 있고, 영상/코드는 prefer_video로 고른다.
create table if not exists public.showroom_preview_lang_publications (
  lang text primary key,
  published boolean not null default false,
  updated_by uuid,
  updated_at timestamptz not null default now()
);

alter table public.showroom_preview_lang_publications enable row level security;

revoke all on table public.showroom_preview_lang_publications from anon, authenticated;

comment on table public.showroom_preview_lang_publications is
  'Non-Korean languages enabled for family showroom. Korean is always open; video vs code is prefer_video on each upload. Not a dashboard access grant.';
