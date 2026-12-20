// Standalone cabin geometry and rendered-pixel regression checks.
// Serve only this repository's local ES modules, with no station requests.
const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const { bladePositions, onWindshield, wipeAge } = require("../assets/js/drive/wipers.js");
const { windscreen } = require("../assets/js/drive/frame.js");
const { rearScene } = require("../assets/js/drive/reflection.js");
const { createDrive, conditions, pulloutWidth } = require("../assets/js/drive/road.js");

// Test the actual blade positions against the inverse sweep on both passes,
// including the apex where atan2/acos roundoff used to miss the blades.
for (let i=1; i<120; ++i) {
  const wipe=i/120, progress=.5-.5*Math.cos(2*Math.PI*wipe);
  for (const {tip,foot,joint} of bladePositions(progress)) {
    for (const [u,v] of [tip,foot,joint]) {
      const x=u-windscreen;
      assert(onWindshield(x,v));
      assert(wipeAge({wipe},x,v)<1e-6);
      assert.equal(wipeAge({wipe:0,wiperMode:2},x,v),Infinity);
    }
  }
}
assert(!onWindshield(795,150) && !onWindshield(-157,187));
assert.equal(wipeAge({wipe:.4},472,10),Infinity);

// Sampling backwards over metre boundaries must always advance. Include
// decimal distances near zero, where subtracting a metre can round upward.
const s=createDrive();
for(const d of [-.2,1.2,797.1,822.8,942.5,947.9,990.3,2036.21,38000.2]) {
  s.distance=d;conditions(s);
  const {spans,gate}=rearScene(s,{});
  assert(spans.every(section=>section.far.z>section.near.z));
  if(d>947&&d<1000)assert.equal(gate.z,d-945);
}

// No guardrail across the mouth of the unchosen branch, in either
// direction. The paved turnout and its outer edge use the forward model.
for(const direction of [-1,1]){
  s.forks[2]=direction;
  s.distance=1324.26;conditions(s);
  const exit=rearScene(s,{}).spans.filter(p=>p.branch!==null&&Math.abs(p.branch)<8);
  assert(exit.length>0);
  for(const p of exit)assert.equal(p.rails&(direction>0?1:2),0);
}
for(const d of [236.7,512.8,543.9,897.6,2334.5,2666.9,53912.1,12800123.4]){
  s.distance=d;conditions(s);
  for(const {near,far} of rearScene(s,{}).spans){
    assert.equal(near.bay,pulloutWidth(s,d-near.z));
    assert.equal(far.bay,pulloutWidth(s,d-far.z));
  }
}

