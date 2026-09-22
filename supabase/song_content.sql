-- song/admin의 의정보고·영상보기 관리용 테이블
-- Supabase SQL Editor에서 한 번 실행하세요.

create extension if not exists pgcrypto;

create table if not exists public.song_activities (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  image_url text not null,
  storage_path text,
  display_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.song_press_releases (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  article_url text not null,
  display_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.song_videos (
  id uuid primary key default gen_random_uuid(),
  badge text not null,
  title text not null,
  video_url text not null,
  display_order integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.song_activities enable row level security;
alter table public.song_press_releases enable row level security;
alter table public.song_videos enable row level security;

drop policy if exists "Public can read song activities" on public.song_activities;
drop policy if exists "Public can read song press releases" on public.song_press_releases;
drop policy if exists "Public can read song videos" on public.song_videos;

create policy "Public can read song activities"
on public.song_activities for select to anon, authenticated using (true);

create policy "Public can read song press releases"
on public.song_press_releases for select to anon, authenticated using (true);

create policy "Public can read song videos"
on public.song_videos for select to anon, authenticated using (true);

grant select on public.song_activities, public.song_press_releases, public.song_videos to anon, authenticated;

-- 기존 코드에 있던 공개 항목을 관리자에서 관리할 수 있도록 초기 등록합니다.
-- 같은 파일을 다시 실행해도 중복 등록되지 않도록 URL별 고유 인덱스를 사용합니다.
create unique index if not exists song_activities_image_url_key on public.song_activities (image_url);
create unique index if not exists song_press_releases_article_url_key on public.song_press_releases (article_url);
create unique index if not exists song_videos_video_url_key on public.song_videos (video_url);

insert into public.song_activities (title, image_url, display_order) values
  ('09/02 네팔 산사태 외교부 상황보고', '/song/assets/2609_1.webp', 15),
  ('09/18 성남-장호원 6공구 현장점검', '/song/assets/2609_2.webp', 14),
  ('09/21 농지법 성명서 기자회견', '/song/assets/2609_3.webp', 13),
  ('09/04-09/11 국회 외교통일위원회 코카서스 및 중앙아시아 방문', '/song/assets/2609_4.webp', 12),
  ('09/16 주한영국대사 접견', '/song/assets/2609_5.webp', 11),
  ('09/18 장호원 햇사레 복숭아 축제', '/song/assets/2609_6.webp', 10),
  ('09/17 외교통일위원회 전체회의', '/song/assets/2609_7.webp', 9),
  ('09/22 하나원 방문', '/song/assets/2609_8.webp', 8),
  ('09/15 새마을가족 한마음 수련대회', '/song/assets/2609_9.webp', 7),
  ('09/20 이천향교 추기 석전대제 봉행', '/song/assets/2609_10.webp', 6),
  ('09/12 신둔농협 한마음 대잔치', '/song/assets/2609_11.webp', 5),
  ('09/12 호법 주민총회', '/song/assets/2609_12.webp', 4),
  ('09/19 청년의날 기념식', '/song/assets/2609_13.webp', 3),
  ('09/19 제2회 이천시장배 장애인 배드민턴 대회', '/song/assets/2609_14.webp', 2),
  ('09/22 관고시장 인사', '/song/assets/2609_15.webp', 1)
on conflict (image_url) do nothing;

insert into public.song_press_releases (title, article_url, display_order) values
  ('송석준 의원 등 국회의원 16명 "묻지 마 농지 규제 즉각 중단하라" (2026.09.21. 보도)', 'https://n.news.naver.com/mnews/article/666/0000124363?sid=100', 6),
  ('표류하던 성남~장호원 6공구 되살린 송석준… "부분 개통 등 공기 단축 검토" (2026.09.18. 보도)', 'https://www.dampannews.com/news/articleView.html?idxno=11374', 5),
  ('송석준 외통위원장, 英대사 만나 "굳건한 연대가 새 협력체계 밑거름" (2026.09.16. 보도)', 'https://n.news.naver.com/mnews/article/629/0000534516?sid=100', 4),
  ('송석준 국회의원, 장애인 배우자 초청 소득요건 완화 법안 대표발의 (2026.09.08. 보도)', 'https://n.news.naver.com/mnews/article/666/0000122498?sid=102', 3),
  ('국회 외통위, 네팔 홍수 대응 2차 점검…"수색 총력" (2026.09.02. 보도)', 'https://n.news.naver.com/mnews/article/018/0006362633?sid=100', 2),
  ('[단독] ''술벌레'' ''문전결속''…''오빠'' 금지했던 北의 독특한 말들 (2026.09.10. 보도)', 'https://n.news.naver.com/mnews/article/025/0003550492?sid=100', 1)
on conflict (article_url) do nothing;

insert into public.song_videos (badge, title, video_url, display_order) values
  ('도로', '성남~장호원 6공구 개통까지 책임진다!', 'https://youtu.be/CyIV3CwbS3k', 9),
  ('축제홍보', '촬영 중 낮게 나는 비행기 발견!', 'https://youtu.be/CUe357wXWpg', 8),
  ('지역행사', '사회복지의날 기념식에 다녀왔습니다!', 'https://youtu.be/i2E6BsUaFmg', 7),
  ('외통위', '네팔 대홍수, 우리 국민의 무사 귀환을 기원합니다.', 'https://youtu.be/uB2_WbvtM0U', 6),
  ('부동산정책', '이념에 갇힌 부동산정책으로 국민들 괴롭히는 이재명 정부', 'https://youtu.be/hfeN3BUQp24', 5),
  ('일요진단', '대법관 증원에 재제청 압박까지, 대통령 입맛대로 사법부 장악?', 'https://youtu.be/GoXkqWp7RDA', 4),
  ('외교부', '네팔 대홍수 대응상황 2차 점검 회의', 'https://youtu.be/NUpAkkzzJ3Y', 3),
  ('지역행사', '이천시 새마을 가족 한마음 체육대회 다녀왔습니다!', 'https://youtu.be/n-7i7Hd11I4', 2),
  ('의료', '경기도 재정 위기 속에도 이천병원은 튼튼합니다!', 'https://youtu.be/urEr7Br5WwU', 1)
on conflict (video_url) do nothing;
