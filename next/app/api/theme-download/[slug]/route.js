import { catalogFile } from '../../../lib/catalog';
import { downloadClient, rateLimit } from '../../../lib/rate-limit';
import { countThemeDownload } from '../../../lib/theme-stats';

async function download(request, { params }, includeBody) {
  let count = false;
  if (includeBody) {
    try {
      const limited = await rateLimit('download', downloadClient(request));
      if (limited) return limited;
      count = true;
    } catch {
      // The edge limit still applies. Keep downloads available during a Redis outage.
    }
  }
  const { slug } = await params;
  const body = await catalogFile(slug);
  if (!body) return new Response(null, { status: 404 });
  if (count) await countThemeDownload(slug).catch(() => {});
  return new Response(includeBody ? body : null, { headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Disposition': 'attachment; filename="' + slug + '.json"',
    'Content-Length': String(Buffer.byteLength(body)),
    'Cache-Control': 'no-store',
  } });
}

export function GET(request, context) {
  return download(request, context, true);
}

export function HEAD(request, context) {
  return download(request, context, false);
}
