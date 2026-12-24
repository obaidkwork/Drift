<div align="center">
  <img src="branding/drift-logo.svg" width="128" alt="Drift logo">
  <h1>Drift</h1>
  <p><strong>Keep watching. Keep moving.</strong></p>
  <p>Picture-in-picture for videos, Shorts, Reels and more.</p>
  <p><a href="https://github.com/obaidkwork/Drift/releases/latest"><strong>Download the latest release</strong></a> · <a href="PRIVACY.md">Privacy policy</a></p>
</div>

## Meet Drift

Drift is a lightweight browser extension that keeps the video you're already
watching in an always-on-top window while you browse, work, or multitask.
Unlike regular video PiP, Drift also offers a short-video feed mode: move to
the previous or next clip, or let the feed advance automatically.

Designed for Chrome and Microsoft Edge, Drift works locally with native
browser video and picture-in-picture features. There's no account, tracking,
recording, or media download service.

## Features

| Feature | What it does |
| --- | --- |
| Floating video | Opens the browser's resizable picture-in-picture player. |
| Short-form mode | Navigates supported YouTube Shorts, Instagram Reels, TikTok, and Facebook Reels feeds. |
| Previous / Next | Uses native media-session actions in the floating player where Chromium supports them. |
| Auto advance | Moves to the next clip at the end or after 15, 30, or 60 seconds of playback. |
| Automatic startup | A small minimized bar appears on pages with a visible, loaded video. |
| Private by design | No data collection, accounts, analytics, external code, or requests to a Drift server. |

## Installation

### Packaged extension

[GitHub Releases](https://github.com/obaidkwork/Drift/releases/latest) provides
the developer-signed Chromium **.crx** package. Direct installation of
non-store CRX files is restricted by Chrome on Windows and macOS and by
some Edge configurations. Do not disable browser security to install it.
The Chrome Web Store and Microsoft Edge Add-ons listings are not live yet.

### Load unpacked (Chrome / Edge on Windows, macOS or Linux)

1. Download the tagged **Source code** archive on the release page and extract it,
   or clone this repository.
2. Open `chrome://extensions` or `edge://extensions`.
3. Enable Developer mode, choose **Load unpacked**, and select the
   **extension** folder containing `manifest.json`.
4. Allow site access for automatic video detection, or restrict access to
   the sites where you want Drift to operate.

To upgrade an existing unpacked Drift or FloatFlow installation, replace
the old extension folder's contents with the new `extension` folder's
contents, reload the extension, and refresh the video page.

## How to use

- Visit a page with a visible video. The minimized Drift bar appears
  automatically at the bottom right.
- Click **PiP ↗** to float the video. The native browser API needs a
  user gesture; Drift doesn't open floating windows unsolicited.
- On supported short-form feeds, the extension selects Shorts & reels mode.
  Expand the bar with **+** to switch modes, change the interval, or use
  the on-page Previous / Next controls.
- Hover over the native PiP window for browser-provided controls. Closing
  PiP or the panel stops automatic navigation.

## Browser compatibility

Drift targets Manifest V3 Chromium browsers. The floating window, supported
controls and site navigation depend on the browser and site. Some sites may
require a fresh click when a video is replaced; cross-origin iframe and
non-HTML-video players are not supported. Firefox and Safari are not
supported at this time. DRM and site PiP restrictions are respected.

## Permissions and privacy

Automatic detection requires access to HTTP and HTTPS pages. Drift checks
visible video elements and media events locally to operate its controls.
It never sends browsing activity or video information to a Drift server.
The `activeTab` and `scripting` permissions support explicit toolbar use
when automatic access is restricted. Read the [Privacy Policy](PRIVACY.md).

## Development

- `extension/` — complete extension source.
- `branding/` — original logo artwork.
- `tests/` — automated navigation and mocked PiP behavior tests.
- `qa/` — a standalone silent synthetic feed for manual testing.

Run `node --test tests/*.test.cjs` with Node.js.
The 21 automated tests verify logic and mocked browser interactions; live
site behavior can differ. For manual QA, run `python -m http.server 8765`
from the `qa` folder and open `http://localhost:8765`.

For a developer-signed package, install Python's `cryptography` package,
then run `python scripts/package.py --key /path/to/private-rsa-key.pem`.
Keep that key private and outside this repository. The build produces a CRX
and a separate ZIP for official store submission. Verify the CRX using
`python scripts/verify-crx.py dist/Drift-v0.2.2.crx`.

## Project

Developed by [Obaid K.](https://github.com/obaidkwork).
Public project source and release history are available here on GitHub.
