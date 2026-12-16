-- 대법원장 탄핵반대 서명운동 테이블 및 스토리지 버킷 생성 SQL
-- Supabase SQL Editor에서 한 번 실행하세요.

create extension if not exists pgcrypto;

create table if not exists public.song_petitions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null,
  is_over_14 boolean not null default true,
  privacy_agreed boolean not null default true,
  third_party_agreed boolean not null default true,
  signature_path text not null,
  signature_filename text not null,
  created_at timestamptz not null default now()
);

-- 동일 휴대전화 번호 중복 서명 방지
create unique index if not exists song_petitions_phone_unique
  on public.song_petitions (phone);

create index if not exists song_petitions_created_at_idx
  on public.song_petitions (created_at desc);

-- 개인정보 보호: RLS 활성화 (외부 anon/authenticated 직접 접근 차단, 서버 API의 service_role만 접근)
alter table public.song_petitions enable row level security;

revoke all on public.song_petitions from anon, authenticated;

-- 자필 서명 이미지용 비공개(Private) 스토리지 버킷 생성
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'song-signatures',
  'song-signatures',
  false,
  2097152, -- 2MB
  array['image/png']
)
on conflict (id) do nothing;
