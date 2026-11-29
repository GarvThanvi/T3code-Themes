import { getCatalog } from '../../lib/catalog';
import { githubLikeIdentity, githubSignInAvailable } from '../../lib/github-auth';
import { isSameOrigin, JSONRequestError, readJSON } from '../../lib/json-request';
import { downloadClient, rateLimit } from '../../lib/rate-limit';
import { countThemeDownload, readThemeStats, saveThemeLike } from '../../lib/theme-stats';

const unavailable = () => Response.json({ error: 'Theme statistics are temporarily unavailable.' }, { status: 503 });

function statistics(stats, visitor) {
  return Response.json(stats, { headers: {
    'Cache-Control': 'private, no-store',
    'X-Theme-Likes-Auth': visitor ? 'signed-in' : githubSignInAvailable ? 'sign-in' : 'unavailable',
  } });
}

const getSlugs = async () => (await getCatalog()).map(theme => theme.slug);

export async function GET() {
  try {
    const [slugs, visitor] = await Promise.all([getSlugs(), githubLikeIdentity()]);
    return statistics(await readThemeStats(slugs, visitor), visitor);
  } catch {
    return unavailable();
  }
}

export async function POST(request) {
  if (!isSameOrigin(request)) return new Response(null, { status: 403 });
  try {
    const input = await readJSON(request, 1024, 'Theme statistics request is too large.');
    const { slug, liked, download } = input ?? {};
    const vote = typeof liked === 'boolean' && download === undefined;
    const countDownload = liked === undefined && download === true;
    if (typeof slug !== 'string' || (!vote && !countDownload)) return new Response(null, { status: 400 });
    const slugs = await getSlugs();
    if (!slugs.includes(slug)) return new Response(null, { status: 404 });
    if (vote) {
      const visitor = await githubLikeIdentity();
      if (!visitor) return new Response(null, { status: 401 });
      const limited = await rateLimit('like', visitor);
      if (limited) return limited;
      return statistics(await saveThemeLike(slugs, visitor, slug, liked), visitor);
    }
    const limited = await rateLimit('download', downloadClient(request));
    if (limited) return limited;
    await countThemeDownload(slug);
    return new Response(null, { status: 204 });
  } catch (error) {
    if (error instanceof JSONRequestError) return new Response(null, { status: error.status });
    return unavailable();
  }
}
