<p align="center">
  <img src="extension/icons/128.png" width="92" height="92" alt="">
</p>

<h1 align="center">OneVideo</h1>

<p align="center">
  Watch the YouTube video you came for, without the next recommendation pulling you away.
</p>

<p align="center">
  OneVideo by <strong>isenor</strong><br>
  Chrome 120+ · Manifest V3 · English and فارسی · <a href="LICENSE">MIT</a>
</p>

<p align="center">
  <a href="#installation">Install</a> · <a href="#screenshots">Screenshots</a> · <a href="#privacy-and-permissions">Privacy</a> · <a href="#development">Development</a> · <a href="#roadmap">Roadmap</a>
</p>

## Features

Open YouTube, type what you want to watch, and choose a result. OneVideo keeps the search bar, navigation, player controls and playlists available. Use the popup to decide what else stays on screen.

| Control | What it does | Default |
| --- | --- | :---: |
| Focus Mode | Pause or resume all filters without losing your choices. | On |
| Hide recommendations | Replace the home feed with search. Hide suggested videos beside the player and at the end of playback. | On |
| Hide Shorts | Hide Shorts shelves, navigation links and individual cards. Direct links still open. | On |
| Hide comments | Hide the comments section and its entry point. | Off |
| Hide live chat | Hide the live chat panel independently of comments. | Off |
| Disable autoplay | Use YouTube’s autoplay switch and cancel the next-video countdown when available. Leave playlists alone. | On |
| Block ads | Block known ad requests, hide sponsored cards and overlays, and skip or temporarily mute and cover detected player ads. | On |
| Ad reload limit per video | Choose 0–10 attempts per tab and video. Off (0) disables automatic reloads while keeping the other ad filters. | 3 |

**Want to keep your home feed?** Leave Focus Mode and Block ads on, then turn Hide recommendations off. Regular video cards stay visible.

Changes apply across open YouTube tabs where OneVideo is loaded. The popup and search screen support English and right-to-left Persian. The initial language follows Chrome’s interface language, with English as the fallback.

## Screenshots

![English search screen and OneVideo popup with the default filters enabled](store/images/overview-en.png)

<details>
<summary>Persian interface · نمای فارسی</summary>

![صفحهٔ جست‌وجو و تنظیمات راست‌به‌چپ فارسی](store/images/overview-fa.png)

</details>

[English search screen](store/images/search-en.png) · [Persian search screen](store/images/search-fa.png)

## Installation

Use desktop Google Chrome 120 or later. You can run OneVideo directly from the included files.

1. In **Releases**, download `OneVideo-1.0.1.zip` and extract it to a folder you plan to keep. If you downloaded the source or cloned the repository, use its `extension/` folder instead.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked**. Select the folder that directly contains `manifest.json`.
4. Refresh any YouTube tabs that were open before installation.
5. Open Chrome’s Extensions menu, pin **OneVideo**, and choose your filters.

To update a manually installed copy, replace the files in that folder, click **Reload** on the extension card and refresh YouTube.

## Privacy and permissions

OneVideo runs in your browser. It has no analytics, remote code, developer server, account requirement or API key. The developer receives no browsing history, video titles or search terms.

| Access | Why OneVideo needs it |
| --- | --- |
| `storage` | Saves seven switches, the reload limit and the interface language with `chrome.storage.sync`. A change listener updates open tabs. Chrome may sync those preferences across devices when browser sync is enabled. |
| `https://www.youtube.com/*` | The content script runs on the desktop YouTube site to identify the current view, filter page elements, display search and operate the native autoplay controls. This is the only matched site. |
| `declarativeNetRequest` | Chrome applies a bundled list of ad endpoint rules to requests initiated by www.youtube.com. The extension does not read traffic or response bodies. |
| Bundled web resources | Pages on the same YouTube origin can load the local Estedad font, landscape, brand mark and search icon used by the home screen. |

The search form goes directly to YouTube. The extension requests no separate host permissions or browser history access. A temporary per-tab session entry keeps the current video ID, attempt count and resume position across reloads. See the [privacy policy in English and Persian](PRIVACY.md).

### Scope and limitations

