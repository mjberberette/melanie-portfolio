-- Cover photos for brand-asset cards. Null means the card still shows its icon.
-- Safe to run after 0005; a fresh 0005 already includes the column.
alter table public.brand_assets add column if not exists cover_path text;
