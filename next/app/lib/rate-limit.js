import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';
import { redis, redisCredentials } from './redis';

const limits = {
  like: { max: 30, seconds: 60, error: 'Too many like changes. Wait a moment and try again.' },
  download: { max: 40, seconds: 60, error: 'Too many downloads. Wait a moment and try again.' },
  submission: { max: 8, seconds: 300, error: 'Too many submission attempts. Wait a few minutes and try again.' },
};

// The first request opens a window. Rejected requests leave the expiry alone.
const reserveRequest = `
  local ttl = redis.call('PTTL', KEYS[1])
  if ttl <= 0 then
    redis.call('SET', KEYS[1], 1, 'PX', ARGV[2])
    return 0
  end
  if tonumber(redis.call('GET', KEYS[1])) >= tonumber(ARGV[1]) then
    return math.ceil(ttl / 1000)
  end
  redis.call('INCR', KEYS[1])
  return 0
`;

export function downloadClient(request) {
  if (!process.env.VERCEL) return 'local';

  // Vercel sets this header at the edge. Self-hosted callers cannot select a bucket with headers.
  const address = request.headers.get('x-vercel-forwarded-for')?.split(',')[0].trim();
  return address && isIP(address) ? address : 'unknown';
}

export async function rateLimit(action, subject) {
  const credentials = redisCredentials();
  if (!credentials) return null;
  const { max, seconds, error } = limits[action];
  const digest = createHmac('sha256', credentials.token).update(subject).digest('hex');
  const retryAfter = await redis(credentials, [
    'EVAL', reserveRequest, 1, 't3code-themes:limit:v1:' + action + ':' + digest, max, seconds * 1000,
  ]);
  if (!Number.isInteger(retryAfter) || retryAfter < 0) throw new Error('Unexpected rate limit response');
  return retryAfter === 0 ? null : Response.json({ error }, {
    status: 429,
    headers: { 'Retry-After': String(retryAfter), 'Cache-Control': 'private, no-store' },
  });
}
