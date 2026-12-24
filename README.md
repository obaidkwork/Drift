# Drift — Video & Shorts PiP

<img src="branding/drift-logo.svg" width="96" alt="Drift logo">
**0.2.1** | Chrome and Microsoft Edge (Manifest V3)

Drift uses the browser's native picture-in-picture (PiP) API to float a
video you are already watching. Short-video mode can advance the underlying
page on a clip's end, loop, or selected playback interval. Previously named FloatFlow during development. Drift includes
native Previous/Next track actions and automatically appears minimized on
pages with a visible video. There is no media download, copying, recording,
tracking, or data transfer.

## Upgrade from 0.1 or 0.2.0
1. Exit any active FloatFlow / Drift floating player.
2. Extract this ZIP and copy the contents of the new **Drift** folder
   over the existing unpacked extension folder (formerly FloatFlow).
3. Open your browser's Extensions page and press Reload on Drift.
   Accept the new site access permission if you want automatic startup.
4. Refresh the video page. Do not load FloatFlow and Drift simultaneously.

## Fresh install
1. Extract the ZIP to a folder you intend to keep.
2. Open `chrome://extensions` in Chrome or `edge://extensions` in Edge.
3. Enable Developer mode, choose **Load unpacked**, then select the
   **Drift** folder containing `manifest.json`.
4. Your browser may warn that Drift can access webpages. The auto-start
   feature requires site access. The extension only detects and controls
   video elements; it does not send anything anywhere.
5. Pin Drift to the toolbar if you prefer, but it is no longer required.

This is not a store-published extension. You can remove it or restrict its
site access at any time from the Extensions page. Do not disable browser
protections.

## Use
- Open a webpage with a visible, loaded video. A minimized Drift bar
  appears automatically at the lower right. Click **PiP ↗** to open native
  picture-in-picture. A click is required for the ordinary native PiP request.
- On YouTube Shorts, Instagram Reels, TikTok and Facebook Reels, it selects
  short-video mode automatically. On other pages, normal video mode is the
  default. Expand the bar with + to switch modes or configure auto advance.
- Auto advance in short-video mode runs only when Drift's floating
  player is active. Select End of video or 15 / 30 / 60 seconds of played
  video time. Disable it any time.
- Native Previous/Next track actions are registered for short-video PiP.
  Hover over the native player to reveal buttons when supported by the
  browser (the actual control visibility belongs to Chromium). The on-page
  Previous/Next buttons are still available from the expanded panel.
- Use the native PiP window's ordinary playback controls, resize, or move it.
  Close PiP or the panel to stop automatic scrolling. Closing the panel
  dismisses it for that document; use the toolbar to reopen or refresh.
- Ordinary Video PiP does not auto-scroll or override track actions.

## Browser/site limitations
- PiP must be permitted by the document and video. Drift never attempts
  to override site restrictions or bypass protected media.
- The browser controls the native window, its shape and track-button
  visibility; some sites overwrite their Media Session handlers. If the
  old video element is removed or a fresh browser gesture is needed,
  Drift pauses auto advance and asks you to reopen PiP.
- On-page navigation uses limited selectors and scrollable video containers.
  The site-specific implementations are best-effort; layouts can change.
- Cross-origin iframe players, non-video players, indefinite live streams,
  unusual Chromium variants, and Firefox/Safari need further testing.
- No automatic opening of the actual native PiP window on page load:
  ordinary PiP requires user activation. Background-tab throttling may
  delay an advance.
- The Previous/Next Media Session actions are set only in active feed
  playback, and cleared on close. A site's own track-button handlers may
  need page reload to resume if the site does not re-register them.

## Permissions
Automatic mode uses declarative content scripts on HTTP/HTTPS pages, which
requires site access. The detector listens for video metadata/play events
and checks visible video elements; it does not continuously scan pages with
no video. `activeTab` and `scripting` support explicit toolbar activation
as well. You may limit site access to selected video sites in your browser.
No accounts, data collection, requests to external servers, browsing
history or external dependencies.

## QA
21 automated Node tests pass. The 0.2.1 branding patch retains the same playback behavior. They cover mocked native PiP actions,
minimized automatic detection, no-video pages, normal and short modes,
scroll, interval and loop handling, and closing or denied PiP. Actual
native Chrome/Edge track-button rendering and current live-site behavior
still need validation.

For manual QA, use the included silent synthetic video feed in **QA**:
run `python -m http.server 8765` from that folder if Python is installed,
then open `http://localhost:8765` in your browser. The automatic panel
should appear minimized. Expand, switch to Shorts & reels, enter PiP
and hover over the native window to check Previous/Next. Verify auto
advance across the three clips. Stop the server with Ctrl+C.

Developer source is in Drift. With Node installed, run from the
archive root: `node --test QA/tests/*.test.cjs`. No build step.
