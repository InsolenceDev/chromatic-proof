import { contrast, fromHex, linearChannel, toHex } from './color.js';

// Matrix coefficients from Björn Ottosson's Oklab definition.
// https://bottosson.github.io/posts/oklab/
function toOklab(rgb) {
  const [r, g, b] = rgb.map(linearChannel);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
  ];
}

function toLinearRgb(lightness, a, b) {
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  return [
     4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
  ];
}

function toByte(value) {
  const s = value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055;
  return Math.round(s * 255);
}

const inGamut = rgb => rgb.every(x => x >= 0 && x <= 1);

// Keep hue fixed and only reduce chroma when the new shade falls outside sRGB.
function shade(lightness, a, b) {
  let rgb = toLinearRgb(lightness, a, b);
  if (!inGamut(rgb)) {
    let low = 0;
    let high = 1;
    for (let i = 0; i < 12; i++) {
      const c = (low + high) / 2;
      if (inGamut(toLinearRgb(lightness, a * c, b * c))) low = c;
      else high = c;
    }
    rgb = toLinearRgb(lightness, a * low, b * low);
  }
  return rgb.map(toByte);
}

/**
 * Search 1,001 lightness values in both directions. Score the rounded sRGB
 * result, exactly as it will be used in CSS. The best hue-preserving sample
 * need not be the global nearest neighbor over all possible sRGB colors.
 */
export function suggest(changing, fixed, target) {
  const original = fromHex(changing);
  const other = fromHex(fixed);
  if (contrast(original, other) >= target) return toHex(original);

  const [lightness, a, b] = toOklab(original);
  let best = null;
  let distance = Infinity;
  for (let i = 0; i <= 1000; i++) {
    const candidate = shade(i / 1000, a, b);
    if (contrast(candidate, other) < target) continue;
    const [l2, a2, b2] = toOklab(candidate);
    const score = (lightness - l2) ** 2 + (a - a2) ** 2 + (b - b2) ** 2;
    if (score < distance) {
      best = candidate;
      distance = score;
    }
  }
  return best && toHex(best);
}
