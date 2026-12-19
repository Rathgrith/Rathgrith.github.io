// Run this against the built site. The original homepage MP3s are the only
// music files requested. The broadcast failure is simulated locally.
const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const url=new URL("drive/",process.env.PREVIEW_URL||"http://127.0.0.1:4100/");
(async()=>{
  const browser=await chromium.launch({channel:"chrome",headless:true});
  try{
    const p=await browser.newPage({viewport:{width:1440,height:900}});
    const errors=[],external=[],mp3=[];
    p.on("pageerror",err=>errors.push(err.message));
    p.on("request",r=>{if(r.url().endsWith(".mp3"))mp3.push(r.url());});
    await p.route(/^https?:/,r=>{
      if(new URL(r.request().url()).origin===url.origin)return r.continue();
      external.push(r.request().url());return r.abort();
    });
    await p.addInitScript(()=>{
      window.loaded=[];
      window.Audio=class extends Audio{
        constructor(){super();loaded.push(this);}
      };
    });
    await p.goto(url.href);
    const key=name=>p.keyboard.press(name);
    await p.locator("#trip").filter({hasText:"D1"}).waitFor();
    const tracks=await p.evaluate(()=>RadioTracks.map(({src,title})=>({src,title})));
    assert.equal(tracks.length,8);
    const playing=(i,seconds=.06)=>p.waitForFunction(({i,seconds})=>
      loaded.some(a=>a.currentSrc===RadioTracks[i].src&&!a.paused&&a.currentTime>seconds),
      {i,seconds},{timeout:18000});
    await key("i");
    const songs=p.locator("#tracklist [data-song]");
    assert.deepEqual(await songs.locator("strong").allTextContents(),tracks.map(t=>t.title));
    assert.deepEqual(mp3,[]);
    await songs.nth(0).click();
    for(let i=0;i<tracks.length;i++) {
      if(i)await key("Period");
      await playing(i);
    }
    await p.evaluate(()=>{loaded[0].currentTime=loaded[0].duration-.2;});
    await playing(0);
    await key("Comma");await playing(7);
    await p.evaluate(()=>{loaded[0].currentTime=13;});
    await playing(7,13.1);
    await key("Escape");await p.locator("#pause").waitFor();
    assert(await p.evaluate(()=>loaded.every(a=>a.paused)));
    await p.locator("#resume").click();
    await playing(7,13.1);
    assert.deepEqual(external,[]);
    await key("BracketRight");
    await p.locator("#status").filter({hasText:/offline.*Night Tape/}).waitFor();
    await playing(7,13.1);
    assert(external.length&&external.every(u=>u.startsWith("https://stream.gensokyoradio.net/")));
    await key("r");assert(await p.evaluate(()=>loaded.every(a=>a.paused)));
    await p.reload();
    await p.locator("#trip").filter({hasText:"D1"}).waitFor();
    assert.equal(await p.evaluate(()=>loaded.length),0);
    await key("r");await playing(7,13.1);
    assert.equal(new Set(mp3).size,tracks.length);
    assert.deepEqual(errors,[]);
    console.log("Drive music passed: all eight homepage recordings, loop, selection, pause, stream failure and parked restore.");
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