(async()=>{
  const browser=await chromium.launch({channel:"chrome",headless:true});
  try {
    const p=await browser.newPage();
    await p.route("**/*",route=>{
      const file=new URL(route.request().url()).pathname.slice(1);
      if(!file)return route.fulfill({contentType:"text/html",body:"<!doctype html>"});
      if(!/^[a-z-]+\.js$/.test(file))return route.abort();
      return route.fulfill({path:path.join(__dirname,"../assets/js/drive",file)});
    });
    await p.goto("http://cabin.test/");
    const result=await p.evaluate(async()=>{
      const {drawCockpit,hitTest}=await import("./cockpit.js");
      const {createDrive,conditions}=await import("./road.js");
      const {charmMount,consoleFace,lever}=await import("./cabin.js");
      const {position}=await import("./gearbox.js");
      const {frame}=await import("./frame.js");
      const canvas=document.createElement("canvas");
      canvas.width=frame.width; canvas.height=frame.height;
      const c=canvas.getContext("2d",{willReadFrequently:true}), s=createDrive();
      const errors=[];
      function render(distance,props={}) {
        Object.assign(s,{distance,skyMode:"noon",seasonMode:"spring",weatherMode:"clear",traffic:[]},props);
        conditions(s);c.clearRect(0,0,canvas.width,canvas.height);
        c.translate(frame.inset,0);drawCockpit(c,s);c.translate(-frame.inset,0);
        if(!c.getTransform().isIdentity)errors.push("Cabin transform leaked at "+distance);
      }
      const pixels=(x,y,w,h)=>c.getImageData(frame.inset+x,y,w,h).data;
      const luma=data=>data.reduce((sum,v,i)=>sum+(i%4===3?0:v),0)/data.length;
      const hits=(x,y,expected)=>{const hit=hitTest(x,y,s);if(hit!==expected)errors.push([x,y,expected,hit]);};
      render(0);
      for(const [x,y,key] of [[319,71,"mirror"],[335,105,"charm"],[642,241,"wheel"],[642,386,"horn"],
        [489,335,"wiper"],[812,337,"lights"],[811,378,"ignition"],[622,328,"trip"],[795,386,"wheel"],
        [951,283,"lock"],[911,326,"door"],[975,365,"door"],[924,390,"window"],[980,415,"window"]])hits(x,y,key);
      // A rotated spoke covers the trip pin. The pin returns as the
      // steering wheel straightens, and neither dial captures a drag.
      s.steer=-.73;hits(620,324,"wheel");hits(622,328,"horn");s.steer=0;
      hits(622,328,"trip");hits(603,299,null);hits(679,299,null);
      for(const [u,v,key] of [[80,335,"ac"],[120,335,"fan"],[162,335,"auto"],[208,335,"lighter"],
        [80,270,"radio"],[150,224,"hazard"],[224,294,"next"],[198,294,"prev"],[224,245,"eject"],
        [130,294,"rewind"],[165,294,"skip"],[164,270,"music"],
        [76,294,"volDown"],[101,294,"volUp"]])hits(...consoleFace.point((u-42)/210,(v-204)/156),key);
      // The monitor opens the music panel. Track transport and FM tuning
      // must remain separate on the actual projected button faces.
      for(const [x,y,key] of [[362,288,"radio"],[430,289,"music"],[476,269,"eject"],
        [358,307,"volDown"],[378,307,"volUp"],[401,307,"rewind"],[429,307,"skip"],
        [455,307,"prev"],[476,307,"next"]]){
        for(const dx of [-6,0,6])for(const dy of [-3,0,3])hits(x+dx,y+dy,key);
      }
      s.eject=1;hits(409,276,"eject");s.eject=0;hits(409,276,"music");
      for(const gear of [-1,0,1,2,3,4,5]) {
        s.gear=gear;
        const {x,y}=position(gear);
        hits(...lever.point(x,y),"shifter");
      }
      for(const swing of [-.62,0,.62]) {
        s.swing=swing;s.charm=1;
        const radius=44+29*1.18;
        hits(charmMount[0]+radius*Math.sin(swing),charmMount[1]+radius*Math.cos(swing),"charm");
      }
      let leaks=0;
      const panel=c.getImageData(0,268,frame.width,frame.height-268).data;
      for(let i=3;i<panel.length;i+=4)if(panel[i]<254)++leaks;
      const mirror=()=>pixels(266,24,120,28);
      // The moving portal is still behind the driver for several seconds
      // after leaving. It must not snap to daylight at the exit.
      const exposure=[789,805,845,900,947.1,958,988,1035].map(d=>{render(d);return luma(mirror());});
      const right=()=>pixels(918,183,46,24);
      const change=(a,b)=>a.reduce((n,v,i)=>n+(Math.abs(v-b[i])>3),0);
      // The far plane of the mirrors reaches each border 96 m later.
      // No entire skyline should change when the last road row crosses.
      for(const d of [2656,3296,5856,6496]){
        render(d-.001);
        const inner=mirror(),outer=right();
        render(d+.001);
        if(change(inner,mirror())+change(outer,right())>300)errors.push("Mirror scenery jump at "+d);
      }
      // From this bend the left edge of the bore hides the far van.
      render(986);const gate=mirror();
      render(986,{traffic:[{d:919,x:-3.2,type:"van",v:-12}]});
      if(change(mirror(),gate))errors.push("Car visible through a tunnel wall");
      render(986,{traffic:[{d:940,x:1.52,type:"van",v:-12}]});
      if(!change(mirror(),gate))errors.push("Car behind open portal disappeared");
      render(57);const closed=right(),empty=mirror();
      render(57,{windowOpen:1});const glass=change(right(),closed);
      const near={d:46,x:-1.52,type:"taxi",v:12},far={d:31,x:1.46,type:"van",v:-12};
      render(57,{traffic:[near,far]});const traffic=mirror(),side=right();
      render(57,{traffic:[far,near]});
      const order=change(mirror(),traffic)+change(right(),side);
      render(57,{mirrorDim:true,traffic:[near,far]});
      const dim=luma(mirror())<luma(traffic);
      // Moving the glass cannot leave wet pixels above its top edge.
      render(54,{weatherMode:"storm",windowOpen:1});const air=pixels(919,25,84,110);
      render(54,{weatherMode:"storm",windowOpen:.64});
      if(change(air,pixels(919,25,84,110)))errors.push("Drops floating over open window");

      // The twelve-metre tunnel light spacing drives both the wheel rim
      // and the veneer. Reduced motion keeps each exposure steady.
      const veneer=()=>pixels(115,275,167,42),rim=()=>pixels(544,242,58,36);
      render(853.5,{windowOpen:1});
      const under=veneer(),litRim=rim();
      render(859.5);
      if(luma(under)<=luma(veneer())||!change(litRim,rim()))errors.push("Tunnel lighting fell out of sync");
      render(853.5,{reducedMotion:true});
      const still=veneer();
      render(859.5);
      if(change(still,veneer()))errors.push("Moving reflections with reduced motion enabled");
      for(const skyMode of ["dawn","noon","dusk","night"]){
        render(0,{skyMode,reducedMotion:false});
        const view=pixels(430,84,316,105);
        if(view.some((value,i)=>i%4===3&&value))errors.push("Cabin paint over windscreen: "+skyMode);
      }

      // The deck cannot infer frequency bins from a clock. Check the LCD
      // itself with and without PCM data, including pause after a peak.
      const meter=()=>pixels(446,276,35,7);
      for(const band of ["fm","tape"]){
        render(57,{band,radioOn:true,volume:.7,tuning:false,spectrum:null,time:1,paused:false});
        const idle=meter();
        render(57,{time:1.2});
        if(change(idle,meter()))errors.push("Meter moving without samples: "+band);
        render(57,{spectrum:new Float32Array(12).fill(1)});
        if(!change(idle,meter()))errors.push("Meter ignored samples: "+band);
        render(57,{paused:true});
        if(change(idle,meter()))errors.push("Meter stayed lit while paused: "+band);
      }

      const {rearScene,reflect}=await import("./reflection.js");
      const {makeObjects}=await import("./objects.js");
      const shapes=makeObjects(),mark=document.createElement("canvas");
      mark.width=70;mark.height=68;
      const brush=mark.getContext("2d");
      brush.fillStyle="#fa00ff";brush.fillRect(0,0,70,68);
      shapes.convoyFront=mark;
      const glassView={dir:0,x:0,y:0,w:160,h:82,horizon:39,focus:110,vp:80};
      // Sweep a high-contrast windscreen through tunnel ribs, the portal,
      // the coastal passing lane and a bridge. A stripe through it is a
      // depth error. Only inspect the top half, clear of the headlamps.
      let checked=0;
      for(const d of [251.36,523.8,847.35,886.4,952.55,965.11,1294.1,2826.4,1234456.9]){
        glassView.dir=d<640?-1:0;
        for(const z of [6.38,7.26,8.53,9.1,10.3,12.5,16.42]){
          const x=d<640?-4.99:-1.57;
          Object.assign(s,{distance:d,weatherMode:"clear",warMode:"peace",traffic:[{d:d-z,x,v:0,dir:1,type:"convoy"}]});
          conditions(s);
          const scene=rearScene(s,shapes),{p}=scene.cars[0];
          if(!scene.spans.some(section=>section.near===p&&(!section.inside||section.wall)))
            errors.push("Vehicle shares a wall span");
          reflect(c,s,glassView,scene);
          const u=80+110*(p.x+(x-.96*glassView.dir)/p.z),v=Math.round(39+110*p.y);
          const w=Math.round(110*2.72/Math.hypot(p.z,(u-80)*p.z/110)),h=Math.round(w*68/70);
          const target=pixels(Math.round(u-w/2)+1-frame.inset,v-h,w-2,Math.floor(h*.48));
          for(let i=0;i<target.length;i+=4)if(target[i]<156||target[i+1]>=125||target[i+2]<157){
            errors.push(["Roadside geometry cut through a vehicle",d,z]);break;
          }
          checked++;
        }
      }
      return {errors,leaks,glass,order,exposure,traffic:change(traffic,empty),dim,checked};
    });
    assert.deepEqual(result.errors,[]);
    assert.equal(result.leaks,0);
    assert.equal(result.order,0);
    assert.equal(result.checked,63);
    assert(result.glass>100 && result.dim && result.traffic>100);
    const [day,enter,inside,deep,exit,,outside]=result.exposure;
    assert(day>deep*1.5 && enter>inside && inside>deep && exit<day*.8 && outside>exit);
    console.log("Cabin passed: blade geometry, hit areas, mirror traffic, portal exposure, window glass and opaque lower trim.");
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
