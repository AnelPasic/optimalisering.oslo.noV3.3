import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import YAML from 'yaml';
import { resolveDeviceCardMedia } from '../src/lib/card-media.ts';
import { youtubeVideoId } from '../src/lib/youtube.ts';
import { contentItemSchema } from '../src/lib/shared-content.ts';

const youtube = { url: 'https://youtu.be/M7lc1UVf-VE', title: 'Eksempelvideo' };
const image = { src: '/images/pages/hero-demo.svg', alt: 'Illustrasjon' };
const parseCard = card => contentItemSchema.parse(card);

test('YouTube references resolve to an ID from supported HTTPS hosts and paths', () => {
  for (const url of [youtube.url, 'https://www.youtube.com/watch?v=M7lc1UVf-VE', 'https://www.youtube.com/shorts/M7lc1UVf-VE', 'https://www.youtube-nocookie.com/embed/M7lc1UVf-VE', 'M7lc1UVf-VE']) {
    assert.equal(youtubeVideoId(url), 'M7lc1UVf-VE');
  }
  for (const url of ['https://example.com/watch?v=M7lc1UVf-VE', 'https://www.youtube.com.example.com/watch?v=M7lc1UVf-VE', 'http://youtu.be/M7lc1UVf-VE', 'https://www.youtube.com/playlist?list=M7lc1UVf-VE']) {
    assert.equal(youtubeVideoId(url), undefined);
  }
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

test('device variants accept two different YouTube links and an optional cover', () => {
  const desktopYoutube = { url: 'https://youtu.be/bj-cQ5V_S60', title: 'Desktop' };
  const card = parseCard({ mobileMedia: [{ youtube, cover: [image] }], desktopMedia: [{ youtube: desktopYoutube }] });
  assert.deepEqual(card.mobileMedia.youtube, youtube);
  assert.equal(card.mobileMedia.cover.src, image.src);
  assert.deepEqual(card.desktopMedia.youtube, desktopYoutube);
  assert.deepEqual(resolveDeviceCardMedia(card).map(item => item.youtube), [youtube, desktopYoutube]);
  assert.deepEqual(resolveDeviceCardMedia(parseCard({ mobileMedia: [{ youtube }], desktopMedia: [] })).map(item => item.youtube), [youtube, youtube]);
  assert.equal(resolveDeviceCardMedia(parseCard({ youtube, mobileMedia: [], desktopMedia: [{}] })), undefined);
  assert.throws(() => parseCard({ mobileMedia: [{ youtube: { url: 'https://example.com/', title: 'Invalid' } }] }));
});

test('Pages CMS exposes media placement and YouTube settings in the ordinary card editor', () => {
  const config=YAML.parse(readFileSync(new URL('../../.pages.yml',import.meta.url),'utf8'));
  const fields=config.components.globalMarkdownItems.fields;
  assert.equal(fields.find(field=>field.name==='youtube').component,'youtubeMedia');
  for (const name of ['mobileMedia', 'desktopMedia']) {
    const group = config.components[fields.find(field => field.name === name).component];
    assert.deepEqual(group.fields.map(field => field.name), ['video', 'cover', 'youtube']);
  }
  assert.equal(fields.find(field=>field.name==='mediaDefault').component,'mediaDefault');
  assert.equal(fields.find(field=>field.name==='mediaPosition').component,'cardMediaPosition');
  assert.notEqual(fields.find(field=>field.name==='title').required,true);
  assert.deepEqual(config.components.cardMediaPosition.options.values.map(field=>field.name),['left','top','right']);
});
