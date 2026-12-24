const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const local=path.resolve(__dirname,'../extension/core.js');
const C=require(fs.existsSync(local)?local:path.resolve(__dirname,'../../Drift/core.js'));
test('site adapters are route and exact-host scoped',()=>{
  for(const [href,site] of [
    ['https://www.youtube.com/shorts/abc','shorts'],['https://m.youtube.com/shorts/abc','shorts'],
    ['https://www.youtube.com/watch?v=abc','generic'],['https://fake-youtube.com/shorts/abc','generic'],
    ['https://www.instagram.com/reel/abc/','instagram'],['https://www.instagram.com/reels/','instagram'],
    ['https://www.instagram.com/p/abc','generic'],['https://www.tiktok.com/@user/video/3','tiktok'],
    ['https://www.facebook.com/reel/abc','facebook'],['invalid','generic']
  ])assert.equal(C.siteFor(href),site);
});
const rect=(left,top,width,height)=>({left,top,width,height,right:left+width,bottom:top+height});
test('video scoring selects a centered visible clip and ignores off-screen players',()=>{
  const a={}, b={}, c={};
  assert.equal(C.chooseRanked([{video:a,rect:rect(20,-810,370,800),playing:true},
    {video:b,rect:rect(30,25,350,710),playing:false},{video:c,rect:rect(20,700,370,800),playing:true}],400,800),b);
  assert.equal(C.chooseRanked([{video:a,rect:rect(0,900,370,800)}],400,800),null);
});
test('explicitly active Shorts renderer overrides similarly sized visible candidate',()=>{
  const a={},b={};
  assert.equal(C.chooseRanked([{video:a,rect:rect(0,0,250,800),playing:true},
    {video:b,rect:rect(150,0,250,800),preferred:true}],400,800),b);
});
test('loop and final-quarter-second triggers only near real playback end',()=>{
  assert.equal(C.didLoop(9.8,0.15,10),true);
  assert.equal(C.didLoop(4,0.15,10),false);
  assert.equal(C.didLoop(0.8,0.09,1),false);
  assert.equal(C.didLoop(0.98,0.01,1),true);
  assert.equal(C.didLoop(9.9,0,Infinity),false);
  assert.equal(C.nearEnd(9.4,9.83,10),true);
  assert.equal(C.nearEnd(2,9.83,10),false);
  assert.equal(C.nearEnd(9.4,9.5,10),false);
});
test('automatically advance only with opted-in active floating playback',()=>{
  const base={enabled:true,pip:true,advancing:false,paused:false,ended:false,looped:true,intervalDue:false};
  assert.equal(C.advanceDecision(base),true);
  for(const change of [{enabled:false},{pip:false},{advancing:true},{paused:true},{looped:false}])
    assert.equal(C.advanceDecision({...base,...change}),false);
  assert.equal(C.advanceDecision({...base,looped:false,intervalDue:true}),true);
  assert.equal(C.advanceDecision({...base,looped:false,ended:true,paused:true}),true);
});
test('video identity handles metadata and fallback src',()=>{
  assert.equal(C.videoKey({currentSrc:'blob:clip1',getAttribute:()=> 'clip2'}),'blob:clip1');
  assert.equal(C.videoKey({currentSrc:'',getAttribute:()=> 'clip2'}),'clip2');
  assert.equal(C.videoKey(null),'');
});
