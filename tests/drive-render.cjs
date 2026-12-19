// Exercise the same renderer that runs on the website. The route is local,
// so these checks do not depend on Jekyll, a network station or a display.
const assert=require("node:assert/strict");
const path=require("node:path");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");

(async()=>{
  const b=await chromium.launch({channel:"chrome",headless:true});
  try{
    const page=await b.newPage();
    await page.route("**/*",r=>{
      const file=new URL(r.request().url()).pathname.slice(1);
      if(!file)return r.fulfill({contentType:"text/html",body:"<!doctype html>"});
      if(!/^[a-z-]+\.js$/.test(file))return r.abort();
      return r.fulfill({path:path.join(__dirname,"../assets/js/drive",file)});
    });
    await page.goto("http://drive.test/");
    const report=await page.evaluate(async()=>{
      const {createDrive,conditions,LENGTH}=await import("./road.js");
      const {drawView,shapes}=await import("./view.js");
      const {sightAt,sights}=await import("./landmarks.js");
      const {roads}=await import("./journey.js");
      const c=document.createElement("canvas").getContext("2d",{willReadFrequently:true});
      c.canvas.width=1050;c.canvas.height=450;
      let total=0,holes=0,leaks=0;
      const check=(d,props={},vehicles=true)=>{
        const s=Object.assign(createDrive(),{distance:d,running:true,speed:65,time:12.25,gear:3,
          traffic:vehicles?[{d:d+19,v:-16,x:1.5,type:"van"},{d:d+44,v:13,x:-1.5,type:"car"}]:[]},props);
        conditions(s);
        c.clearRect(0,0,1050,450);
        const sight=drawView(c,s);
        if(!c.getTransform().isIdentity||c.globalAlpha!==1||c.globalCompositeOperation!=="source-over")leaks++;
        total++;
        return sight;
      };
      const rgba=()=>c.getImageData(0,0,1050,450).data;
      const stable={seasonMode:"summer",weatherMode:"rain",skyMode:"dusk",warMode:"peace",wipe:.38,wiper:.86};
      // Resolve the first canvas readback before comparing scene changes.
      check(263.3,stable);rgba();
      check(263.3,stable);
      const before=rgba();
      for(const at of [-640.1,-121,-120,-.04,0,77.2,623,640,765,797,945,1280,1935,2035,2560,2860,3200,3800,12970]) {
        for(const delta of [-.05,0,.05]){
          check(at+delta);
          const data=rgba();
          for(let j=3;j<data.length;j+=4)if(data[j]!==255)holes++;
        }
      }
      const coverage={};
      for(const r of roads){
        const forks={[r.i]:r.choice},point=sightAt({forks},r.i);
        let seen=0;
        for(let z=151;z>=11;z-=10) {
          const sight=check(point.d-z,{forks,warMode:"peace",weatherMode:"clear",skyMode:"noon"});
          if(sight?.key===point.key)seen++;
        }
        coverage[r.name]=seen;
      }
      for(let i=0;i<20;i++){
        for(const weatherMode of ["rain","storm","fog","snow","dust"])
          check(i*LENGTH+233.4,{weatherMode,warMode:i%2?"peace":"war",skyMode:i%3?"night":"dawn"});
      }
      check(263.3,stable);
      const after=rgba();
      let changes=0;
      for(let j=0;j<after.length;j++)if(before[j]!==after[j])changes++;
      // Place an opaque rectangle at the real van's depth at a bridge bend.
      // A rail painted as a final overlay used to cut across its windscreen.
      const marker=document.createElement("canvas");
      marker.width=56;marker.height=46;
      const dc=marker.getContext("2d");
      dc.fillStyle="#ff00ff";dc.fillRect(0,0,56,46);
      shapes.van=marker;
      check(2860,{weatherMode:"clear",seasonMode:"summer",skyMode:"noon",warMode:"peace"});
      const data=rgba(),xs=[],ys=[];
      for(let y=85;y<207;y++)for(let x=645;x<822;x++){
        const k=(y*1050+x)*4;
        if(data[k]===255&&data[k+1]===0&&data[k+2]===255){xs.push(x);ys.push(y);}
      }
      const width=Math.max(...xs)-Math.min(...xs)+1,height=Math.max(...ys)-Math.min(...ys)+1;
      // Check the actual hull draw against the water plane across bends
      // and grade changes. A landlocked section must never draw a ferry.
      const {seaPass}=await import("./sea.js");
      let hulls=0,displaced=0,landlocked=0;
      const realDraw=c.drawImage.bind(c);
      for(let d=0;d<12800;d+=7.35){
        const s=Object.assign(createDrive(),{distance:d,weatherMode:"clear",warMode:"peace"});
        conditions(s);
        const h=130+Math.sin(d/42)*55;
        c.drawImage=(image,...args)=>{
          if(args.length!==8||args[2]!==138||args[3]!==52)return;
          hulls++;
          if(!["water","bridge","tropical"].includes(s.area.kind))landlocked++;
          if(args[5]+args[7]!==Math.round(h)+10)displaced++;
        };
        seaPass(c,s,{h,pan:Math.sin(d/67)*158},shapes,440,[]);
      }
      c.drawImage=realDraw;
      // A closed checkpoint is legible through the foreground haze. Its sign
      // must move with the boom in the exact same parked frame.
      const inspection={distance:154,weatherMode:"fog",warMode:"war",skyMode:"noon",
        checkpoint:{d:162,last:154,phase:"checking",remaining:2,lift:0}};
      check(154,inspection,false);
      const gateBefore=c.getImageData(590,137,124,53).data;
      inspection.checkpoint={d:162,last:154,phase:"open",remaining:0,lift:1};
      check(154,inspection,false);
      const gateAfter=c.getImageData(590,137,124,53).data;
      const barrier=gateBefore.filter((v,i)=>Math.abs(v-gateAfter[i])>20).length;
      return {total,holes,leaks,changes,coverage,hulls,displaced,landlocked,barrier,targets:Object.keys(sights).length,
        marked:xs.length,expected:width*height};
    });
    assert(report.hulls>30 && report.landlocked===0 && report.displaced===0,"Invalid ferry waterline");
    assert(report.barrier>400,"Checkpoint boom not visible");
    assert.equal(report.holes,0,"Unpainted scene pixels");
    assert.equal(report.leaks,0,"Leaking transform or compositing state");
    assert.equal(report.changes,0,"Rendering a second scene changed an identical frame");
    assert(report.marked>1500,"No visible bridge target");
    assert.equal(report.marked,report.expected,"The rail crossed a nearer vehicle");
    for(const [road,n] of Object.entries(report.coverage))assert(n>=3,road+" has no clear camera window");
    console.log("Drive renderer passed",report);
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
