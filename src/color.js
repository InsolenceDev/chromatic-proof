/**
 * Adapted from Lea Verou's Color.luminance, Color.contrast and Color.toHex
 * in siege-media/contrast-ratio, revision 7ff045d1d50b1f3cc555b1ccab98098ef6c34872.
 * Copyright (c) 2013 Lea Verou. MIT license in ../licenses/contrast-ratio.txt.
 *
 * Use the WCAG 2.2 sRGB breakpoint. Compare full-precision ratios, even when
 * the difference would be invisible at two decimal places.
 */
export function normalizeHex(value) {
  if (typeof value !== 'string') return null;
  const digits = value.trim().replace(/^#/, '');
  if (!/^([a-f\d]{3}|[a-f\d]{6})$/i.test(digits)) return null;
  const expanded = digits.length === 3 ? digits.replace(/./g, '$&$&') : digits;
  return '#' + expanded.toUpperCase();
}

export function fromHex(value) {
  const hex = normalizeHex(value);
  if (!hex) throw new TypeError('Expected an opaque sRGB hex color');
  return hex.slice(1).match(/../g).map(pair => Number.parseInt(pair, 16));
}

export function toHex(rgb) {
  const uint8ToHex = channel => channel.toString(16).padStart(2, '0');
  return '#' + rgb.map(uint8ToHex).join('').toUpperCase();
}

export function linearChannel(channel) {
  const s = channel / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function luminance(rgb) {
  const [r, g, b] = rgb.map(linearChannel);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(rgb1, rgb2) {
  const l1 = luminance(rgb1) + 0.05;
  const l2 = luminance(rgb2) + 0.05;
  return l1 >= l2 ? l1 / l2 : l2 / l1;
}

export function ratioOf({ ink, paper }) {
  return contrast(fromHex(ink), fromHex(paper));
}

export function formatRatio(ratio) {
  return (Math.floor(ratio * 100) / 100).toFixed(2);
}

export const standards = [
  { label: 'Normal text', aa: 4.5, aaa: 7 },
  { label: 'Large text', aa: 3, aaa: 4.5 },
  { label: 'UI & graphics', aa: 3, aaa: null },
];
