-- ジャンルに絵文字を設定できるようにする(設定時は地図ピンを絵文字表示に切り替える)
alter table public.genres
  add column emoji text;
