# Drift v0.2.2 — Packaged extension

- Developer-signed Chromium CRX3 file replaces the custom install ZIP as the release download.
- Introduced a clearer product README, installation guidance and privacy policy.
- Store-ready 128px extension icon with transparent padding.
- No changes to video playback, auto advance or native PiP navigation.

The CRX is developer-signed, not signed by the Chrome Web Store.
Chrome and Edge may restrict direct installation of a third-party CRX
on Windows. For local use, extract the automatically generated GitHub
source archive and choose its `extension` folder with Load unpacked.
Official store review and distribution are separate.

21 automated tests passed. The CRX3 developer signature and exact
extension payload were independently verified.
