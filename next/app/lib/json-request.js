export class JSONRequestError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export function isSameOrigin(request) {
  return request.headers.get('origin') === new URL(request.url).origin;
}

export async function readJSON(request, maxBytes, sizeMessage) {
  const type = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (type !== 'application/json') throw new JSONRequestError('Send an application/json request.', 415);
  if (Number(request.headers.get('content-length')) > maxBytes) throw new JSONRequestError(sizeMessage, 413);
  if (!request.body) throw new JSONRequestError('Send a valid JSON request.', 400);

  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  const chunks = [];
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) throw new JSONRequestError(sizeMessage, 413);
      chunks.push(decoder.decode(value, { stream: true }));
    }
    chunks.push(decoder.decode());
    return JSON.parse(chunks.join(''));
  } catch (error) {
    void reader.cancel().catch(() => {});
    if (error instanceof JSONRequestError) throw error;
    throw new JSONRequestError('Send a valid JSON request.', 400);
  } finally {
    reader.releaseLock();
  }
}
