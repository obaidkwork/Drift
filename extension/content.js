/* Drift: native picture-in-picture and opt-in feed navigation.
 * Runs in the current tab's isolated extension world. No requests or recording. */
(() => {
  'use strict';
  if (globalThis.__drift) return;
  const C = globalThis.DriftCore;
  if (!C) return;
  const state = {
    mode:'video', auto:false, interval:0, current:null, source:'', lastTime:0,
    played:0, seeking:false, transition:false, generation:0, monitor:null,
    host:null, ui:null, targetEvents:null, owned:false, pipOwner:null, running:false, minimized:false,
    message:'', busy:false, transfer:false, automaticPanel:false, autoBooted:false, dismissed:false, idleSince:0, nativeActions:new Set(), lastActionSync:0
  };
  const wait = ms => new Promise(resolve => setTimeout(resolve,ms));
  const adapter = {
    shorts:{
      label:'YouTube Shorts',
      next:['ytd-shorts #navigation-button-down button','ytd-shorts #navigation-button-down','button[aria-label="Next video"]'],
      previous:['ytd-shorts #navigation-button-up button','ytd-shorts #navigation-button-up','button[aria-label="Previous video"]']
    },
    instagram:{
      label:'Instagram Reels',
      next:['button[aria-label="Next reel"]','button[aria-label="Next video"]','[role="button"][aria-label="Next reel"]'],
      previous:['button[aria-label="Previous reel"]','button[aria-label="Previous video"]','[role="button"][aria-label="Previous reel"]']
    },
    tiktok:{
      label:'TikTok',
      next:['button[data-e2e="arrow-down"]','button[aria-label="Next video"]','[data-e2e="browse-next"]'],
      previous:['button[data-e2e="arrow-up"]','button[aria-label="Previous video"]','[data-e2e="browse-previous"]']
    },
    facebook:{
      label:'Facebook Reels',
      next:['[role="button"][aria-label="Next reel"]','button[aria-label="Next video"]'],
      previous:['[role="button"][aria-label="Previous reel"]','button[aria-label="Previous video"]']
    },
    generic:{label:'Page videos',next:[],previous:[]}
  };
  const getSite = () => adapter[C.siteFor(location.href)] || adapter.generic;
  const pipElement = () => document.pictureInPictureElement || null;
  const mediaSession = () => globalThis.navigator?.mediaSession;
  // Chromium displays these two Media Session actions as Previous/Next in
  // its native PiP window. Claim them only for the active short-feed session.
  const nativeActionHandlers={
    previoustrack:()=>{if(state.running&&state.mode==='feed'&&state.owned&&pipElement()===state.pipOwner)void advance(-1,false);},
    nexttrack:()=>{if(state.running&&state.mode==='feed'&&state.owned&&pipElement()===state.pipOwner)void advance(1,false);}
  };
  function syncNativeActions(force=false, preparing=false){
    if(state.mode!=='feed'||(!preparing&&!state.owned))return;
    const session=mediaSession();
    if(!session?.setActionHandler)return;
    if(!force&&performance.now()-state.lastActionSync<2200)return;
    for(const [action,handler] of Object.entries(nativeActionHandlers)){
      try{session.setActionHandler(action,handler);state.nativeActions.add(action);}catch{}
    }
    state.lastActionSync=performance.now();
  }
  function releaseNativeActions(){
    const session=mediaSession();
    for(const action of state.nativeActions)try{session?.setActionHandler(action,null);}catch{}
    state.nativeActions.clear();state.lastActionSync=0;
  }
  const detectedMode=()=>C.siteFor(location.href)==='generic'?'video':'feed';
  const visible = element => {
    if (!element?.isConnected) return false;
    const s = getComputedStyle(element);
    if(s.visibility==='hidden'||s.display==='none'||Number(s.opacity)===0) return false;
    const r=element.getBoundingClientRect();
    return r.width>0&&r.height>0&&r.right>0&&r.bottom>0&&r.left<innerWidth&&r.top<innerHeight;
  };
  function allVideos() {
    // Most video feeds expose their active player as a light-DOM <video>.
    // Never inspect a cross-origin iframe or capture the page/media.
    return [...document.querySelectorAll('video')].filter(v=>v.isConnected);
  }
  function findVideo(mode=state.mode) {
    const shorts = C.siteFor(location.href)==='shorts' && mode==='feed';
    const candidates = allVideos().filter(visible).map(video => ({
      video,rect:video.getBoundingClientRect(),playing:!video.paused && !video.ended,
      preferred:shorts && Boolean(video.closest('ytd-reel-video-renderer[is-active], ytd-reel-video-renderer[is-active="true"]'))
    }));
    return C.chooseRanked(candidates, innerWidth, innerHeight);
  }
  function text(message) { state.message=message; render(); }
  function onLeave(event) {
    if (!state.running || state.transfer || state.transition) return;
    if (state.owned && event.currentTarget===state.current && !pipElement()) {
      state.owned=false; state.pipOwner=null; state.auto=false; releaseNativeActions(); text('PiP closed. Auto advance paused.');
    }
  }
  function onEnter() { if (state.running) {syncNativeActions(true);render();} }
  function onSeekStart(){ state.seeking=true; }
  function onSeekEnd(){ state.seeking=false; }
  function onTime(){
    const v=state.current;
    if(!v||!state.running||state.transition) return;
    const newKey=C.videoKey(v);
    if(newKey!==state.source) {
      state.source=newKey;state.played=0;state.lastTime=v.currentTime||0;
    }
    const now=v.currentTime||0;
    const prev=state.lastTime;
    if(!v.seeking && !state.seeking) {
      if(!v.paused && now>=prev && now-prev<=5) state.played+=now-prev;
      const looped=C.didLoop(prev,now,v.duration) || C.nearEnd(prev,now,v.duration);
      state.lastTime=now;
      if(C.advanceDecision({enabled:state.auto&&state.mode==='feed',pip:state.owned&&!!pipElement(),
        advancing:state.transition,paused:v.paused,ended:v.ended,looped,intervalDue:state.interval>0&&state.played>=state.interval})) {
        void advance(1,true);
      }
    } else if (!v.loop) state.lastTime=now;
    render();
  }
  function onEnded(){
    if(C.advanceDecision({enabled:state.auto&&state.mode==='feed',pip:state.owned&&!!pipElement(),
      advancing:state.transition,paused:false,ended:true,looped:false,intervalDue:false})) void advance(1,true);
  }
  function setTarget(video){
    if(video===state.current) return;
    state.targetEvents?.abort();
    state.current=video;
    state.source=C.videoKey(video);
    state.lastTime=video?.currentTime||0; state.played=0;state.seeking=false;
    if(video){
      state.targetEvents = new AbortController();
      const options={signal:state.targetEvents.signal};
      video.addEventListener('timeupdate',onTime,options);
      video.addEventListener('ended',onEnded,options);
      video.addEventListener('seeking',onSeekStart,options);
      video.addEventListener('seeked',onSeekEnd,options);
      video.addEventListener('enterpictureinpicture',onEnter,options);
      video.addEventListener('leavepictureinpicture',onLeave,options);
      video.addEventListener('loadedmetadata',render,options);
      video.addEventListener('play',render,options);
      video.addEventListener('pause',render,options);
    }
    render();
  }
  async function requestPiP(video){
    if(!video) throw new Error('No visible video found. Start a video on this page.');
    if(!document.pictureInPictureEnabled||typeof video.requestPictureInPicture!=='function')
      throw new Error('Picture-in-picture is not available on this page or browser.');
    if(video.disablePictureInPicture) throw new Error('This video has disabled picture-in-picture.');
    if(video.readyState<1||!video.videoWidth) throw new Error('Start the video first, then press Open PiP again.');
    if(pipElement()!==video) await video.requestPictureInPicture();
  }
  function pipError(err) {
    if(err?.name==='NotAllowedError') return 'Your browser needs a click. Press Open PiP here.';
    if(err?.name==='SecurityError') return 'This page does not allow picture-in-picture.';
    if(err?.name==='InvalidStateError') return 'This video is not ready or does not support PiP.';
    return err?.message||'Could not open picture-in-picture.';
  }
  async function startPiP(){
    if(state.busy||!state.running) return;
    // Direct user click, no await before the request. Native browser activation applies.
    const video=findVideo() || (state.current?.isConnected?state.current:null);
    const token=state.generation;
    setTarget(video); state.busy=true; render();
    try {
      syncNativeActions(true,true);
      await requestPiP(video);
      if(!state.running||token!==state.generation){if(!state.running&&pipElement()===video)try{await document.exitPictureInPicture();}catch{};return;}
      state.owned=true;state.pipOwner=video;syncNativeActions(true);
      text(state.mode==='feed'?'Floating player ready. Auto advance can be changed below.':'Floating player ready.');
    } catch(err){
      state.owned=false;releaseNativeActions();state.minimized=false;text(pipError(err));
    } finally{state.busy=false;render();}
  }
  async function closePiP(){
    state.auto=false; state.owned=false;releaseNativeActions();state.generation++;state.transition=false;state.transfer=false;
    const owner=state.pipOwner;state.pipOwner=null;
    if(owner&&pipElement()===owner) {
      try{await document.exitPictureInPicture();}catch{}
    }
    text('PiP closed. Auto advance off.');
  }
  function navigationButton(direction) {
    const selectors=direction===1?getSite().next:getSite().previous;
    for(const selector of selectors){
      for(const el of document.querySelectorAll(selector)){
        if(visible(el)&&!el.disabled&&el.getAttribute('aria-disabled')!=='true') return el;
      }
    }
    return null;
  }
  function scrollContainer(v){
    for(let e=v?.parentElement;e&&e!==document.body;e=e.parentElement){
      const s=getComputedStyle(e);
      if(/auto|scroll|overlay/.test(s.overflowY) && e.scrollHeight>e.clientHeight+5) return e;
    }
    return document.scrollingElement || document.documentElement;
  }
  function scrollFeed(direction,old){
    const r=old?.getBoundingClientRect();
    if(r) {
      const middle=(r.top+r.bottom)/2;
      const nearby=allVideos().filter(v=>v!==old).map(v=>({v,r:v.getBoundingClientRect()}))
        .filter(({r:x})=>x.width>30&&x.height>30&&Math.min(x.right,innerWidth)>Math.max(x.left,0))
        .map(({v,r:x})=>({v,d:((x.top+x.bottom)/2-middle)*direction}))
        .filter(x=>x.d>Math.max(20,r.height*0.25)).sort((a,b)=>a.d-b.d);
      if(nearby.length) {
        nearby[0].v.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
        return true;
      }
    }
    const scroller=scrollContainer(old);
    const amount=Math.max(120,Math.round(scroller.clientHeight||innerHeight))*direction;
    const before=scroller.scrollTop;
    scroller.scrollBy({top:amount,behavior:'instant'});
    return Math.abs(scroller.scrollTop-before)>1;
  }
  async function detectNext(old,oldKey,oldUrl,token,ms) {
    const deadline=performance.now()+ms;
    while(state.running&&token===state.generation&&performance.now()<deadline){
      await wait(120);
      const v=findVideo();
      if(v&&v.readyState>=1&&v.videoWidth>0){
        const key=C.videoKey(v);
        if(v!==old || (key && key!==oldKey) || (location.href!==oldUrl&&v.currentTime<3)) return v;
      }
    }
    return null;
  }
  async function advance(direction,automatic=false){
    if(state.mode!=='feed'||state.transition||!state.running) return;
    const old=state.current||findVideo();
    if(!old){text('No video found. Open a short-video feed first.');return;}
    const oldKey=C.videoKey(old),oldUrl=location.href;
    const wasPiP=!!pipElement()&&state.owned;
    state.transition=true;
    const token=++state.generation;
    text(direction===1?'Moving to next video…':'Moving to previous video…');
    try {
      let next=null;
      const button=navigationButton(direction);
      if(button){
        button.click(); next=await detectNext(old,oldKey,oldUrl,token,2200);
      }
      if(!next&&state.running&&state.generation===token){
        if(scrollFeed(direction,old)) next=await detectNext(old,oldKey,oldUrl,token,4800);
      }
      if(!state.running||state.generation!==token) return;
      if(!next){
        state.auto=false; text('No next video found. Auto advance paused.');return;
      }
      const previousPiP=pipElement();
      state.transfer=true;
      setTarget(next);
      if(wasPiP && previousPiP!==next){
        try {await requestPiP(next);
          if(!state.running||token!==state.generation){if(!state.running&&pipElement()===next)try{await document.exitPictureInPicture();}catch{};return;}
          state.pipOwner=next;
        } catch(err){
          state.auto=false;state.owned=false;releaseNativeActions();state.minimized=false;
          text('Video changed. Click Open PiP to resume the floating player.');
          return;
        }
      }
      // Respect normal autoplay policy; do not force unmuting or bypass blockers.
      if(wasPiP){state.owned=pipElement()===next;if(state.owned){state.pipOwner=next;syncNativeActions(true);}}
      if(next.paused && !next.ended) {
        try{await next.play();}catch{}
      }
      if(wasPiP&&!state.owned) {state.auto=false;releaseNativeActions();state.minimized=false;text('Video changed. Open PiP to continue.');}
      else text(automatic?'Advanced automatically.':'Video changed.');
    } catch(err){state.auto=false;text('Could not move to another video. Auto advance paused.');}
    finally{if(state.generation===token){state.transition=false;state.transfer=false;render();}}
  }
  function refresh(){
    if(!state.running||state.transition||state.busy) return;
    if(state.automaticPanel&&!state.owned&&detectedMode()!==state.mode){
      state.mode=detectedMode();state.auto=state.mode==='feed';state.interval=0;state.played=0;state.message='';
    }
    const target=findVideo();
    if(state.automaticPanel&&!state.owned&&!target){
      if(!state.idleSince)state.idleSince=performance.now();
      if(performance.now()-state.idleSince>1600){void stop(false);return;}
    }else state.idleSince=0;
    if(!state.current?.isConnected){
      if(state.owned&&!pipElement()){state.owned=false;state.auto=false;releaseNativeActions();state.minimized=false;text('Video changed. Open PiP to continue.');}
      setTarget(target);
    } else if(!state.owned&&target&&target!==state.current) setTarget(target);
    if(state.owned&&!pipElement()){
      state.owned=false;state.auto=false;releaseNativeActions();text('PiP closed. Auto advance paused.');
    }
    if(state.owned)syncNativeActions();
    // A manual scroll may change the current video while the floating player remains.
    if(state.mode==='feed'&&state.owned&&target&&target!==state.current&&target.readyState>=1&&target.videoWidth>0){
      void followManual(target);
    }
    render();
  }
  async function followManual(target){
    if(state.transition||!state.owned||!pipElement()) return;
    state.transition=true;state.transfer=true;
    const token=++state.generation;
    try{
      await requestPiP(target);
      if(!state.running||token!==state.generation)return;
      setTarget(target);state.owned=true;state.pipOwner=target;syncNativeActions(true);text('Floating player followed the feed.');
    }catch{
      if(!state.running||token!==state.generation)return;
      state.auto=false;state.owned=false;releaseNativeActions();state.minimized=false;setTarget(target);text('Click Open PiP to follow the new video.');
    }finally{if(token===state.generation){state.transition=false;state.transfer=false;render();}}
  }
  function render(){
    const ui=state.ui;if(!ui)return;
    const active=Boolean(state.owned&&pipElement());
    ui.heading.textContent=state.mode==='feed'?'Shorts & reels':'Video PiP';
    ui.site.textContent=getSite().label;
    ui.pip.textContent=state.busy?'Opening…':active?'Close PiP':'Open PiP';
    ui.pip.disabled=state.busy||state.transition||(!active&&!state.current);
    ui.quick.textContent=state.busy?'…':active?'Close PiP':'PiP ↗';
    ui.quick.disabled=ui.pip.disabled;ui.quick.hidden=!state.minimized;
    ui.quick.setAttribute('aria-label',active?'Close Picture-in-Picture':'Open Picture-in-Picture');
    ui.mode.value=state.mode;ui.mode.disabled=state.transition||state.busy;
    ui.autoWrap.hidden=state.mode!=='feed';
    ui.navigation.hidden=state.mode!=='feed';
    ui.auto.checked=state.auto;
    ui.auto.disabled=state.transition;
    ui.interval.value=String(state.interval);
    ui.interval.disabled=state.transition;
    ui.previous.disabled=ui.next.disabled=state.transition||!state.current;
    ui.status.textContent=state.message||(!state.current?'No visible video found yet.':active?'Floating playback active.':'Click Open PiP to start floating playback.');
    ui.badge.textContent=active?'LIVE':state.auto?'READY':'IDLE';ui.badge.hidden=state.minimized;
    ui.badge.classList.toggle('live',active);
    ui.body.hidden=state.minimized;
    state.host.style.setProperty('width',state.minimized?'min(254px, calc(100vw - 40px))':'min(310px, calc(100vw - 40px))','important');
    ui.min.textContent=state.minimized?'+':'−';
    ui.min.setAttribute('aria-label',state.minimized?'Expand controls':'Minimize controls');
  }
  function build(){
    if(state.host?.isConnected)return;
    state.host=document.createElement('div');
    state.host.id='drift-extension-controls';
    // Important style properties isolate the panel from the current site's CSS.
    state.host.style.cssText='all:initial!important;position:fixed!important;bottom:20px!important;right:20px!important;z-index:2147483647!important;display:block!important;width:min(310px, calc(100vw - 40px))!important;pointer-events:auto!important;color-scheme:dark!important;';
    const root=state.host.attachShadow({mode:'open'});
    root.innerHTML=`<style>
    :host{all:initial;color-scheme:dark}*{box-sizing:border-box} [hidden]{display:none!important}
    .panel{font:13px/1.4 system-ui,-apple-system,Segoe UI,sans-serif;color:#f4f3fa;background:#191a20;border:1px solid #454452;border-radius:12px;box-shadow:0 10px 32px #0008;overflow:hidden;text-align:left}
    header{display:flex;align-items:center;gap:6px;padding:9px 9px;border-bottom:1px solid #363640} .mark{width:24px;height:24px;flex:0 0 24px;display:grid;place-items:center}.mark svg{display:block;width:24px;height:24px}.title{flex:1;font-weight:700;letter-spacing:-.3px}.badge{font-size:9px;letter-spacing:.8px;background:#30313a;color:#c7c7d4;padding:3px 6px;border-radius:4px}.badge.live{background:#30453a;color:#a4f3be}
    button{font:inherit;cursor:pointer;background:#292b34;color:#f4f3fa;border:1px solid #484853;border-radius:7px;padding:8px 10px;text-align:center;min-height:34px}button:hover{background:#353745}button:focus-visible,select:focus-visible,input:focus-visible{outline:2px solid #b9a7ff;outline-offset:2px}button:disabled{opacity:.5;cursor:not-allowed}.tiny{padding:2px 6px;min-height:24px;border:none;background:transparent;font-size:17px}.quick{flex:none;min-height:28px;padding:3px 8px;font-size:11px;font-weight:700;color:#191228;background:#b3a0ff;border-color:#b3a0ff;white-space:nowrap}.quick:hover{background:#cabbff}.mode-row{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;font-size:11px;color:#b9bbc6}.body{padding:12px}
    h2{font:650 17px/1.3 system-ui,sans-serif;margin:0 0 3px}.site{color:#aeb0bf;font-size:11px;margin-bottom:12px}
    .primary{background:#b3a0ff;color:#191228;font-weight:700;width:100%;border-color:#b3a0ff}.primary:hover{background:#cabbff}.nav{display:flex;gap:7px;margin-top:8px}.nav button{flex:1}
    .auto{border-top:1px solid #363640;margin-top:12px;padding-top:10px}.check{display:flex;align-items:center;gap:8px;font-size:12px;cursor:pointer}input{accent-color:#a991ff;width:16px;height:16px;margin:0}.select-row{display:flex;justify-content:space-between;align-items:center;margin-top:10px;color:#b9bbc6;font-size:11px}select{font:inherit;color:#eeeef3;border:1px solid #454653;background:#292b34;border-radius:5px;max-width:150px;padding:6px}.status{margin-top:10px;font-size:11px;color:#bfc1cc;min-height:15px;overflow-wrap:anywhere}.hint{font-size:10px;color:#8d8f9d;margin-top:6px}
    </style><div class="panel" role="region" aria-label="Drift picture-in-picture controls">
    <header><span class="mark" aria-hidden="true"><svg width="24" height="24" viewBox="66 66 388 388" fill="none" xmlns="http://www.w3.org/2000/svg">
<rect x="140.293" y="73" width="260" height="260" rx="50" transform="rotate(15 140.293 73)" fill="#202020"/>
<g filter="url(#filter0_d_2001_2)">
<path d="M399 258.699C432.333 277.944 432.333 326.056 399 345.301L268.5 420.646C235.167 439.891 193.5 415.834 193.5 377.344L193.5 226.656C193.5 188.166 235.167 164.11 268.5 183.355L399 258.699Z" fill="url(#paint0_linear_2001_2)" fill-opacity="0.5" shape-rendering="crispEdges"/>
</g>
<defs>
<filter id="filter0_d_2001_2" x="188.5" y="171.581" width="250.5" height="270.838" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
<feFlood flood-opacity="0" result="BackgroundImageFix"/>
<feColorMatrix in="SourceAlpha" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0" result="hardAlpha"/>
<feOffset dx="5" dy="5"/>
<feGaussianBlur stdDeviation="5"/>
<feComposite in2="hardAlpha" operator="out"/>
<feColorMatrix type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.2 0"/>
<feBlend mode="normal" in2="BackgroundImageFix" result="effect1_dropShadow_2001_2"/>
<feBlend mode="normal" in="BackgroundImageFix" in2="effect1_dropShadow_2001_2" result="BackgroundImageFix"/>
<feBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape"/>
</filter>
<linearGradient id="paint0_linear_2001_2" x1="287" y1="115" x2="287" y2="489" gradientUnits="userSpaceOnUse">
<stop stop-color="#0066FF"/>
<stop offset="1" stop-color="#002C6D"/>
</linearGradient>
</defs>
</svg></span><span class="title">Drift</span><span class="badge" id="badge">IDLE</span><button class="quick" id="quick" type="button" aria-label="Open Picture-in-Picture">PiP ↗</button><button class="tiny" id="min" type="button" aria-label="Minimize controls">−</button><button class="tiny" id="close" type="button" aria-label="Close Drift">×</button></header>
    <div class="body" id="body"><h2 id="heading">Video PiP</h2><div class="site" id="site"></div><label class="mode-row">Mode<select id="mode"><option value="video">Video</option><option value="feed">Shorts & reels</option></select></label><button class="primary" id="pip" type="button">Open PiP</button>
    <div class="nav" id="navigation"><button id="previous" type="button">↑ Previous</button><button id="next" type="button">Next ↓</button></div>
    <div class="auto" id="autoWrap"><label class="check"><input id="auto" type="checkbox"> Auto advance in PiP</label>
    <label class="select-row">Advance at<select id="interval"><option value="0">End of video</option><option value="15">15 seconds</option><option value="30">30 seconds</option><option value="60">60 seconds</option></select></label></div>
    <div class="status" id="status" role="status" aria-live="polite"></div><div class="hint">Uses your browser's native floating player.</div></div></div>`;
    state.ui={};
    for(const id of ['badge','quick','min','close','body','heading','site','mode','pip','navigation','previous','next','autoWrap','auto','interval','status'])state.ui[id]=root.getElementById(id);
    const ui=state.ui;
    const togglePiP=()=>{if(state.owned&&pipElement())void closePiP();else void startPiP();};
    ui.pip.addEventListener('click',togglePiP);
    ui.quick.addEventListener('click',togglePiP);
    ui.mode.addEventListener('change',()=>{
      state.automaticPanel=false;state.mode=ui.mode.value==='feed'?'feed':'video';state.auto=state.mode==='feed';state.interval=0;state.played=0;
      if(state.mode==='feed'&&state.owned)syncNativeActions(true);else releaseNativeActions();
      text(state.mode==='feed'?'Short-video mode selected.':'Regular video mode selected.');
    });
    ui.next.addEventListener('click',()=>void advance(1,false));
    ui.previous.addEventListener('click',()=>void advance(-1,false));
    ui.auto.addEventListener('change',()=>{state.auto=ui.auto.checked;state.played=0;text(state.auto?'Auto advance enabled for floating playback.':'Auto advance is off.');});
    ui.interval.addEventListener('change',()=>{state.interval=Number(ui.interval.value);state.played=0;render();});
    ui.close.addEventListener('click',()=>void stop());
    ui.min.addEventListener('click',()=>{state.minimized=!state.minimized;render();});
    document.documentElement.appendChild(state.host);
  }
  async function stop(dismiss=true){
    const owner=state.pipOwner;state.pipOwner=null;
    if(dismiss)state.dismissed=true;releaseNativeActions();
    state.running=false;state.generation++;state.transition=false;state.transfer=false;state.auto=false;state.owned=false;
    clearInterval(state.monitor);state.monitor=null;
    state.targetEvents?.abort();state.targetEvents=null;state.current=null;
    state.host?.remove();state.host=null;state.ui=null;
    if(owner&&pipElement()===owner)try{await document.exitPictureInPicture();}catch{}
  }
  function open(mode='video',automatic=false){
    state.running=true;state.mode=mode==='feed'?'feed':'video';state.minimized=true;state.automaticPanel=automatic;state.dismissed=false;state.idleSince=0;
    state.auto=state.mode==='feed';state.interval=0;state.played=0;
    state.message='';
    build();
    setTarget((state.owned && pipElement()) || findVideo() || (state.current?.isConnected?state.current:null));
    if(!state.monitor)state.monitor=setInterval(refresh,500);
    if(state.mode==='feed'&&state.owned)syncNativeActions(true);else releaseNativeActions();
    render();
  }
  function maybeAutoOpen(){
    if(state.running||state.dismissed)return;
    const mode=detectedMode(), v=findVideo(mode);
    if(!v)return;
    const r=v.getBoundingClientRect();
    // Avoid tiny offscreen players and show only when actual video is ready.
    if(r.width<120||r.height<80||r.width*r.height<16000||v.readyState<1||!v.videoWidth)return;
    open(mode,true);
  }
  function startAuto(){
    if(state.autoBooted)return;
    state.autoBooted=true;
    document.addEventListener('loadedmetadata',maybeAutoOpen,true);
    document.addEventListener('play',maybeAutoOpen,true);
    // No polling or DOM observers on pages without a visible video.
    maybeAutoOpen();
  }
  globalThis.__drift={open,stop,startAuto};
})();
