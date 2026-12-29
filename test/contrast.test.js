import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contrast, formatRatio, fromHex, linearChannel, luminance, normalizeHex, ratioOf, standards, toHex } from '../src/color.js';
import { pairLink, pairs, readLibrary, readLink, samePair, toCSS, views } from '../src/pairs.js';
import { suggest } from '../src/repair.js';

const white = '#FFFFFF';
const black = '#000000';

test('normalizes opaque sRGB, preserving leading zeroes', () => {
  assert.equal(normalizeHex('  #0fA  '), '#00FFAA');
  assert.equal(normalizeHex('123456'), '#123456');
  assert.deepEqual(fromHex('#000Fff'), [0, 15, 255]);
  assert.equal(toHex([0, 15, 255]), '#000FFF');
  for (const value of [null, 0, {}, '##123', '1234', '#FFFFFFFF', '0xff00', 'red', 'fff;']) {
    assert.equal(normalizeHex(value), null);
    assert.throws(() => fromHex(value), TypeError);
  }
});

test('applies the WCAG sRGB transfer function on both sides of its breakpoint', () => {
  assert.equal(linearChannel(10), 10 / 255 / 12.92);
  assert.equal(linearChannel(11), ((11 / 255 + 0.055) / 1.055) ** 2.4);
  assert.equal(luminance([255, 0, 0]), 0.2126);
  assert.equal(luminance([0, 255, 0]), 0.7152);
  assert.equal(luminance([0, 0, 255]), 0.0722);
});

test('contrast is symmetric and bounded, with exact extremes', () => {
  assert.equal(contrast(fromHex(black), fromHex(white)), 21);
  for (const { ink, paper } of pairs) {
    assert.equal(ratioOf({ ink, paper: ink }), 1);
    const ratio = ratioOf({ ink, paper });
    assert.ok(ratio >= 1 && ratio <= 21);
    assert.equal(ratioOf({ ink: paper, paper: ink }), ratio);
  }
});

test('values just below a threshold never display a passing ratio', () => {
  assert.deepEqual(standards.map(s => [s.aa, s.aaa]), [[4.5, 7], [3, 4.5], [3, null]]);
  assert.equal(formatRatio(4.49999), '4.49');
  assert.equal(formatRatio(7), '7.00');
  assert.equal(formatRatio(ratioOf({ ink: '#777777', paper: white })), '4.47');
  assert.ok(ratioOf({ ink: '#767676', paper: white }) > 4.5);
});

test('repair leaves a passing color alone, changes a near miss, and reports impossible targets', () => {
  assert.equal(suggest('#fff', black, 7), white);
  assert.equal(suggest('#777', white, 4.5), '#767676');
  assert.equal(suggest('#777', '#777', 7), null);
});

test('repaired sRGB bytes meet the requested ratio whenever a one-color change can work', () => {
  for (const fixed of [black, white, '#777', '#599FB0', '#0F0', '#641142']) {
    for (const changing of [fixed, '#F00', '#00F', '#0F0', '#B558DB']) {
      for (const target of [3, 4.5, 7]) {
        const result = suggest(changing, fixed, target);
        const canPass = [black, white].some(ink => ratioOf({ ink, paper: fixed }) >= target);
        if (canPass) {
          assert.match(result, /^#[A-F0-9]{6}$/);
          assert.ok(ratioOf({ ink: result, paper: fixed }) >= target);
        } else {
          assert.equal(result, null);
        }
      }
    }
  }
});

test('share links round-trip every preset and view and reject invalid fragments', () => {
  for (const pair of pairs) {
    for (const view of views) assert.deepEqual(readLink(pairLink(pair, view)), { pair, view });
  }
  assert.deepEqual(readLink('#ffffff-on-000000'), { pair: { ink: white, paper: black }, view: 'poster' });
  for (const hash of ['', '#ffff-on-000000', '#ffffff-on-000000/unknown', '#gggggg-on-aaaaaa']) {
    assert.equal(readLink(hash), null);
  }
});

test('damaged browser storage retains only valid pairs', () => {
  for (const raw of [null, 'not json', '{}']) assert.deepEqual(readLibrary(raw), []);
  const good = { ink: white, paper: black };
  const saved = readLibrary(JSON.stringify([null, {}, { ink: 'FFF', paper: '000' }, { ink: 'bad-value', paper: '#000' }]));
  assert.deepEqual(saved, [good]);
  assert.ok(samePair(good, saved[0]));
  assert.ok(!samePair(good, { ink: black, paper: white }));
});

test('CSS for one pair uses bare names and multiple pairs get unique numbered names', () => {
  const pair = { ink: white, paper: black };
  assert.equal(toCSS([pair]), ':root {\n  /* Contrast 21.00:1 */\n  --ink: #FFFFFF;\n  --paper: #000000;\n}\n');
  const sheet = toCSS([pair, { ink: black, paper: white }]);
  assert.match(sheet, /--ink-1: #FFFFFF;/);
  assert.match(sheet, /--paper-2: #FFFFFF;/);
});
