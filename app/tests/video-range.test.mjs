import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../worker.mjs';

const content = '0123456789';
const videoPath = '/videos/clip.mp4';
const originalHeaders = { 'Content-Type': 'video/mp4', 'Content-Length': '10', ETag: '"abc"' };
const asset = (path = videoPath, headers = {}, method = 'GET', assetHeaders = originalHeaders) => worker.fetch(
  new Request('https://optimalisering.oslo.no' + path, { headers, method }),
  { ASSETS: {fetch: async () => new Response(method === 'HEAD' ? null : new ReadableStream({
    start(controller) {
      for (const part of ['012', '3456', '789']) controller.enqueue(new TextEncoder().encode(part));
      controller.close();
    },
  }), { headers: assetHeaders })} },
  {},
);

test('video byte ranges stream bounded, open-ended and suffix requests', async () => {
  for (const [range, wanted, body] of [
    ['bytes=2-5', 'bytes 2-5/10', '2345'],
    ['bytes=5-', 'bytes 5-9/10', '56789'],
    ['bytes=-4', 'bytes 6-9/10', '6789'],
    ['bytes=8-999', 'bytes 8-9/10', '89'],
    ['bytes=0-', 'bytes 0-9/10', content],
  ]) {
    const response = await asset(videoPath, { Range: range });
    assert.equal(response.status, 206);
    assert.equal(response.headers.get('Accept-Ranges'), 'bytes');
    assert.equal(response.headers.get('Content-Range'), wanted);
    assert.equal(response.headers.get('Content-Length'), String(body.length));
    assert.equal(await response.text(), body);
  }
});

test('video ranges handle unsatisfiable requests, validators and regular asset responses', async () => {
  const unsatisfied = await asset(videoPath, { Range: 'bytes=10-' });
  assert.equal(unsatisfied.status, 416);
  assert.equal(unsatisfied.headers.get('Content-Range'), 'bytes */10');
  assert.equal(await unsatisfied.text(), '');
  const stale = await asset(videoPath, { Range: 'bytes=2-4', 'If-Range': '"old"' });
  assert.equal(stale.status, 200);
  assert.equal(await stale.text(), content);
  const current = await asset(videoPath, { Range: 'bytes=2-4', 'If-Range': '"abc"' });
  assert.equal(current.status, 206);
  assert.equal(await current.text(), '234');
  const multiple = await asset(videoPath, { Range: 'bytes=0-1,3-4' });
  assert.equal(multiple.status, 200);
  assert.equal(await multiple.text(), content);
  const head = await asset(videoPath, { Range: 'bytes=2-4' }, 'HEAD');
  assert.equal(head.status, 200);
  assert.equal(head.headers.get('Accept-Ranges'), 'bytes');
  assert.equal(await head.text(), '');
  const other = await asset('/konverteringsoptimalisering/', { Range: 'bytes=2-4' });
  assert.equal(other.status, 200);
  assert.equal(other.headers.get('Accept-Ranges'), null);
  assert.equal(await other.text(), content);
});


test('video ranges work when the asset binding omits its internal length header', async () => {
  const { 'Content-Length': _size, ...assetHeaders } = originalHeaders;
  const range = await asset(videoPath, { Range: 'bytes=3-5' }, 'GET', assetHeaders);
  assert.equal(range.status, 206);
  assert.equal(range.headers.get('Content-Range'), 'bytes 3-5/10');
  assert.equal(range.headers.get('Content-Length'), '3');
  assert.equal(await range.text(), '345');
});
