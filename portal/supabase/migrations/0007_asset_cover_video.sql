-- Brand-asset covers may be the original video file. Nothing is transcoded;
-- MP4 and WebM are stored as uploaded. The 50 MB bucket limit is unchanged.
-- Safe to run more than once. Skip this if 0005 was applied with these types
-- already listed.

update storage.buckets
set allowed_mime_types = (
  select coalesce(array_agg(distinct mime), '{}')
  from unnest(coalesce(allowed_mime_types, '{}') || array['video/mp4', 'video/webm']) as mime
)
where id = 'assets';
