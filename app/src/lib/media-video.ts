import { z } from 'astro/zod';
import { mediaDefaultSchema, optionalYoutubeSchema, youtubeSchema, type MediaDefault, type YoutubeVideo } from './youtube.ts';
import { realpathSync, statSync } from 'node:fs';
import { resolve, sep } from 'node:path';

const blank = <T extends z.ZodType>(schema: T) =>
  z.preprocess(value => value == null || value === '' ? undefined : value, schema.optional());
const mediaPath = /^\/videos\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:mp4|webm)$/i;
const captionsPath = /^\/videos\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.vtt$/i;
const posterPath = /^\/images\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:webp|png|jpe?g|avif|svg)$/i;

export const videoSchema = z.object({
  src: z.string().regex(mediaPath),
  title: z.string().trim().min(1),
  poster: blank(z.string().regex(posterPath)),
  captions: blank(z.string().regex(captionsPath)),
  transcript: blank(z.string().trim().min(1)),
}).strict();
export type MediaVideo = z.output<typeof videoSchema>;

export const cardVideoSchema = blank(z.union([videoSchema, z.array(videoSchema).max(1)]))
  .transform(value => Array.isArray(value) ? value[0] : value).optional();

export function heroVisualWithVideo<T extends z.ZodType>(image: T) {
  const retained = { image: image.optional(), video: videoSchema.optional(), youtube: optionalYoutubeSchema, mediaDefault: mediaDefaultSchema };
  return z.discriminatedUnion('kind', [
    z.object({ ...retained, kind: z.literal('none') }).strict(),
    z.object({ ...retained, kind: z.literal('image'), image }).strict(),
    z.object({ ...retained, kind: z.literal('video'), video: videoSchema }).strict(),
    z.object({ ...retained, kind: z.literal('youtube'), youtube: youtubeSchema }).strict(),
  ]);
}

export function resolveHeroMedia<T, I>(source: {
  kind: 'none' | 'image' | 'video' | 'youtube';
  image?: T;
  video?: MediaVideo;
  youtube?: YoutubeVideo;
  mediaDefault?: MediaDefault;
}, projectImage: (image: T) => I | undefined) {
  if (source.kind === 'youtube' && source.youtube) return { kind: 'youtube' as const, youtube: source.youtube };
  if (source.kind === 'image' && source.image !== undefined) {
    const image = projectImage(source.image);
    if (source.youtube) return { kind: 'youtube' as const, youtube: source.youtube, image, mediaDefault: source.mediaDefault };
    if (image) return { kind: 'image' as const, image };
  }
  if (source.kind === 'video') {
    const video = resolveVideo(source.video);
    if (video) return { kind: 'video' as const, video };
  }
  return { kind: 'none' as const };
}

function localAsset(src: string, directory: 'images' | 'videos', publicDirectory: string): boolean {
  try {
    const root = realpathSync(resolve(publicDirectory, directory));
    const file = realpathSync(resolve(publicDirectory, src.slice(1)));
    if (!file.startsWith(root + sep)) return false;
    const stat = statSync(file);
    return stat.isFile() && stat.size > 0;
  } catch { return false; }
}

export function resolveVideo(input: MediaVideo | undefined, publicDirectory = 'public'): MediaVideo | undefined {
  if (!input || !localAsset(input.src, 'videos', publicDirectory)) return undefined;
  return {
    ...input,
    poster: input.poster && localAsset(input.poster, 'images', publicDirectory) ? input.poster : undefined,
    captions: input.captions && localAsset(input.captions, 'videos', publicDirectory) ? input.captions : undefined,
  };
}
