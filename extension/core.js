/* Pure helpers shared with the test suite. No network or page access until called. */
(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DriftCore = api;
})(globalThis, function() {
  'use strict';
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  function siteFor(href) {
    let u; try { u = new URL(href); } catch { return 'generic'; }
    const h = u.hostname.toLowerCase();
    const is = domain => h === domain || h.endsWith('.' + domain);
    if (is('youtube.com') && /^\/shorts(?:\/|$)/.test(u.pathname)) return 'shorts';
    if (is('instagram.com') && /^\/reels?(?:\/|$)/.test(u.pathname)) return 'instagram';
    if (is('tiktok.com')) return 'tiktok';
    if (is('facebook.com') && /^\/reels?(?:\/|$)/.test(u.pathname)) return 'facebook';
    return 'generic';
  }
  function rectScore(r, vw, vh, playing = false, preferred = false) {
    if (!r || r.width < 20 || r.height < 20 || vw <= 0 || vh <= 0) return -Infinity;
    const w = Math.max(0, Math.min(r.right, vw) - Math.max(r.left, 0));
    const h = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
    const area = w*h;
    if (!area) return -Infinity;
    const coverage = area / (vw*vh);
    const visible = area / (r.width*r.height);
    const center = (Math.min(r.right,vw)+Math.max(r.left,0))/2;
    const mid = (Math.min(r.bottom,vh)+Math.max(r.top,0))/2;
    const distance = Math.abs(center-vw/2)/vw + Math.abs(mid-vh/2)/vh;
    return coverage*12 + visible*2 - distance*4 + (playing?0.6:0) + (preferred?9:0);
  }
  function didLoop(prev, curr, duration) {
    if (![prev,curr,duration].every(Number.isFinite) || duration < 0.3) return false;
    const boundary = clamp(duration * 0.18, 0.08, 0.9);
    return prev >= duration-boundary && curr <= boundary && prev-curr >= duration*0.55;
  }
  function nearEnd(prev,curr,duration) {
    // Some feeds loop in script instead of firing ended. Advance only on genuine
    // forward playback within the last quarter-second, never on a large seek.
    if (![prev,curr,duration].every(Number.isFinite) || duration < 0.5) return false;
    return curr >= duration-0.24 && prev >= duration-1.25 && curr>prev && curr-prev<=1.25;
  }
  function videoKey(v) { return v ? (v.currentSrc || v.getAttribute?.('src') || '') : ''; }
  function chooseRanked(candidates, vw, vh) {
    let best=null, score=-Infinity;
    for (const c of candidates) {
      const s=rectScore(c.rect,vw,vh,c.playing,c.preferred);
      if(s>score) {best=c.video;score=s;}
    }
    return best;
  }
  function advanceDecision({enabled, pip, advancing, paused, ended, looped, intervalDue}) {
    return Boolean(enabled && pip && !advancing && (ended || (!paused && (looped || intervalDue))));
  }
  return {siteFor, rectScore, didLoop, nearEnd, videoKey, chooseRanked, advanceDecision};
});
