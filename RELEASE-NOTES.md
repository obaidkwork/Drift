# Drift v0.2.0

First public release of Drift, previously developed as FloatFlow.

- Float a normal video in the browser's native, always-on-top picture-in-picture window.
- Automatic minimized toolbar for visible videos, with one-click PiP.
- Short-video mode for supported YouTube Shorts, Instagram Reels, TikTok, Facebook Reels and compatible scrollable video pages.
- Previous and Next actions in the native PiP window where Chromium supports them.
- Optional auto advance at clip end or 15, 30 or 60 seconds of playback.
- No downloads, recording, accounts or network requests by the extension.

## Installation
Extract `Drift-v0.2.0.zip`. Open `chrome://extensions` or `edge://extensions`,
enable Developer mode, select Load unpacked, and choose the **Drift**
folder. Site access is needed for automatic startup. Existing FloatFlow
users can copy the new Drift folder's contents over the old unpacked
folder, reload the extension, and refresh video pages.

## Verification
The 0.2.0 FloatFlow preview was tested successfully by Obaid. The rebranded
Drift code passes 21 automated mocked PiP and navigation tests. Native
button visibility and site compatibility depend on Chromium and the page;
cross-origin iframe players and non-Chromium browsers are not yet supported.
No store listing or signed package is provided.
