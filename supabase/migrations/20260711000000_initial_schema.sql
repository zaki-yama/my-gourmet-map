-- =============================================================
-- 初期スキーマ: ジャンル / 店 / 訪問履歴 / 写真
-- 全テーブルRLS有効。自分(auth.uid())の行のみ読み書き可能
-- =============================================================

-- ジャンルマスタ(アプリ上で自由に追加・編集できる)
create table public.genres (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  -- 地図ピンの色分けに使う(例: '#f43f5e')
  color text not null default '#f43f5e',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

-- 店
create table public.shops (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  genre_id uuid references public.genres (id) on delete set null,
  name text not null,
  address text,
  lat double precision not null,
  lng double precision not null,
  -- 店名検索(Places API)経由で登録した場合のみ入る。手動ピン登録ではnull
  google_place_id text,
  status text not null default 'want_to_go'
    check (status in ('want_to_go', 'visited')),
  -- 5段階の星評価。未評価はnull
  rating smallint check (rating between 1 and 5),
  memo text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 同じ店の二重登録防止(検索経由の登録のみ)
create unique index shops_user_place_unique
  on public.shops (user_id, google_place_id)
  where google_place_id is not null;
create index shops_user_id_idx on public.shops (user_id);
create index shops_genre_id_idx on public.shops (genre_id);

-- 訪問履歴(1つの店に複数回)
create table public.visits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  shop_id uuid not null references public.shops (id) on delete cascade,
  visited_on date not null default current_date,
  memo text,
  created_at timestamptz not null default now()
);
create index visits_shop_id_idx on public.visits (shop_id);

-- 写真のメタデータ(実体はStorageの'photos'バケット)
create table public.photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  shop_id uuid not null references public.shops (id) on delete cascade,
  -- 特定の訪問に紐づける場合のみ。店全体の写真ならnull
  visit_id uuid references public.visits (id) on delete set null,
  -- Storage上のオブジェクトパス: {user_id}/{shop_id}/{uuid}.jpg
  storage_path text not null unique,
  created_at timestamptz not null default now()
);
create index photos_shop_id_idx on public.photos (shop_id);

-- shops.updated_at の自動更新
create function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger shops_set_updated_at
  before update on public.shops
  for each row execute function public.set_updated_at();

-- =============================================================
-- RLS: 全テーブルで有効化し、自分の行のみ全操作を許可
-- (select auth.uid()) と書くと行ごとの再評価を避けられる(Supabase推奨)
-- =============================================================

alter table public.genres enable row level security;
alter table public.shops enable row level security;
alter table public.visits enable row level security;
alter table public.photos enable row level security;

create policy "genres_own_rows" on public.genres
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "shops_own_rows" on public.shops
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "visits_own_rows" on public.visits
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "photos_own_rows" on public.photos
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- =============================================================
-- Storage: 写真用プライベートバケット
-- パスの先頭フォルダが自分のuser_idのオブジェクトのみ操作可能
-- =============================================================

insert into storage.buckets (id, name, public)
values ('photos', 'photos', false);

create policy "photos_own_objects" on storage.objects
  for all to authenticated
  using (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
