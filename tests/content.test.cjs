const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const local=path.resolve(__dirname,'../extension');
const ext=fs.existsSync(local)?local:path.resolve(__dirname,'../../Drift');
const core=fs.readFileSync(path.join(ext,'core.js'),'utf8');
const content=fs.readFileSync(path.join(ext,'content.js'),'utf8');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const rect=(top)=>({top,bottom:top+700,left:25,right:375,width:350,height:700});
class Element extends EventTarget {
  constructor(){super();this.isConnected=true;this.style={setProperty(){}};this.disabled=false;this.value='0';this.checked=false;this.hidden=false;this.textContent='';this.classList={toggle(){}};}
  setAttribute(){} getAttribute(){return null;} getBoundingClientRect(){return rect(20);}
  click(){if(!this.disabled)this.dispatchEvent(new Event('click'));}
  remove(){this.isConnected=false;}
  attachShadow(){const ids={};this.shadowRoot={getElementById:id=>ids[id]||=new Element(),set innerHTML(s){}};return this.shadowRoot;}
}
function harness({denySwitch=false,site='https://www.youtube.com/shorts/clip1',controls=true,initialVideo=true}={}){
  const doc=Object.assign(new EventTarget(),{
    pictureInPictureEnabled:true,pictureInPictureElement:null,
    body:new Element(), documentElement:new Element(), scrollingElement:null,
    createElement:()=>new Element(),
    async exitPictureInPicture(){const old=this.pictureInPictureElement;this.pictureInPictureElement=null;old?.dispatchEvent(new Event('leavepictureinpicture'));}
  });
  const location={href:site};
  let active=0, host=null, clicked=0;
  const handlers=new Map();
  const mediaSession={setActionHandler(action,handler){if(handler)handlers.set(action,handler);else handlers.delete(action);}};
  doc.documentElement.appendChild=(e)=>{host=e};
  const clips=[];
  function activate(i){
    active=Math.max(0,Math.min(clips.length-1,i));
    for(let j=0;j<clips.length;j++){clips[j].paused=j!==active;}
    if(site.includes('shorts'))location.href='https://www.youtube.com/shorts/clip'+(active+1);
    return true;
  }
  class Video extends Element{
    constructor(i){super();this.i=i;this.currentSrc='synthetic-'+i;this.currentTime=0;this.duration=10;this.videoWidth=400;this.readyState=4;this.paused=i!==0;this.ended=false;this.seeking=false;this.loop=true;this.disablePictureInPicture=false;}
    getBoundingClientRect(){return rect(20+(this.i-active)*800);}
    closest(){return this.i===active;}
    scrollIntoView(){activate(this.i);}
    async requestPictureInPicture(){
      if(denySwitch&&this.i!==0){const e=new Error('Gesture required');e.name='NotAllowedError';throw e;}
      const old=doc.pictureInPictureElement;doc.pictureInPictureElement=this;
      if(old&&old!==this)old.dispatchEvent(new Event('leavepictureinpicture'));
      this.dispatchEvent(new Event('enterpictureinpicture'));return {};
    }
    async play(){this.paused=false;this.dispatchEvent(new Event('play'));}
    tick(t){this.currentTime=t;this.dispatchEvent(new Event('timeupdate'));}
    end(){this.currentTime=10;this.ended=true;this.paused=true;this.dispatchEvent(new Event('ended'));}
  }
  if(initialVideo) clips.push(new Video(0),new Video(1),new Video(2));
  const forward=new Element(), backward=new Element();
  forward.click=()=>{clicked++;activate(active+1)};
  backward.click=()=>{clicked++;activate(active-1)};
  doc.querySelectorAll=(s)=>{
    if(s==='video')return clips;
    if(controls&&s.includes('navigation-button-down'))return [forward];
    if(controls&&s.includes('navigation-button-up'))return [backward];
    return [];
  };
  doc.scrollingElement={clientHeight:800,scrollTop:0,scrollBy({top}){this.scrollTop+=top;activate(active+Math.sign(top));}};
  const ctx=vm.createContext({document:doc,location,navigator:{mediaSession},URL,performance,AbortController,
    innerWidth:400,innerHeight:800,console,setInterval,clearInterval,setTimeout,clearTimeout,
    getComputedStyle:()=>({visibility:'visible',display:'block',opacity:'1',overflowY:'visible'})});
  vm.runInContext(core,ctx);vm.runInContext(content,ctx);
  const ui=id=>host.shadowRoot.getElementById(id);
  return {clips,doc,ctx,ui,handlers,host:()=>host,active:()=>active,clicks:()=>clicked,open:mode=>ctx.__drift.open(mode),stop:()=>ctx.__drift.stop(),autoStart:()=>ctx.__drift.startAuto(),addVideo:()=>{const v=new Video(clips.length);clips.push(v);return v;}};
}
test('normal video mode requests native PiP and never auto scrolls',async()=>{
  const h=harness();
  try{
    h.open('video');assert.equal(h.ui('autoWrap').hidden,true);h.ui('pip').click();await delay(10);
    assert.equal(h.doc.pictureInPictureElement,h.clips[0]);h.clips[0].end();await delay(150);assert.equal(h.active(),0);
    h.ui('pip').click();await delay(10);assert.equal(h.doc.pictureInPictureElement,null);
  }finally{await h.stop();}
});
test('shorts mode advances on ended and transfers PiP to the next video',async()=>{
  const h=harness();
  try{
    h.open('feed');assert.equal(h.ui('auto').checked,true);
    h.ui('pip').click();await delay(10);h.clips[0].end();await delay(260);
    assert.equal(h.active(),1);assert.equal(h.doc.pictureInPictureElement,h.clips[1]);assert.equal(h.clicks(),1);
    h.ui('previous').click();await delay(250);assert.equal(h.active(),0);assert.equal(h.doc.pictureInPictureElement,h.clips[0]);
  }finally{await h.stop();}
});
test('looped clips advance via media time, and explicit browser close pauses auto',async()=>{
  const h=harness();
  try{
    h.open('feed');h.ui('pip').click();await delay(10);h.clips[0].tick(9.7);h.clips[0].tick(.1);await delay(250);
    assert.equal(h.doc.pictureInPictureElement,h.clips[1]);
    await h.doc.exitPictureInPicture();await delay(10);assert.equal(h.ui('auto').checked,false);
    h.clips[1].end();await delay(200);assert.equal(h.active(),1);
  }finally{await h.stop();}
});
test('generic reel feed falls back to scrolling to the following visible clip',async()=>{
  const h=harness({site:'https://example.test/feed',controls:false});
  try{
    h.open('feed');h.ui('pip').click();await delay(10);h.clips[0].end();await delay(250);
    assert.equal(h.active(),1);assert.equal(h.doc.pictureInPictureElement,h.clips[1]);assert.equal(h.clicks(),0);
  }finally{await h.stop();}
});
test('blocked PiP transition pauses auto and prompts the user instead of bypassing',async()=>{
  const h=harness({denySwitch:true});
  try{
    h.open('feed');h.ui('pip').click();await delay(10);h.clips[0].end();await delay(250);
    assert.equal(h.active(),1);assert.equal(h.ui('auto').checked,false);
    assert.match(h.ui('status').textContent,/Click Open PiP/);
  }finally{await h.stop();}
});
test('disabled PiP and missing videos are surfaced without forcing playback',async()=>{
  const h=harness();
  try{h.clips[0].disablePictureInPicture=true;h.open('video');h.ui('pip').click();await delay(10);assert.match(h.ui('status').textContent,/disabled/);assert.equal(h.doc.pictureInPictureElement,null);}
  finally{await h.stop();}
  const empty=harness({initialVideo:false});
  try{empty.open('video');assert.equal(empty.ui('pip').disabled,true);assert.match(empty.ui('status').textContent,/No visible video/);}
  finally{await empty.stop();}
});
test('a repeated script injection preserves one controller and disabling auto prevents scrolling',async()=>{
  const h=harness();
  try{h.open('feed');const before=h.ctx.__drift;vm.runInContext(content,h.ctx);assert.equal(h.ctx.__drift,before);
    h.ui('pip').click();await delay(10);h.ui('auto').checked=false;h.ui('auto').dispatchEvent(new Event('change'));
    h.clips[0].end();await delay(250);assert.equal(h.active(),0);
  }finally{await h.stop();}
});
test('interval mode counts played video time and advances at selected threshold',async()=>{
  const h=harness();
  try{
    h.clips[0].duration=60;h.open('feed');h.ui('pip').click();await delay(10);
    h.ui('interval').value='15';h.ui('interval').dispatchEvent(new Event('change'));
    for(let t=1;t<15;t++)h.clips[0].tick(t);
    assert.equal(h.active(),0);h.clips[0].tick(15);await delay(250);
    assert.equal(h.active(),1);assert.equal(h.doc.pictureInPictureElement,h.clips[1]);
  }finally{await h.stop();}
});
test('closing controls closes only the owned PiP and stops future feed actions',async()=>{
  const h=harness();
  try{h.open('feed');h.ui('pip').click();await delay(10);h.ui('close').click();await delay(10);
    assert.equal(h.doc.pictureInPictureElement,null);h.clips[0].end();await delay(150);assert.equal(h.active(),0);
  }finally{await h.stop();}
});
test('native previous/next action handlers navigate the feed from the floating session',async()=>{
  const h=harness();
  try {
    h.open('feed');assert.equal(h.handlers.size,0);
    h.ui('quick').click();await delay(10);
    assert.equal(h.doc.pictureInPictureElement,h.clips[0]);
    assert.equal(typeof h.handlers.get('nexttrack'),'function');
    assert.equal(typeof h.handlers.get('previoustrack'),'function');
    h.handlers.get('nexttrack')();await delay(260);
    assert.equal(h.active(),1);assert.equal(h.doc.pictureInPictureElement,h.clips[1]);
    h.handlers.get('previoustrack')();await delay(260);
    assert.equal(h.active(),0);assert.equal(h.doc.pictureInPictureElement,h.clips[0]);
    await h.doc.exitPictureInPicture();await delay(10);assert.equal(h.handlers.size,0);
  } finally {await h.stop();}
});
test('normal video mode never registers native feed track handlers',async()=>{
  const h=harness();
  try {h.open('video');h.ui('quick').click();await delay(10);
    assert.equal(h.doc.pictureInPictureElement,h.clips[0]);assert.equal(h.handlers.size,0);
  } finally {await h.stop();}
});
test('automatic startup detects Shorts and displays minimized with one-click PiP',async()=>{
  const h=harness();
  try {
    h.autoStart();assert.equal(h.ui('heading').textContent,'Shorts & reels');assert.equal(h.ui('body').hidden,true);
    assert.equal(h.ui('quick').hidden,false);assert.equal(h.doc.pictureInPictureElement,null);
    h.clips[0].end();await delay(150);assert.equal(h.active(),0);
    h.clips[0].ended=false;h.clips[0].paused=false;h.ui('quick').click();await delay(10);
    assert.equal(h.doc.pictureInPictureElement,h.clips[0]);
    h.ui('min').click();assert.equal(h.ui('body').hidden,false);assert.equal(h.ui('quick').hidden,true);
  } finally{await h.stop();}
});
test('ordinary web video auto-starts minimized and permits direct mode switching',async()=>{
  const h=harness({site:'https://example.test/watch',controls:false});
  try{h.autoStart();assert.equal(h.ui('heading').textContent,'Video PiP');assert.equal(h.ui('body').hidden,true);
    h.ui('quick').click();await delay(10);
    assert.equal(h.handlers.size,0);h.ui('min').click();
    h.ui('mode').value='feed';h.ui('mode').dispatchEvent(new Event('change'));
    assert.equal(h.handlers.size,2);assert.equal(h.ui('auto').checked,true);
    h.ui('mode').value='video';h.ui('mode').dispatchEvent(new Event('change'));assert.equal(h.handlers.size,0);
  }finally{await h.stop();}
});
test('auto detector ignores pages without videos and appears when video metadata arrives',async()=>{
  const h=harness({initialVideo:false,site:'https://example.test/watch'});
  try {
    h.autoStart();assert.equal(h.host(),null);h.addVideo();h.doc.dispatchEvent(new Event('loadedmetadata'));
    assert.ok(h.host()?.isConnected);assert.equal(h.ui('body').hidden,true);
    h.ui('close').click();await delay(10);assert.equal(h.host().isConnected,false);
    h.doc.dispatchEvent(new Event('play'));assert.equal(h.host().isConnected,false);
    h.open('video');assert.equal(h.host().isConnected,true); // explicit toolbar can reopen
  }finally{await h.stop();}
});
test('native action handlers released on PiP failure, blocked handoff, or close',async()=>{
  const h=harness({denySwitch:true});
  try {h.open('feed');h.ui('quick').click();await delay(10);assert.equal(h.handlers.size,2);
    h.handlers.get('nexttrack')();await delay(260);assert.equal(h.handlers.size,0);assert.equal(h.ui('body').hidden,false);
  }finally{await h.stop();}
  const bad=harness();
  try{bad.clips[0].disablePictureInPicture=true;bad.open('feed');bad.ui('quick').click();await delay(10);assert.equal(bad.handlers.size,0);assert.equal(bad.ui('body').hidden,false);}
  finally{await bad.stop();}
});
