import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import YAML from 'yaml';
import { z } from 'astro/zod';
import { heroVisualWithVideo, resolveHeroMedia } from '../src/lib/media-video.ts';
import { youtubeVideoId } from '../src/lib/youtube.ts';
import { contentItemSchema } from '../src/lib/shared-content.ts';

const youtube = { url: 'https://youtu.be/M7lc1UVf-VE', title: 'Eksempelvideo' };
const image = { src: '/images/pages/hero-demo.svg', alt: 'Illustrasjon' };
const parseCard = card => contentItemSchema.parse(card);
const visualSchema = heroVisualWithVideo(z.object({src:z.string(),alt:z.string()}));

test('YouTube references resolve to an ID from supported HTTPS hosts and paths', () => {
  for (const url of [youtube.url, 'https://www.youtube.com/watch?v=M7lc1UVf-VE', 'https://www.youtube.com/shorts/M7lc1UVf-VE', 'https://www.youtube-nocookie.com/embed/M7lc1UVf-VE', 'M7lc1UVf-VE']) {
    assert.equal(youtubeVideoId(url), 'M7lc1UVf-VE');
  }
  for (const url of ['https://example.com/watch?v=M7lc1UVf-VE', 'https://www.youtube.com.example.com/watch?v=M7lc1UVf-VE', 'http://youtu.be/M7lc1UVf-VE', 'https://www.youtube.com/playlist?list=M7lc1UVf-VE']) {
    assert.equal(youtubeVideoId(url), undefined);
  }
});

test('Hero projects YouTube alone or together with an image and retains either default', () => {
  const videoOnly = visualSchema.parse({kind:'youtube',youtube});
  assert.deepEqual(resolveHeroMedia(videoOnly, src=>src), {kind:'youtube',youtube});
  for (const mediaDefault of ['image','video']) {
    const visual=visualSchema.parse({kind:'image',image,youtube,mediaDefault});
    assert.deepEqual(resolveHeroMedia(visual, src=>src), {kind:'youtube',youtube,image,mediaDefault});
  }
  assert.equal(visualSchema.safeParse({kind:'youtube'}).success, false);
  assert.equal(resolveHeroMedia(visualSchema.parse({kind:'image',image}), src=>src).kind, 'image');
});

test('ordinary cards may contain just media and accept independent default and placement choices', () => {
  assert.throws(() => parseCard({}), /card title or choose media/);
  for (const mediaPosition of ['left','top','right']) {
    const card=parseCard({image,youtube,mediaDefault:'video',mediaPosition});
    assert.equal(card.title, '');
    assert.equal(card.mediaPosition, mediaPosition);
    assert.equal(card.mediaDefault, 'video');
    assert.deepEqual(card.youtube, youtube);
  }
});

test('Pages CMS exposes media placement and YouTube settings in the ordinary card and Hero editors', () => {
  const config=YAML.parse(readFileSync(new URL('../../.pages.yml',import.meta.url),'utf8'));
  const fields=config.components.globalMarkdownItems.fields;
  assert.equal(fields.find(field=>field.name==='youtube').component,'youtubeMedia');
  assert.equal(fields.find(field=>field.name==='mediaDefault').component,'mediaDefault');
  assert.equal(fields.find(field=>field.name==='mediaPosition').component,'cardMediaPosition');
  assert.notEqual(fields.find(field=>field.name==='title').required,true);
  assert.deepEqual(config.components.cardMediaPosition.options.values.map(field=>field.name),['left','top','right']);
});
