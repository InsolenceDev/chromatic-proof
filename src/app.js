import { formatRatio, normalizeHex, ratioOf, standards } from './color.js';
import { pairLink, pairs, readLibrary, readLink, samePair, toCSS, views } from './pairs.js';
import { suggest } from './repair.js';

const $ = id => document.getElementById(id);
const fields = ['ink', 'paper'];
const storageKey = 'chromatic-proof:library:v1';
let { pair, view } = readLink(location.hash) ?? { pair: pairs[0], view: views[0] };
let saved = [];
let persistent = true;
let previous;
let suggestionFrame;
let messageTimer;

try {
  saved = readLibrary(localStorage.getItem(storageKey));
} catch {
  persistent = false;
}

function node(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}

function icon(id) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS(svg.namespaceURI, 'use');
  use.setAttribute('href', '#' + id);
  svg.setAttribute('aria-hidden', 'true');
  svg.append(use);
  return svg;
}

function message(text) {
  clearTimeout(messageTimer);
  $('toast').textContent = text;
  messageTimer = setTimeout(() => { $('toast').textContent = ''; }, 2600);
}

function drawPoster() {
  const wave = $('wave');
  for (let i = 0; i < 52; i++) {
    const t = i / 51;
    const ellipse = document.createElementNS(wave.namespaceURI, 'ellipse');
    const x = -55 + 750 * t;
    const y = 155 + 33 * Math.sin(2 * Math.PI * t);
    const angle = 54 * Math.cos(2 * Math.PI * t + 0.75);
    ellipse.setAttribute('rx', '51');
    ellipse.setAttribute('ry', String(78 + 68 * Math.sin(2 * Math.PI * t - 0.85) ** 2));
    ellipse.setAttribute('transform', 'translate(' + x + ' ' + y + ') rotate(' + angle + ')');
    wave.append(ellipse);
  }
}

function scoreCell(ratio, minimum) {
  const cell = node('td');
  if (!minimum) {
    cell.textContent = '—';
    cell.setAttribute('aria-label', 'No separate threshold');
  } else {
    const passes = ratio >= minimum;
    const badge = node('span', 'status ' + (passes ? 'pass' : 'fail'), passes ? 'Pass' : 'Fail');
    badge.prepend(icon(passes ? 'check' : 'cross'));
    badge.title = 'Minimum ' + minimum + ':1';
    cell.append(badge);
  }
  return cell;
}

function updateSuggestions() {
  const target = Number($('target').value);
  const hint = $('guidance');
  $('fixes').replaceChildren();
  if (ratioOf(pair) >= target) {
    hint.textContent = 'This pair meets your ' + target + ':1 target.';
  } else {
    hint.textContent = 'Apply a shade below to reach ' + target + ':1.';
    for (const key of fields) {
      const shade = suggest(pair[key], pair[key === 'ink' ? 'paper' : 'ink'], target);
      if (!shade) continue;
      const proposal = { ...pair, [key]: shade };
      const button = node('button', 'fix bordered');
      const dot = node('span', 'dot');
      dot.style.backgroundColor = shade;
      const label = key === 'ink' ? 'Foreground' : 'Background';
      button.append(dot, node('strong', '', label), shade, icon('right'));
      button.setAttribute('aria-label', 'Apply ' + label.toLowerCase() + ' ' + shade +
        ' for ' + formatRatio(ratioOf(proposal)) + ':1');
      button.onclick = () => {
        const original = pair;
        choose(proposal);
        previous = original;
        // Keep focus on Undo when the pending frame would replace the button.
        cancelAnimationFrame(suggestionFrame);
        updateSuggestions();
        $('undo').focus();
      };
      $('fixes').append(button);
    }
    if (!$('fixes').childElementCount) {
      hint.textContent = 'Neither color can stay fixed at this target. Move one toward black and the other toward white.';
    }
  }
  if (previous) {
    const undo = node('button', '', 'Undo change');
    undo.id = 'undo';
    undo.onclick = () => {
      choose(previous);
      $('target').focus();
    };
    hint.append(' ', undo);
  }
}

function updateBookmark() {
  const active = saved.some(item => samePair(item, pair));
  $('count').textContent = saved.length;
  $('save').setAttribute('aria-pressed', String(active));
  $('save').title = active ? 'Remove saved pair' : 'Save pair';
  $('save').setAttribute('aria-label', active ? 'Saved pair' : 'Save pair');
  $('save').querySelector('span').textContent = active ? 'Saved' : 'Save pair';
}

function updateView() {
  for (const button of document.querySelectorAll('[data-view]')) {
    const isCurrent = button.dataset.view === view;
    button.setAttribute('aria-pressed', String(isCurrent));
    $(button.dataset.view).hidden = !isCurrent;
  }
  const hash = pairLink(pair, view);
  if (location.hash !== hash) history.replaceState(null, '', hash);
}

function render(editing) {
  for (const key of fields) {
    if (key !== editing) $(key).value = pair[key];
    $(key + '-picker').value = pair[key];
    document.querySelector('.sample').style.setProperty('--' + key, pair[key]);
  }
  validateFields();
  updateView();
  updateBookmark();

  const ratio = ratioOf(pair);
  $('ratio').replaceChildren(formatRatio(ratio), node('span', '', ':1'));
  $('scores').replaceChildren(...standards.map(({ label, aa, aaa }) => {
    const row = node('tr');
    const header = node('th', '', label);
    header.scope = 'row';
    row.append(header, scoreCell(ratio, aa), scoreCell(ratio, aaa));
    return row;
  }));
  cancelAnimationFrame(suggestionFrame);
  $('fixes').replaceChildren();
  suggestionFrame = requestAnimationFrame(updateSuggestions);
}

