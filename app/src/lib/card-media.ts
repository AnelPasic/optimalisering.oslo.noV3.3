import { z } from 'astro/zod';
import { cardImageSchema, resolveCardImage, type CardImage } from './card-image.ts';
import { cardVideoSchema, resolveVideo, type MediaVideo } from './media-video.ts';
import { cardMediaFields as sharedFields, optionalYoutubeSchema, type YoutubeVideo } from './youtube.ts';

const deviceMedia = z.object({
  cover: cardImageSchema,
  video: cardVideoSchema,
  youtube: optionalYoutubeSchema,
}).strict();
const deviceMediaSchema = z.preprocess(value => value == null || value === '' ? [] : value,
  z.union([deviceMedia, z.array(deviceMedia).max(1)]),
).transform(value => {
  const media = Array.isArray(value) ? value[0] : value;
  return media && (media.cover || media.video || media.youtube) ? media : undefined;
}).optional();
export const cardMediaFields = {
  ...sharedFields,
  mobileMedia: deviceMediaSchema,
  desktopMedia: deviceMediaSchema,
};

type DeviceMedia = z.output<typeof deviceMedia>;
interface CardMedia {
  mobileMedia?: DeviceMedia;
  desktopMedia?: DeviceMedia;
  image?: CardImage;
  video?: MediaVideo;
  youtube?: YoutubeVideo;
}

function resolveMedia({ cover, video, youtube }: DeviceMedia) {
  return {
    cover: resolveCardImage(cover),
    video: youtube ? undefined : resolveVideo(video),
    youtube,
  };
}

export function resolveDeviceCardMedia({ mobileMedia, desktopMedia, image, video, youtube }: CardMedia) {
  if (!mobileMedia && !desktopMedia) return undefined;
  const shared = resolveMedia({ cover: image, video, youtube });
  const mobile = resolveMedia(mobileMedia ?? {});
  const desktop = resolveMedia(desktopMedia ?? {});

  function forDevice(preferred: ReturnType<typeof resolveMedia>, other: ReturnType<typeof resolveMedia>) {
    const player = [preferred, shared, other].find(media => media.youtube || media.video);
    const cover = preferred.cover ?? (player === other ? other.cover : undefined) ?? (player?.video?.poster ? undefined : shared.cover ?? other.cover);
    return { cover, video: player?.video, youtube: player?.youtube };
  }
  return [
    { device: 'mobile' as const, ...forDevice(mobile, desktop) },
    { device: 'desktop' as const, ...forDevice(desktop, mobile) },
  ];
}