- On ordinary watch pages, OneVideo tries the native Skip button first. If an ad persists, it can reload the page and attempt to resume near the last playback position. The counter survives a refresh and resets when you switch videos. After the limit, detected ads remain covered and muted until playback resumes.
- Reloads can interrupt playback and reset page state. Select Off for uninterrupted viewing. Reloads are suppressed during detected live streams, fullscreen, picture-in-picture and active text editing.
- Detection is best effort. Unmarked ads and sponsor segments edited into a video can still play. YouTube may restrict playback with an ad blocker enabled. Disable Block ads if playback is affected.
- YouTube may remember the native autoplay setting. After pausing the filter, you can turn autoplay back on in the player.
- YouTube layout changes or new sponsor labels can leave some items visible. If the home renderer is unavailable, OneVideo leaves the original page accessible.
- Mobile YouTube, YouTube Music and embedded players on other sites are outside the extension’s scope.

## Development

Use Node.js 24, npm and a recent desktop Chrome that supports loading unpacked extensions over the Chrome DevTools Protocol. Run these commands from the repository root.

```sh
npm ci
npm test
npm run build
```

The extension itself uses plain HTML, CSS and JavaScript. All npm dependencies are development tools. To try a change, edit the files in `extension/`, reload the extension in Chrome, then refresh YouTube.

| Command | Purpose |
| --- | --- |
| `npm test` | Load the working tree in a temporary Chrome profile. Test search, both languages, sync, navigation, filters, playlists and playback with local fixtures and silent video fixtures. Set FULL_RELOAD_TEST=1 to exercise all ten automatic reloads. |
| `npm run build` | Validate the manifest, versions, site access, permissions, locales and icons. Run the same Chrome tests against the extracted package and write the verified ZIP to `dist/`. |
| `npm run live` | Optionally visit YouTube, search for mountain landscapes and open a result. This makes real network requests and saves diagnostic screenshots under `.test/`. YouTube may require sign-in. |
| `npm run art` | Redraw the mountain landscape. The icons are included in the repository. To replace them, pass a 1254 × 1254 PNG with a 3 × 3 grid using `npm run art -- path/to/grid.png`. |
| `npm run store` | Capture the English and Persian interfaces and generate store images. |

### Project structure

```text
extension/                 Load this directory in Chrome
  manifest.json            MV3 entry points, site scope and permissions
  settings.js              Shared defaults, validation and sync listener
  ads.js                   Ad detection, skipping, muting and playback recovery
  worker.js                Per-tab retry accounting and ruleset activation
  rules.json               YouTube-scoped network filters
  popup.{html,css,js}      Bilingual controls
  content.{css,js}         Visibility rules, search, navigation and autoplay
  _locales/                English and Persian manifest descriptions
  fonts/                   Estedad and its license
  icons/                   Toolbar sizes and interface icons
  horizon.webp             Shared landscape
scripts/                   Packaging, artwork and store image tools
tests/                     Chrome harness, fixtures and optional live checks
store/                     Listing copy, screenshots and promotional images
PRIVACY.md                 Privacy policy in both languages
LICENSE                    MIT license for OneVideo
```

### Releases

Keep the versions in `extension/manifest.json`, `package.json` and `package-lock.json` aligned. Run `npm run build`, review the printed SHA-256 digest and attach the versioned ZIP to the corresponding GitHub Release. Generated archives are ignored by Git. The same ZIP can be submitted to the Chrome Web Store. See [store submission notes](store/README.md).

## Roadmap

- [ ] Expand regression tests for new YouTube layouts and localized sponsor labels.
- [ ] Add keyboard navigation and screen reader checks to the popup tests.
- [ ] Make it easier for contributors to add interface translations.

For layout reports, include the page type, browser version, interface language and the switches involved. Crop account details and browsing activity from any screenshots.

## License

Copyright © 2026 **isenor**. OneVideo is released under the [MIT License](LICENSE).

[Estedad](https://github.com/aminabedi68/Estedad) is distributed under the [SIL Open Font License 1.1](extension/fonts/OFL.txt).

OneVideo is an independent project by **isenor**. It is unaffiliated with YouTube and Google.
