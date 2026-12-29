# Chromatic Proof

See how a color pair reads on a festival poster, an article, and a booking screen. Check its WCAG 2.2 contrast, try a nearby passing shade, and copy the result as CSS.

**[Open Chromatic Proof](https://insolencedev.github.io/chromatic-proof/)** · [Try a pair just below AA](https://insolencedev.github.io/chromatic-proof/#777777-on-FFFFFF/article) · [Mobile preview](docs/mobile.png) · [Test runs](https://github.com/InsolenceDev/chromatic-proof/actions/workflows/pages.yml)

[![A lime festival poster on violet with a 6.71 to 1 contrast ratio and separate WCAG results for text and graphics](docs/preview.png)](https://insolencedev.github.io/chromatic-proof/)

## Try a repair

1. Enter `#777` for the foreground and `#fff` for the background. The ratio is 4.47 to 1, just under the AA threshold for normal text.
2. With the target set to 4.5, choose the suggested foreground, `#767676`. Switch between the three previews to inspect the difference. **Undo change** restores the original pair.
3. **Copy CSS** gives you `--ink` and `--paper`. Save several pairs and use **Saved → Download CSS** to get numbered custom properties in a single stylesheet.

**Copy link** includes the two colors and the selected preview in the URL fragment. Your library stays in local browser storage. When storage is unavailable, download your pairs before closing the tab.

## What changed

Chromatic Proof adapts Lea Verou’s [Contrast Ratio](https://github.com/siege-media/contrast-ratio/tree/7ff045d1d50b1f3cc555b1ccab98098ef6c34872) calculations for luminance, contrast, and hex output. The [color module](src/color.js) uses the WCAG 2.2 sRGB breakpoint and compares unrounded values. The interface rounds down to two decimal places so a near miss never looks like a pass.

The new workbench adds live specimens, separate text and graphics checks, one-color repairs, a saved library, and CSS export. The [repair algorithm](src/repair.js) samples 1,001 lightness levels in [Oklab](https://bottosson.github.io/posts/oklab/). It reduces chroma when needed to fit sRGB, rounds to 8-bit channels, and checks the resulting CSS color against the target. It selects the closest passing sample by Oklab distance. A different hue could yield a closer match. Some targets require changing both colors.

The checker accepts opaque three- or six-digit sRGB hex values. For gradients, transparent layers, and images, check the actual composited colors behind the text. A passing pair alone cannot establish page accessibility. See the WCAG guidance for [normal and large text](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html), [enhanced contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-enhanced.html), and [non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html).

## Run locally

Use Node.js 22.12 or newer. The app has no runtime dependencies. The browser checks use Playwright and axe-core with an installed copy of Edge on Windows or Chrome on other platforms. Set `BROWSER_CHANNEL` to `chrome` or `msedge` to switch browsers.

```sh
npm ci --ignore-scripts
npm test
npm run build
npm run test:browser
```

The [browser suite](scripts/browser.js) serves `dist/` under the same path as GitHub Pages. It checks layouts from 320 to 1,360 pixels wide, runs automated accessibility checks, tries a repair and undo, reloads saved pairs, and verifies the downloaded CSS. GitHub Actions runs both suites before publishing.

Run `npm run test:browser -- --preview` to refresh the [phone screenshot](docs/mobile.png) from the festival poster example.

To try the build yourself, start a local server with Python 3.

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open [localhost:8000](http://127.0.0.1:8000/). The build copies the app, fonts, and license notices to `dist/` for static hosting under any path.

## Credits and licenses

Chromatic Proof is available under the [MIT license](LICENSE). The adapted Contrast Ratio code retains [Lea Verou’s MIT notice](licenses/contrast-ratio.txt). The bundled Latin variable fonts use the SIL Open Font License 1.1 and are distributed through [Fontsource](https://fontsource.org/). See the notices for [Archivo](licenses/archivo.txt), [DM Sans](licenses/dm-sans.txt), and [Source Serif 4](licenses/source-serif-4.txt).
