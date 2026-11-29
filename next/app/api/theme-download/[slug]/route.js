import { catalogFile } from '../../../lib/catalog';
import { countThemeDownload } from '../../../lib/theme-stats';

async function download({ params }, count) {
  const { slug } = await params;
  const body = await catalogFile(slug);
  if (!body) return new Response(null, { status: 404 });
  if (count) await countThemeDownload(slug).catch(() => {});
  return new Response(count ? body : null, { headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Disposition': 'attachment; filename="' + slug + '.json"',
    'Content-Length': String(Buffer.byteLength(body)),
    'Cache-Control': 'no-store',
  } });
}

export function GET(_request, context) {
  return download(context, true);
}

export function HEAD(_request, context) {
  return download(context, false);
}
