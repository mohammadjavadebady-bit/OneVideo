# OneVideo submission materials

Use `../dist/OneVideo-1.1.0.zip` as the extension package. The remaining materials are for the store dashboard. This project does not publish anything automatically.

- Name — OneVideo
- Suggested category — Productivity / Workflow & Planning
- Locales — English (default), Persian
- Copy — [English](en.md) and [Persian](fa.md)
- Store icon — [128 px](../extension/icons/128.png)
- Screenshots — [English overview](images/overview-en.png), [English search](images/search-en.png), [Persian overview](images/overview-fa.png), [Persian search](images/search-fa.png). All are 1280 × 800. The overviews combine the real popup with the search surface. The search captures show the extension's home area alone.
- Promo graphics — [440 × 280](images/promo-440.png) and [1400 × 560](images/promo-1400.png)
- The standalone popup captures are for preview, not store screenshot slots.
- Publish [PRIVACY.md](../PRIVACY.md) on a public page controlled by the publisher, and provide its URL and your actual support contact in the dashboard.

## Single purpose

Help users watch an intentionally selected YouTube video with fewer distractions by filtering the desktop YouTube interface and disabling automatic playback of the next suggested video.

## Permissions and privacy answers

**storage** saves the language, switches and reload limit in Chrome sync storage. In-memory storage.session holds one current video ID, count and resume position per retrying tab. Browser sync is controlled by the user.

**declarativeNetRequest** applies local block rules for known advertising endpoints on requests initiated by www.youtube.com. The rules are disabled when Focus Mode or Block ads is off.

**Site access** is limited to https://www.youtube.com/*. The content script needs this access to display the home search form, hide selected page sections and sponsored placements, and operate the native autoplay control. It processes relevant page elements locally. Resources exposed to that origin are limited to the font, backdrop and two images used in the search interface.

**Remote code** is absent. All scripts, the font and artwork are packaged. The developer receives no user data. Searches go from the browser to YouTube. Recheck the final dashboard declarations and [image guidance](https://developer.chrome.com/docs/webstore/images) when submitting.

## Release checks

The extracted ZIP passed the automated Chrome fixture suite. Live headless testing reached the home page, search results and watch page. YouTube required verification or rejected media requests during playback testing. No logged-in user profile was used. Live sponsored inventory varies. Before wide distribution, check the current signed-in feed, a live chat, a regular video's end screen and a playlist in the intended release regions.
