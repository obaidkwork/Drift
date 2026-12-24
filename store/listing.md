# Store listing — Drift (English)

**Name:** Drift — Video & Shorts PiP

**Short description:** Float videos in picture-in-picture, navigate short-video feeds and advance clips automatically.

**Category:** Productivity / Utilities (select the closest store category).

**Long description**

Keep watching. Keep moving.

Drift lets you float a video you're already watching in an always-on-top,
resizable picture-in-picture window, so you can browse or work while it plays.

For supported YouTube Shorts, Instagram Reels, TikTok, Facebook Reels and
other compatible HTML video feeds, you can switch to short-video mode.
Use Previous / Next, or enable automatic advance when a clip ends or
after 15, 30 or 60 seconds of playback.

A small minimized controller appears automatically on pages with a loaded,
visible video. Click PiP to open the browser's floating window. Expand
the controller to change modes and control auto advance.

Drift uses the browser's native PiP and Media Session APIs. Some site or
browser restrictions can require reopening PiP after a clip changes;
button visibility belongs to the browser. Not all players or feeds are
supported. Drift never downloads videos or bypasses media restrictions.

No account, ads, tracking, recording, or external data requests by Drift.

**Single purpose:** Let users watch existing webpages' video in native PiP
and optionally navigate compatible short-form feeds.

**Permissions justification**
- Site access: detect actual visible HTML video elements on visited video
  pages so the minimized controller appears automatically. Page host/path
  determines short-video mode; local video state and DOM controls implement
  playback/advance. No transmission or persistent collection.
- activeTab: explicitly activate the controller on the current tab when
  automatic site access is restricted by the user.
- scripting: inject bundled, local controller scripts into the active tab
  following the toolbar invocation.
- Remote code: none.

**Privacy policy URL:** https://github.com/obaidkwork/Drift/blob/main/PRIVACY.md
**Website:** https://github.com/obaidkwork/Drift
**Distribution:** Free, publicly available; no mature-specific content included.

**QA reviewer instructions:** Visit a supported short-video feed or any
compatible HTML video page. After a video loads, click PiP in the automatically
minimized Drift bar. In Shorts & reels mode expand the bar and enable auto
advance. Hover over PiP to inspect track controls where available. Close
PiP to stop. Ordinary Video mode does not auto-scroll.