function choose(next, editing) {
  previous = undefined;
  pair = next;
  render(editing);
}

function validateFields() {
  for (const key of fields) {
    $(key).setAttribute('aria-invalid', String(!normalizeHex($(key).value)));
  }
  const valid = fields.every(key => normalizeHex($(key).value));
  $('hint').hidden = valid;
  $('hint').textContent = valid ? '' : 'Enter 3 or 6 hex digits, like #443AD8. The preview keeps your last valid pair. Press Esc to restore it.';
  for (const id of ['copy-css', 'share', 'save', 'exchange', 'target']) $(id).disabled = !valid;
  $('fixes').hidden = !valid;
  return valid;
}

for (const key of fields) {
  const input = $(key);
  input.addEventListener('focus', () => input.select());
  input.addEventListener('input', () => {
    if (validateFields()) choose({ ink: normalizeHex($('ink').value), paper: normalizeHex($('paper').value) }, key);
  });
  input.addEventListener('blur', () => {
    const normalized = normalizeHex(input.value);
    if (normalized) input.value = normalized;
  });
  input.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      input.value = pair[key];
      input.select();
      // The other field might have changed while this one was invalid.
      if (validateFields()) choose({ ink: normalizeHex($('ink').value), paper: normalizeHex($('paper').value) });
    }
    if (event.key === 'Enter' && validateFields()) input.blur();
  });
  $(key + '-picker').addEventListener('input', event => {
    choose({ ...pair, [key]: normalizeHex(event.target.value) });
  });
}

$('exchange').onclick = () => choose({ ink: pair.paper, paper: pair.ink });
$('target').onchange = updateSuggestions;
document.querySelectorAll('[data-view]').forEach(button => {
  button.onclick = () => {
    view = button.dataset.view;
    updateView();
  };
});
window.addEventListener('hashchange', () => {
  const linked = readLink(location.hash);
  view = linked?.view ?? views[0];
  choose(linked?.pair ?? pairs[0]);
});

function swatch(colors, tag) {
  const el = node(tag, 'swatch', 'Aa');
  el.style.color = colors.ink;
  el.style.backgroundColor = colors.paper;
  return el;
}

let offset = 0;
function nextPicks() {
  offset = (offset + 6) % pairs.length;
  $('picks').replaceChildren(...pairs.slice(offset, offset + 6).map(colors => {
    const button = swatch(colors, 'button');
    const name = colors.ink + ' on ' + colors.paper;
    button.title = name;
    button.setAttribute('aria-label', 'Aa · Use ' + name);
    button.onclick = () => choose(colors);
    return button;
  }));
}

$('next').onclick = nextPicks;

function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(saved));
    persistent = true;
  } catch {
    persistent = false;
  }
  updateBookmark();
}

$('save').onclick = () => {
  const active = saved.some(item => samePair(item, pair));
  saved = active ? saved.filter(item => !samePair(item, pair)) : [pair, ...saved];
  persist();
  if (!persistent) message('Storage unavailable. Changes last only until reload.');
  else message(active ? 'Pair removed' : 'Pair saved in this browser');
};

function fillLibrary() {
  $('storage-note').textContent = !saved.length
    ? 'Choose “Save pair” above the preview to keep a combination here.'
    : persistent ? 'Choose a pair to see it in the preview. Saved only in this browser.'
      : 'Storage unavailable. Download your pairs before leaving this page.';
  $('download-css').hidden = !saved.length;
  $('saved-list').replaceChildren(...saved.map((colors, index) => {
    const row = node('div', 'saved-row');
    const name = colors.ink + ' on ' + colors.paper;
    const load = node('button', 'quiet');
    const label = node('span', '', name);
    label.append(node('br'), node('small', '', formatRatio(ratioOf(colors)) + ':1'));
    load.append(swatch(colors, 'span'), label);
    load.onclick = () => {
      choose(colors);
      $('library').close();
      $('ink').focus();
    };
    const remove = node('button', 'quiet');
    remove.setAttribute('aria-label', 'Remove ' + name);
    remove.append(icon('cross'));
    remove.onclick = () => {
      saved.splice(index, 1);
      persist();
      fillLibrary();
      const next = $('saved-list').children[Math.min(index, saved.length - 1)];
      (next?.lastElementChild ?? $('library').querySelector('form button')).focus();
    };
    row.append(load, remove);
    return row;
  }));
}

$('open-library').onclick = () => {
  fillLibrary();
  $('library').showModal();
};
$('explain').onclick = () => $('about').showModal();

async function copy(text, success) {
  try {
    await navigator.clipboard.writeText(text);
    message(success);
  } catch {
    const field = $('manual').querySelector('textarea');
    field.value = text;
    $('manual').showModal();
    field.select();
  }
}

$('share').onclick = () => copy(location.href, 'Link copied');
$('copy-css').onclick = () => copy(toCSS([pair]), 'CSS copied');
$('download-css').onclick = () => {
  const file = new Blob([toCSS(saved)], { type: 'text/css' });
  const link = node('a');
  link.href = URL.createObjectURL(file);
  link.download = 'chromatic-proof.css';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1500);
};

drawPoster();
nextPicks();
render();
