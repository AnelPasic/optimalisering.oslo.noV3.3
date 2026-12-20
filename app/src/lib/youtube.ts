import { z } from 'astro/zod';

const videoId = /^[A-Za-z0-9_-]{11}$/;

export function youtubeVideoId(value: string): string | undefined {
  if (videoId.test(value)) return value;
  let url: URL;
  try { url = new URL(value); } catch { return undefined; }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return undefined;

  const host = url.hostname;
  const path = url.pathname.split('/');
  let id: string | null | undefined;
  if (host === 'youtu.be' && path.length === 2) id = path[1];
  if (['www.youtube.com', 'youtube.com', 'm.youtube.com'].includes(host)) {
    if (url.pathname === '/watch') id = url.searchParams.get('v');
    else if (path.length === 3 && ['embed', 'shorts', 'live'].includes(path[1])) id = path[2];
  }
  if (['www.youtube-nocookie.com', 'youtube-nocookie.com'].includes(host) && path.length === 3 && path[1] === 'embed') id = path[2];
  return id && videoId.test(id) ? id : undefined;
}

export const youtubeSchema = z.object({
  url: z.string().trim().refine(value => Boolean(youtubeVideoId(value)), 'Enter a YouTube video URL or ID'),
  title: z.string().trim().min(1),
}).strict();
export type YoutubeVideo = z.infer<typeof youtubeSchema>;

export const optionalYoutubeSchema = z.preprocess(value =>
  value == null || value === '' || (typeof value === 'object' && !Array.isArray(value) &&
    Object.values(value).every(field => field == null || (typeof field === 'string' && !field.trim())))
    ? undefined : value, youtubeSchema.optional());

const optionalChoice = <T extends readonly [string, ...string[]]>(values: T) =>
  z.preprocess(value => value == null || value === '' ? undefined : value, z.enum(values).optional());
export const mediaDefaultSchema = optionalChoice(['image', 'video']);
export const cardMediaFields = {
  youtube: optionalYoutubeSchema,
  mediaDefault: mediaDefaultSchema,
  mediaPosition: optionalChoice(['left', 'top', 'right']),
};
export type MediaDefault = NonNullable<z.infer<typeof mediaDefaultSchema>>;
export type MediaPosition = NonNullable<z.infer<typeof cardMediaFields.mediaPosition>>;
