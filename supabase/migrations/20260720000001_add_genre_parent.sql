-- ジャンルを親子2階層にする(親ジャンルは分類用のグループ、店には子または未分類の単独ジャンルを割り当てる)
alter table public.genres
  add column parent_id uuid references public.genres (id) on delete set null;

create index genres_parent_id_idx on public.genres (parent_id);
