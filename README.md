# hossain.me — Midnight Deep Blue

Personal portfolio of Mohammad Hossain (www.hossain.me), in the Midnight Deep Blue visual identity (it replaced the first Obsidian Emerald theme). A static site with no build step: plain HTML, CSS and JavaScript, plus a live Three.js background. It is served by GitHub Pages behind Cloudflare.

## Run it locally

Any static file server works. From the project folder:

```powershell
python -m http.server 8765 --bind 127.0.0.1
```

Then open http://127.0.0.1:8765/. You need a server, because `js/scene.js` is an ES module and browsers block modules on `file://`. In the Claude desktop app, the `mh-portfolio` entry in `.claude/launch.json` starts the same server.

## Deploy

The site deploys the way the original did: commit to the branch GitHub Pages publishes, and Pages serves it at the domain in `CNAME`. There is nothing to build.

- `_config.yml` keeps `design-mockups/`, `README.md` and `REDESIGN-REPORT.md` off the published site. Jekyll already skips folders that start with `_` or `.` (`_review/`, `.claude/`).
- After a deploy, purge the Cloudflare cache so visitors get the new `css/styles.css` and `js/*.js` files.
- Do not deploy before the owner has reviewed the redesign branch (`redesign/obsidian-emerald`).

## Files

| Path | What it is |
| --- | --- |
| `index.html` | All page content. The `<head>` (meta tags, structured data, analytics) is kept from the original. |
| `css/styles.css` | Design system: tokens for both themes, the liquid-glass component (`.lg`), layout, motion, responsive rules and fallbacks. |
| `js/main.js` | Interface behaviour: theme switch, motion pause, intro, mobile menu, active nav item, reveal-on-scroll, counters, pointer effects, contact form. |
| `js/scene.js` | The WebGL background: one canvas with a different 3D composition per section. It loads Three.js only when the browser can run it. |
| `images/` | Original profile photo and icons, plus the new `og-image.jpg` (1200×630 share image). |
| `_review/` | Redesign evidence: the original site, content manifests, the parity checker, screenshots and Lighthouse reports. Not published. |

## How the pieces fit

- **Theme.** A small inline script at the top of `<body>` applies the saved theme (`localStorage` key `portfolio-theme`) before first paint, so there is no flash. `main.js` handles the toggle and sends an `mh:themechange` event, which the 3D scene uses to switch its lighting.
- **Motion.** The page respects the OS "reduce motion" setting: no intro, no animation, and counters show their final values. The pause button in the nav (`mh-motion` in `localStorage`) stops the background and the CSS animations for anyone who wants that.
- **3D background.** `scene.js` waits until the page has loaded and the browser is idle, then imports Three.js r0.187 from jsDelivr. Each `[data-scene]` section has its own composition, and they blend as you scroll. Quality adapts to the device: pixel density drops on slow frames, the physical-glass material runs only on strong desktops, and rendering pauses in hidden tabs. If WebGL is unavailable, or the device asks to save data or has 2 GB of memory or less, Three.js is never downloaded and a CSS gradient background shows instead (`html.no-webgl`).
- **Environment light.** `main.js` writes the page's scroll progress (0 to 1) to the CSS variable `--scroll`, and `scene.js` passes the same value to its shaders as `uScroll`. As you scroll down, the key light in the 3D backdrop and the background glow travel across the page and shift from electric blue to azure to indigo. The rim light on every glass panel turns with it.
- **Floating glass panels.** Three decorative glass panels float around the portrait and tilt with the pointer; the 3D hero has matching glass panels. All are hidden from screen readers and contain no text. On screens 860px wide and narrower they move to the frame edges so they never cover the face.
- **Fonts.** Space Grotesk, Manrope and JetBrains Mono come from Google Fonts. Fallback faces matched to their measurements mean the page doesn't shift when the web fonts arrive.
- **Contact form.** As in the original, it opens the visitor's email app with a pre-filled message (`mailto:`). Nothing is sent to a server.

## Checking content against the original

```powershell
bash _review/capture.sh / _review/after-manifest.json
```

```powershell
python _review/check-parity.py
```

The local server must be running for the capture step, which also needs Chrome. The checker compares the page with `_review/baseline-manifest.json`, taken from the original site, and fails if any original text, link, form field, nav item, section, image or element id is missing or changed.
