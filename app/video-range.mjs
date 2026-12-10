// Workers static assets return a full response even for a byte-range request.
const videoPath = /^\/videos\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.(?:mp4|webm)$/i;

function resolveByteRange(first, last, size) {
  const start = first ? Number(first) : Math.max(0, size - Number(last));
  const end = first && last ? Math.min(Number(last), size - 1) : size - 1;
  return start <= end && start < size ? { start, end } : null;
}

async function streamBytes(body, writable, start, end) {
  const reader = body.getReader();
  const writer = writable.getWriter();
  let offset = 0;
  try {
    while (offset <= end) {
      const { value, done } = await reader.read();
      if (done) throw new Error('Incomplete video asset stream');
      const nextOffset = offset + value.byteLength;
      if (nextOffset > start) {
        const first = Math.max(0, start - offset);
        const last = Math.min(value.byteLength, end - offset + 1);
        await writer.write(value.subarray(first, last));
      }
      offset = nextOffset;
    }
    await writer.close();
  } catch (error) {
    await writer.abort(error).catch(() => {});
  } finally {
    await reader.cancel().catch(() => {});
  }
}

export async function withVideoRange(request, response, pathname) {
  if (
    response.status !== 200 || !videoPath.test(pathname)
    || !response.headers.get('Content-Type')?.startsWith('video/')
    || !['GET', 'HEAD'].includes(request.method)
    || (response.headers.get('Content-Encoding') ?? 'identity') !== 'identity'
  ) return response;

  const headers = new Headers(response.headers);
  headers.set('Accept-Ranges', 'bytes');
  const full = () => new Response(response.body, { status: 200, headers });

  const requested = request.headers.get('Range');
  if (request.method === 'HEAD' || !requested || !response.body) return full();
  const validator = request.headers.get('If-Range');
  if (validator && (validator.startsWith('W/') || (
    validator !== headers.get('ETag') && validator !== headers.get('Last-Modified')
  ))) return full();

  const match = /^bytes=(\d*)-(\d*)$/i.exec(requested);
  if (!match || (!match[1] && !match[2])) return full();

  const recordedSize = Number(headers.get('Content-Length'));
  const hasSize = Number.isSafeInteger(recordedSize) && recordedSize > 0;
  // The asset binding can omit Content-Length even when the public response has it.
  const buffer = hasSize ? undefined : new Uint8Array(await response.arrayBuffer());
  const size = buffer?.byteLength ?? recordedSize;
  const range = resolveByteRange(match[1], match[2], size);
  if (!range) {
    if (!buffer) void response.body.cancel().catch(() => {});
    headers.set('Content-Range', 'bytes */' + size);
    headers.set('Content-Length', '0');
    return new Response(null, { status: 416, headers });
  }

  const { start, end } = range;
  const length = end - start + 1;
  headers.set('Content-Range', 'bytes ' + start + '-' + end + '/' + size);
  headers.set('Content-Length', String(length));
  if (buffer) return new Response(buffer.subarray(start, end + 1), { status: 206, headers });
  // Cloudflare uses FixedLengthStream to preserve Content-Length without buffering.
  const stream = typeof globalThis.FixedLengthStream === 'function'
    ? new globalThis.FixedLengthStream(length) : new TransformStream();
  void streamBytes(response.body, stream.writable, start, end);
  return new Response(stream.readable, { status: 206, headers });
}
