import parse from 'css-tree/parser';
import { ident } from 'css-tree/utils';
import walk from 'css-tree/walker';

const assetFunctions = new Set(['url', 'src', 'image', 'image-set', '-webkit-image-set']);
const substitutions = new Set(['var', 'env', 'attr', 'if']);
const assetError = 'Embed CSS assets as data URLs.';

function isEmbedded(url) {
  return /^(?:data:(?:image\/|font\/|application\/(?:font-|x-font-|vnd\.ms-fontobject))|#)/i.test(url.trim());
}

export function validateThemeCSS(source) {
  if (!source) return;
  let sheet;
  try {
    sheet = parse(source, {
      parseCustomProperty: true,
      onParseError(error) { throw error; },
    });
  } catch {
    throw new Error('Use valid CSS in the theme.');
  }

  walk(sheet, node => {
    if (node.type === 'Raw') throw new Error('Use valid CSS in the theme.');
    if (node.type === 'Atrule' && ident.decode(node.name).toLowerCase() === 'import') throw new Error(assetError);
    if (node.type === 'Url' && !isEmbedded(node.value)) throw new Error(assetError);
    if (node.type !== 'Function') return;

    const name = ident.decode(node.name).toLowerCase();
    if (!assetFunctions.has(name)) return;
    walk(node, (value, item, list) => {
      if (value.type === 'String' && list === node.children && !isEmbedded(value.value)) throw new Error(assetError);
      if (value.type === 'Function' && substitutions.has(ident.decode(value.name).toLowerCase())) throw new Error(assetError);
    });
  });
}
