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
    const deck=key=>p.locator('#receiver [data-do="'+key+'"]');
    const tap=async(x,y)=>{
      const box=await p.locator("#road").boundingBox();
      await p.mouse.click(box.x+(x+35)*box.width/1050,box.y+y*box.height/450);
    };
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
    assert.equal(await p.locator("#streams button").count(),3);
    await deck("radio").click();
    await playing(0);
    await p.locator('#lyric[data-lyrics-state="ready"]').waitFor();
    await p.waitForFunction(()=>{
      const c=document.getElementById("meter").getContext("2d");
      return c.getImageData(0,0,360,24).data.some((n,i)=>i%4===1&&n>180);
    });
    await deck("radio").click();
    await p.locator("#seek").fill("35");
    await deck("radio").click();
    await playing(0,35.05);
    await key("i");
    await tap(429,307);await playing(1);
    await tap(401,307);await playing(0);
    await tap(430,289);await p.locator("#music").waitFor();
    await playing(0,.25);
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
    // Simulated native network stations avoid any third-party requests.
    // They must wrap without entering the tape or resetting its playhead.
    await p.evaluate(()=>{
      window.broadcasts=[];
      window.Audio=class {
        constructor(){broadcasts.push(this);}
        play(){this.paused=false;this.onplaying?.();return Promise.resolve();}
        pause(){this.paused=true;}
        removeAttribute(name){this[name]="";}
        load(){}
      };
    });
    await key("i");
    await deck("fm").click();
    await p.locator("#now-playing").filter({hasText:"Gensokyo Radio"}).waitFor();
    assert(await deck("skip").isDisabled());
    assert(await p.locator("#seek").isDisabled());
    await key("Period");await key("Comma");await key("k");
    assert.deepEqual(await p.evaluate(()=>[broadcasts.length,broadcasts[0].paused,loaded[0].paused]),[1,false,true]);
    await deck("prev").click();
    await p.locator("#now-playing").filter({hasText:"AnimeRadio.de"}).waitFor();
    await deck("next").click();await key("BracketRight");
    await p.locator("#now-playing").filter({hasText:"LISTEN.moe"}).waitFor();
    assert.equal(await p.evaluate(()=>broadcasts.filter(a=>!a.paused).length),1);
    await deck("tape").click();await playing(7,13.1);
    await key("y");
    await p.locator("#now-playing").filter({hasText:"LISTEN.moe"}).waitFor();
    await key("i");
    await tap(476,307);
    await p.locator("#status").filter({hasText:"AnimeRadio.de"}).waitFor();
    await tap(455,307);
    await p.locator("#status").filter({hasText:"LISTEN.moe"}).waitFor();
    await key("y");await playing(7,13.1);
    assert(await p.evaluate(()=>broadcasts.every(a=>a.paused&&!a.src)));
    await key("i");await deck("mute").click();
    assert(await p.evaluate(()=>loaded[0].muted));
    await deck("mute").click();await key("i");
    assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem("afterglow-journey-v2")).preset),1);
    assert.deepEqual(errors,[]);
    console.log("Drive music passed: all eight homepage recordings, lyrics, seek, deck controls, independent presets, fallback and parked restore.");
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
