import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

const directory = join(process.cwd(), 'local-docs');
const store = join(directory, 'theme-stats.json');
const prefix = '{t3code-themes}:v1:';
const localQueue = Symbol.for('t3code-themes.local-statistics-queue');

function redisCredentials() {
  const { KV_REST_API_URL, KV_REST_API_TOKEN, UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN, VERCEL } = process.env;
  if (KV_REST_API_URL && KV_REST_API_TOKEN) return { url: KV_REST_API_URL, token: KV_REST_API_TOKEN };
  if (UPSTASH_REDIS_REST_URL && UPSTASH_REDIS_REST_TOKEN) return { url: UPSTASH_REDIS_REST_URL, token: UPSTASH_REDIS_REST_TOKEN };
  if (VERCEL) throw new Error('Connect Upstash Redis to the Vercel project');
  return null;
}

async function redis({ url, token }, command) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
    cache: 'no-store',
    signal: AbortSignal.timeout(2500),
  });
  if (!response.ok) throw new Error('Theme statistics service unavailable');
  const { result, error } = await response.json();
  if (error) throw new Error('Theme statistics command failed');
  return result;
}

function local(operation, write = false) {
  const pending = (globalThis[localQueue] || Promise.resolve()).then(async () => {
    const saved = await readFile(store, 'utf8').then(JSON.parse).catch(error => {
      if (error.code !== 'ENOENT') throw error;
      return {};
    });
    const stats = Object.assign(Object.create(null), saved);
    const result = operation(stats);
    if (write) {
      await mkdir(directory, { recursive: true });
      const temporary = store + '.' + randomUUID();
      await writeFile(temporary, JSON.stringify(stats));
      await rename(temporary, store);
    }
    return result;
  });
  globalThis[localQueue] = pending.catch(() => {});
  return pending;
}

function withStartingCounts(slug, likes, downloads, liked) {
  const startingCount = slug === 'koi-pond' ? 7 : 1;
  return { likes: startingCount + likes, downloads: startingCount + downloads, liked };
}

async function snapshot(slugs, visitor, vote) {
  const credentials = redisCredentials();
  if (credentials) {
    const values = await redis(credentials, ['EVAL', `
      local voteKey = tonumber(ARGV[2])
      if voteKey then
        redis.call(ARGV[3] == '1' and 'SADD' or 'SREM', KEYS[voteKey], ARGV[1])
      end
      local values = {}
      for index = 1, #KEYS, 2 do
        table.insert(values, redis.call('SCARD', KEYS[index]))
        table.insert(values, tonumber(redis.call('GET', KEYS[index+1])) or 0)
        table.insert(values, ARGV[1] ~= '' and redis.call('SISMEMBER', KEYS[index], ARGV[1]) or 0)
      end
      return values
    `, slugs.length * 2, ...slugs.flatMap(slug => [prefix + slug + ':likes', prefix + slug + ':downloads']),
    visitor ?? '', vote ? slugs.indexOf(vote.slug) * 2 + 1 : '', vote?.liked ? '1' : '0']);
    return Object.fromEntries(slugs.map((slug, index) => [
      slug, withStartingCounts(slug, values[index * 3], values[index * 3 + 1], Boolean(values[index * 3 + 2])),
    ]));
  }
  return local(stats => {
    if (vote) {
      const item = stats[vote.slug] ??= { likes: [], downloads: 0 };
      const likes = new Set(item.likes);
      if (vote.liked) likes.add(visitor);
      else likes.delete(visitor);
      item.likes = [...likes];
    }
    return Object.fromEntries(slugs.map(slug => {
      const item = stats[slug];
      return [slug, withStartingCounts(slug, item?.likes.length ?? 0, item?.downloads ?? 0, Boolean(visitor && item?.likes.includes(visitor)))];
    }));
  }, Boolean(vote));
}

export function readThemeStats(slugs, visitor) {
  return snapshot(slugs, visitor);
}

export function saveThemeLike(slugs, visitor, slug, liked) {
  return snapshot(slugs, visitor, { slug, liked });
}

export async function countThemeDownload(slug) {
  const credentials = redisCredentials();
  if (credentials) return redis(credentials, ['INCR', prefix + slug + ':downloads']);
  return local(stats => {
    const item = stats[slug] ??= { likes: [], downloads: 0 };
    item.downloads++;
  }, true);
}
