import { normalizeHex, ratioOf, formatRatio } from './color.js';

const presets = [
  ['EAFE92', '443AD8'], ['592443', 'FFA8C2'], ['164633', 'CBE9D1'],
  ['FFE0AA', '8D3025'], ['182F5B', 'A7D9FF'], ['FFCE58', '262037'],
  ['5A307C', 'E4CBFF'], ['ECF5E2', '005B58'], ['222634', 'DDE5EA'],
  ['F5EAFB', '8F2270'], ['153841', '87E5C5'], ['621F15', 'FFC674'],
  ['F8ECDA', '1A373D'], ['002E78', '82DFFF'], ['FFBAB2', '5B222A'],
  ['EBF4FF', '243970'], ['400A53', 'E49FEC'], ['C3FFE4', '105634'],
];

export const pairs = presets.map(([ink, paper]) => ({ ink: '#' + ink, paper: '#' + paper }));
export const views = ['poster', 'article', 'interface'];
export const samePair = (a, b) => a.ink === b.ink && a.paper === b.paper;

export function pairLink({ ink, paper }, view) {
  return '#' + ink.slice(1) + '-on-' + paper.slice(1) + '/' + view;
}

export function readLink(fragment) {
  const match = /^#([0-9a-f]{6})-on-([0-9a-f]{6})(?:\/([a-z]+))?$/i.exec(fragment);
  if (!match) return null;
  const view = match[3] || 'poster';
  if (!views.includes(view)) return null;
  return { pair: { ink: normalizeHex(match[1]), paper: normalizeHex(match[2]) }, view };
}

export function readLibrary(raw) {
  let saved;
  try {
    saved = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(saved)) return [];
  return saved.flatMap(entry => {
    const ink = normalizeHex(entry?.ink);
    const paper = normalizeHex(entry?.paper);
    return ink && paper ? [{ ink, paper }] : [];
  });
}

export function toCSS(colors) {
  const blocks = colors.map((pair, i) => {
    const suffix = colors.length > 1 ? '-' + (i + 1) : '';
    const ratio = formatRatio(ratioOf(pair));
    return [
      '  /* Contrast ' + ratio + ':1 */',
      '  --ink' + suffix + ': ' + pair.ink + ';',
      '  --paper' + suffix + ': ' + pair.paper + ';',
    ].join('\n');
  });
  return ':root {\n' + blocks.join('\n\n') + '\n}\n';
}
