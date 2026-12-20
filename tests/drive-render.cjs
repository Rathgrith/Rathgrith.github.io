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
      const {drawView,drawLandscape,shapes}=await import("./view.js");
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
      // Pausing exposes the same street with the precipitation intact.
      // Wiper stroke and interior defogging must only affect the glass.
      const scene=Object.assign(createDrive(),stable,{distance:2173,time:8.1,fan:0,ac:false});
      conditions(scene);
      const panorama=behindGlass=>{
        c.clearRect(0,0,1050,450);
        drawLandscape(c,scene,{behindGlass});
        return c.getImageData(0,0,1050,252).data;
      };
      const clear=panorama(false);
      const throughGlass=panorama(true);
      Object.assign(scene,{fan:3,ac:true,wipe:.76,wiper:.48});
      const next=panorama(false);
      const interiorLeaks=clear.filter((v,i)=>v!==next[i]).length;
      const rainPixels=clear.filter((v,i)=>Math.abs(v-throughGlass[i])>12).length;
      // A two-millimetre step through the old sprite cutoff must move
      // only a few contours, not erase the front or rear glass.
      const changed=(a,b)=>{
        let n=0;
        for(let i=0;i<a.length;i+=4)
          if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>60)n++;
        return n;
      };
      const passes=[];
      for(const type of ["car","taxi"])for(const dir of [-1,1]){
        const car={type,paint:4,x:dir>0?-1.74:1.74,v:dir*10};
        Object.assign(scene,{distance:67,x:dir>0?.45:-.17,traffic:[],warMode:"peace",weatherMode:"clear",skyMode:"noon"});
        conditions(scene);
        const empty=panorama(false);
        scene.traffic=[car];
        car.d=68.951;
        const first=panorama(false);
        car.d=68.949;
        const second=panorama(false);
        passes.push({type,dir,body:changed(empty,second),step:changed(first,second)});
      }
      // Test the actual wheel animation independently of the sea, traffic
      // and drifting clouds. The piles must meet water below the horizon.
      const {drawFerris}=await import("./ferris.js");
      const wheels=[];
      for(const i of [0,4,13]){
        const subject=sightAt(scene,i),z=80;
        Object.assign(scene,{distance:subject.d-z,x:-1.48,traffic:[],time:0,reducedMotion:false});
        conditions(scene);
        const cam={pan:0,h:130};
        const sample=time=>{
          scene.time=time;
          c.clearRect(0,0,1050,450);
          c.save();c.translate(205,0);
          drawFerris(c,scene,cam,{subject,z,offset:subject.offset},0,0);
          c.restore();
          return c.getImageData(0,0,1050,252).data;
        };
        const start=sample(0),end=sample(2);
        let base=0;
        for(let k=136*1050*4+3;k<start.length;k+=4)if(start[k]>220)base++;
        scene.reducedMotion=true;
        wheels.push({i,base,motion:changed(start,end),still:changed(sample(0),sample(2))});
      }
      // Trace a continuous, opaque strip through the middle of the seawall.
      // A few piles or a translucent reflection below a detached sprite do
      // not count. Cover every waterfront site on approaches of both grades.
      const {drawWaterfront}=await import("./waterfront.js");
      const {projectSite}=await import("./pier.js");
      let sites=0,footings=0;
      for(let i=0;i<20;i++){
        const subject=sightAt(scene,i);
        if(!subject.pier)continue;
        sites++;
        for(const z of [54,80,120,181]){
          scene.distance=subject.d-z;
          conditions(scene);
          const cam={h:130,pan:0},item={subject,z,offset:subject.offset};
          const center=()=>projectSite(scene,cam,item).point(0,.36,0);
          cam.pan=320-center().x;
          const {y,f}=center(),w=Math.floor(f*4);
          c.clearRect(0,0,1050,450);
          c.save();c.translate(205,0);
          const draw=subject.key==="ferris"?drawFerris:drawWaterfront;
          draw(c,scene,cam,item,0,0,1);
          c.restore();
          const strip=c.getImageData(525-w,Math.floor(y),2*w,1).data;
          let solid=0;
          for(let k=3;k<strip.length;k+=4)if(strip[k]>220)solid++;
          if(solid<1.85*w)throw Error("Broken seawall at "+i+" from "+z+" m: "+solid+"/"+(2*w));
          footings++;
        }
      }
      // Real camera samples below the two turbine feet, raised tree line,
      // city foundations, and the four cliff faces. At midday the saturated
      // cyan of the water/sky must not bleed into these strips of dry rock.
      const banks=[];
      for(const [distance,x,y] of [[8820,329,152],[8820,257,152],[3740,336,141],
        [7552,530,104],[14622,354,157],[8320,290,165],[11419,493,134],
        [7110,567,120],[8280,580,124],[5090,440,161],[1785,566,121]]){
        Object.assign(scene,{distance,traffic:[],x:-1.42,seasonMode:"summer",skyMode:"noon",
          weatherMode:"clear",warMode:"peace",reducedMotion:true,forks:{12:1}});
        conditions(scene);
        panorama(false);
        const sample=c.getImageData(x-6,y,12,3).data;
        let blue=0;
        for(let k=0;k<sample.length;k+=4){
          if(sample[k+2]>sample[k]+20&&sample[k+1]>sample[k]+10)blue++;
        }
        banks.push({distance,x,blue});
      }
      // Cross the old hard cuts with identical time, light and weather.
      // A tiny camera move may shift contours but not recolour the verge.
      const seasons=[];
      for(const d of [1560,3440,5320,7200]){
        scene.seasonMode="auto";scene.distance=d-.001;conditions(scene);
        const prior=panorama(false);
        scene.distance=d+.001;conditions(scene,true);
        seasons.push(changed(prior,panorama(false)));
      }
      // Average 10 x 9 pixel tiles so ordinary subpixel contour motion
      // doesn't count as an entire object or background being replaced.
      const tiles=()=>{
        const data=panorama(false),rgb=new Uint8Array(105*28*3);
        let ptr=0;
        for(let y=0;y<252;y+=9)for(let x=0;x<1050;x+=10){
          let r=0,g=0,b=0;
          for(let j=0;j<9;j++){
            let m=4*((y+j)*1050+x);
            for(let i=0;i<10;i++,m+=4){r+=data[m];g+=data[m+1];b+=data[m+2];}
          }
          rgb[ptr++]=r/90;rgb[ptr++]=g/90;rgb[ptr++]=b/90;
        }
        return rgb;
      };
      function difference(a,b){
        let n=0;
        for(let j=0;j<a.length;j+=3){
          if(Math.abs(a[j]-b[j])+Math.abs(a[j+1]-b[j+1])+Math.abs(a[j+2]-b[j+2])>47)n++;
        }
        return n;
      }
      const {sectorStart,sequence,chooseFork,tunnel,step}=await import("./road.js");
      Object.assign(scene,{time:1.3,x:-1.48,seasonMode:"summer",traffic:[],weatherMode:"clear",
        skyMode:"noon",warMode:"peace",reducedMotion:true});
      const frameAt=distance=>{scene.distance=distance;conditions(scene);return tiles();};
      // The coast used to switch directly from open water to a flat band
      // of snow or grass. Look for a broken edge across each waterline.
      const bankside=[];
      for(const [distance,y] of [[536,125],[560,148],[7040,160],[12080,148]]){
        scene.distance=distance;conditions(scene);
        const pixels=panorama(false);
        let edges=0;
        for(let row=y;row<y+15;row++)for(let x=1;x<280;x++){
          const p=(row*1050+x)*4;
          const diff=k=>Math.abs(pixels[p+k]-pixels[p+k-4]);
          if(diff(0)+diff(1)+diff(2)>55)edges++;
        }
        if(edges<160)throw Error("Untextured shoreline at "+distance);
        bankside.push(edges);
      }
      // Drive from the right side of the dashed line, release and stay
      // in the bay until the first white merge arrow reaches the bonnet.
      const car=Object.assign(createDrive(),{running:true,engine:1,distance:250,x:-1.48,
        v:65/3.6,speed:65,gear:3,cruise:65,nextCar:Infinity,reducedMotion:true,warMode:"peace",
        skyMode:"noon",seasonMode:"summer",weatherMode:"clear"});
      conditions(car);
      for(let i=0;i<751;i++)step(car,{left:i<48},1/60,()=>{});
      if(car.x> -4.7||car.offroad||car.distance<474)throw Error("Cannot drive into bay");
      drawLandscape(c,car,{behindGlass:false});
      const paint=c.getImageData(540,199,142,53).data;
      let arrow=0;
      for(let i=0;i<paint.length;i+=4)if(paint[i]>210&&paint[i+1]>210&&paint[i+2]>210)arrow++;
      if(arrow<500)throw Error("Missing merge arrow in the left lane");
      const crossing=(d,step=.001)=>{
        const a=frameAt(d-step);
        scene.distance=d+step;conditions(scene,true);
        const count=difference(a,tiles());
        scene.distance=d-step;conditions(scene,true);
        if(difference(a,tiles()))throw Error("Unstable ground on reverse at "+d);
        if(count>32)throw Error("Scene changed in "+count+" blocks at "+d);
        return count;
      };
      const crossings=[],signals=[];
      for(const direction of [-1,1]){
        scene.forks=Object.fromEntries(sequence.map((_,i)=>[i,direction]));
        for(let i=0;i<=sequence.length;i++)crossings.push(crossing(sectorStart(i)));
      }
      // Locations where the last visible ground row used to jump from
      // one side of a boundary to the other under tiny camera movements.
      scene.forks={};
      const crests=[1165.0229,5069.8681,6960.8423,8842.4707,10726.3322,14635.5306,16521.1647].map(d=>crossing(d));
      const portals=[];
      for(let d=0;d<sequence.length*LENGTH;d++){
        if(tunnel(d)!==tunnel(d-1))portals.push(crossing(d));
      }
      for(let i=2;i<sequence.length;i+=5){
        scene.forks={};
        const original=frameAt(i*LENGTH-6);
        chooseFork(scene,1);
        const first=difference(original,tiles());
        scene.time+=.33;conditions(scene,true);
        const partial=tiles();
        if(!difference(original,partial))throw Error("Route never changed at fork "+i);
        chooseFork(scene,-1);
        const flipped=difference(partial,tiles());
        scene.time+=1;conditions(scene,true);
        signals.push([first,flipped,difference(original,tiles())]);
      }
      const terrain={bankside,arrow,boundaries:crossings.length,crests:crests.length,portals:portals.length,
        maxBlocks:Math.max(...crossings,...crests,...portals),forks:signals.length};
      if(signals.flat().some(n=>n>1))throw Error("A signal abruptly changed the scenery");
      for(const key of ["tree","pine","snowpine","cactus","agave","lifeWait0","pole"]){
        const sprite=shapes[key];
        const data=sprite.getContext("2d").getImageData(0,sprite.height-1,sprite.width,1).data;
        if(!data.some((v,i)=>i%4===3&&v>128))throw Error("Detached sprite base: "+key);
      }
      return {total,holes,leaks,changes,terrain,banks,seasons,passes,wheels,sites,footings,interiorLeaks,rainPixels,coverage,hulls,displaced,landlocked,barrier,targets:Object.keys(sights).length,
        marked:xs.length,expected:width*height};
    });
    for(const {distance,x,blue} of report.banks){
      assert(blue===0,"Water or sky visible under dry land at "+distance+" m, column "+x);
    }
    for(const count of report.seasons)assert(count<3000,"Sudden change across a season boundary");
    assert(report.sites>=7&&report.footings===4*report.sites,"Missing waterfront samples");
    assert(report.hulls>30 && report.landlocked===0 && report.displaced===0,"Invalid ferry waterline");
    for(const {type,dir,body,step} of report.passes){
      assert(body>3000&&step<body*.10,type+" panel discontinuity in direction "+dir);
    }
    for(const {i,base,motion,still} of report.wheels){
      assert(base>100&&motion>80&&still===0,"Missing pier or invalid wheel motion at "+i);
    }
    assert.equal(report.interiorLeaks,0,"Interior effects leaked into the panorama");
    assert(report.rainPixels>500,"Missing windscreen precipitation");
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
