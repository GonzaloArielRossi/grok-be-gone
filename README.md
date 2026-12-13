# Grok Be Gone

A browser extension for **X** (formerly Twitter) that strips Grok-related UI from the site: sidebar entries, in-app panels, post actions, and optional filtering of posts that mention or link to Grok. Settings are synced across devices and work the same in Chromium-based browsers and Firefox.

---

## Install

<p align="center">
  <a href="https://chromewebstore.google.com/detail/grok-be-gone/pooagggdflijbacfbaphaehojpgmkfcg" title="Grok Be Gone on the Chrome Web Store">
    <img
      src="https://developer.chrome.com/static/docs/webstore/branding/image/mPGKYBIR2uCP0ApchDXE.png"
      alt="Available in the Chrome Web Store"
      height="60"
    />
  </a>
  &nbsp;&nbsp;
  <a href="https://addons.mozilla.org/firefox/addon/grok-be-gone/" title="Grok Be Gone on Firefox Add-ons">
    <img
      src="https://blog.mozilla.org/addons/files/2020/04/get-the-addon-fx-apr-2020.svg"
      alt="Get the add-on for Firefox"
      height="60"
    />
  </a>
</p>

Direct links: [Chrome Web Store](https://chromewebstore.google.com/detail/grok-be-gone/pooagggdflijbacfbaphaehojpgmkfcg) · [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/grok-be-gone/)

---

## Highlights

- Hide Grok in the sidebar and floating launcher, drawer, profile cards, and post composer extras (Enhance / Explain).
- Optionally hide timeline posts that tag **@grok** or link to Grok.
- Declutter the sidebar and overflow menu (Communities, Premium, ads, jobs, and more) with granular toggles.
- Optional removal of the Premium subscribe promo card.
- Hide X's new Today's News card while keeping the rest of the right rail.
- Early application of styles so clutter is hidden as soon as possible on page load.
- Preference changes apply to open X tabs automatically.

## Development

Install dependencies with `pnpm install`, then run `pnpm check` for formatting,
lint, and Chrome/Firefox manifest validation. Use `pnpm run build:firefox` to
create an unpacked Firefox build in `firefox/`, or `pnpm run release:all` to
create Chrome and Firefox archives in `releases/`.

---

## Reception

|        |        |
| ------ | ------ |
| Rating | ~4.7 ★ |
| Users  | 2k+    |

---

## Screenshots

|                                                                  |                                                               |                                                             |
| :--------------------------------------------------------------: | :-----------------------------------------------------------: | :---------------------------------------------------------: |
| ![Extension options — overview](https://i.imgur.com/mEUAmm9.png) | ![Sidebar and Grok controls](https://i.imgur.com/rAhSoL5.png) | ![Fine-tune sidebar items](https://i.imgur.com/5CaRFXk.png) |

---

## License

Apache License 2.0.
