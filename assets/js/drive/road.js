// Distances are metres. The road continues in both the map and the simulation.
export const LENGTH = 640;
export const vehicleWidth={car:1.93,taxi:1.93,van:1.81,bike:.86,convoy:2.72};
// Road position is signed, unlike the odometer. Keep repeating features in
// their normal range on the stretch of road behind the initial parking spot.
export const wrap = (n, period) => n - period * Math.floor(n / period);
// The car starts partway along the bay, with room to back out before Snowline.
export const sectorAt = d => d >= -120 && d < 0 ? 0 : Math.floor(d / LENGTH);
export const clamp = (n, lo=0, hi=1) => Math.max(lo, Math.min(hi, n));
export const mix = (a,b,t) => a+(b-a)*t;
export const ease = x => (x=clamp(x), x*x*(3-2*x));
export function hash(n) {
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

const spots = {
  bay: ['Sakura Bay','桜湾','water'],
  grove: ['Cedar Heights','杉の丘','forest'],
  pass: ['Kiri Pass','霧峠','mountain'],
  cape: ['Blue Cape','青い岬','water'],
  town: ['Lantern Street','灯町','city'],
  bridge: ['Moonrise Bridge','月見大橋','bridge'],
  port: ['Starboard Pier','星港','water'],
  field: ['Windmill Plain','風の原','fields'],
  lake: ['Mirror Lake','鏡湖','water'],
  ridge: ['Maple Ridge','紅葉坂','mountain'],
  village: ['Temple Lane','寺通り','forest'],
  city: ['East Station','東駅','city'],
  coast: ['Tideway','潮風街道','water'],
  garden: ['Blossom Hill','花見坂','fields'],
  dunes: ['Amber Dunes','砂の海','desert'],
  alpine: ['Snowline','雪の峰','snow'],
  island: ['Coral Coast','珊瑚浜','tropical'],
};
export const sequence = ['bay','grove',null,'town','bridge','port','field',null,'village','city','alpine','coast',null,'island','dunes','garden','village',null,'port','alpine'];
export const seasons=['spring','summer','autumn','winter'];
export const skies=['cycle','dawn','noon','dusk','night'];
export const weatherTypes=['auto','clear','rain','storm','fog','snow','dust'];

export function area(s, index) {
  const n=wrap(index,sequence.length);
  const high = s.forks[index]===1;
  const name=sequence[n] || (n%2===0 ? high?'pass':'cape' : high?'ridge':'lake');
  const [en,ja,kind]=spots[name];
  return {name,en,ja,kind};
}
export const nextFork = s => {
  const ix = sectorAt(s.distance)+1;
  return wrap(ix,5)===2 && ix*LENGTH-s.distance<235 ? ix : 0;
};
// Smooth horizontal centreline and elevation. Only camera-relative values reach the renderer.
export function centre(d) {
  return 16*Math.sin(d/70-.35)+7*Math.sin(d/37+.7)+31*Math.sin(d/161-1);
}
export function slope(d) {
  return (16/70)*Math.cos(d/70-.35)+(7/37)*Math.cos(d/37+.7)+(31/161)*Math.cos(d/161-1);
}
export function height(d) { return 2.35*Math.sin(d/61)+1.3*Math.sin(d/37+1)+5.5*Math.sin(d/154+2); }
export function incline(d) {
  return (2.35/61)*Math.cos(d/61)+(1.3/37)*Math.cos(d/37+1)+(5.5/154)*Math.cos(d/154+2);
}
export function tunnel(d) {
  const n=wrap(Math.floor(d/LENGTH),5), t=wrap(d,LENGTH);
  return (n===1 && t>=157 && t<305) || (n===3 && t>=15 && t<115);
}
// Entrance and exit exposure change over the last few metres. The gate
// itself is still an exact boundary for rain, headlamps and road markings.
export function tunnelShade(d) {
  const n=wrap(Math.floor(d/LENGTH),5), t=wrap(d,LENGTH);
  if(n!==1 && n!==3)return 0;
  const a=n===1?157:15, b=n===1?305:115;
  return ease((t-a+5)/12)*ease((b-t+3)/18);
}
export function seasonAt(s,d){
  return s.seasonMode==='auto'?seasons[wrap(Math.floor((d+320)/1880),seasons.length)]:s.seasonMode;
}
export function warAt(s,d){
  const phase=wrap(d+280,9690);
  return s.warMode==='auto'?ease((phase-3660)/300)*ease((5400-phase)/300):Number(s.warMode==='war');
}
// The unselected branch peels away from the chosen through-road.
export function branchAt(s,d){
  const ix=sectorAt(d),along=wrap(d,LENGTH);
  return wrap(ix,5)===2&&along<93?(s.forks[ix]===1?-1:1)*along*.47:null;
}
const weatherChannels=["storm","rain","fog","snow","dust"];
// A newly loaded location starts at its own climate. During play, interpolate
// from the actual in-between values, even if the driver changes weather twice.
function weatherFront(s,target,live) {
  const rain=target==="storm"?1:target==="rain"?.76:0;
  const frost=Number(s.season==="winter"||s.area.kind==="snow"||target==="snow");
  const wet=Math.max(rain,frost*.75);
  if(live && (s.weather!==target||s.frostTarget!==frost)){
    s.transition={at:s.time,seconds:s.weatherMode==="auto"?9:5,
      rain:s.rain,storm:s.storm,fog:s.fog,snow:s.snow,dust:s.dust,frost:s.frost,wet:s.wet};
  }
  if(!live)s.transition=null;
  s.weather=target;s.frostTarget=frost;
  const prev=s.transition;
  const elapsed=prev?s.time-prev.at:0;
  const blend=prev?ease(elapsed/prev.seconds):1;
  for(const key of weatherChannels){
    const level=key==="rain"?rain:Number(target===key);
    s[key]=prev?mix(prev[key],level,blend):level;
  }
  s.frost=prev?mix(prev.frost,frost,ease(elapsed/(prev.seconds+3))):frost;
  // The road retains a sheen after precipitation has stopped.
  const drying=prev&&prev.wet>wet;
  const t=prev?ease(elapsed/(prev.seconds+(drying?12:0))):1;
  s.wet=prev?mix(prev.wet,wet,t):wet;
  if(prev&&elapsed>=prev.seconds+(drying?12:3))s.transition=null;
}
export function conditions(s,live=false) {
  const d=s.distance;
  s.index=sectorAt(d);
  s.area=area(s,s.index);
  s.inside=tunnel(d);
  s.shadeTunnel=tunnelShade(d);
  // One continuous sky, from late afternoon through dawn. No timer or finish line.
  const hour=[-1,6.1,12.2,17.6,23.6][skies.indexOf(s.skyMode)];
  s.hour=hour>=0?hour:wrap(17.35+d/357+s.time/1500,24);
  const sun=Math.sin((s.hour-6)*Math.PI/12);
  s.night=ease((.06-sun)*2.75);
  s.dusk=ease(1-Math.abs(sun-.055)*1.85);
  s.season=seasonAt(s,d);
  s.war=warAt(s,d);
  const front=wrap(Math.floor(d/520),12);
  const climate=s.area.kind;
  let wx=['clear','fog','clear','rain','storm','clear','fog','clear','clear','rain','snow','clear'][front];
  if(climate==='desert')wx='dust';
  if(climate==='snow'||(s.season==='winter'&&['rain','storm'].includes(wx)))wx='snow';
  weatherFront(s,s.weatherMode==='auto'?wx:s.weatherMode,live);
  s.lights=s.lightMode===0 ? s.inside || s.night>.16 || s.rain>.6 : s.lightMode===1;
}
export function createDrive() {
  const s={
    x:-1.42, yaw:0, steer:0, time:0, running:false, distance:0, travelled:0, v:0, speed:0,
    engine:0, rpm:0, gear:1, auto:true, throttle:0, brake:false, shift:0, cruise:0,
    charm:0, swing:0, swingSpeed:0, lighter:0, heat:0, horn:false, indicator:0,
    weatherMode:'auto',skyMode:'cycle',seasonMode:'auto',warMode:'auto',
    lightMode:0, wiperMode:0, wipe:0, wiper:0, wet:0, hit:0, offroad:false,
    mirrorDim:false, ac:false, fan:0, eject:0, discOut:false, windowOpen:0, windowTarget:0, locked:false,
    fuel:.87, temp:.06, startAge:-1, steeringAssist:true, stick:null, prevGear:1,
    forks:{}, traffic:[], trafficId:1, nextCar:94, trafficMode:"normal", scenicIndex:null,
    reducedMotion:false, gamepad:true, postcards:true, spark:0, birds:0, flash:0, bump:0
  };
  conditions(s);
  return s;
}
const ratios=[0,137,84,59,45,35]; // clutch locked RPM per km/h
export function shift(s,gear,emit,manual=true) {
  if(!Number.isInteger(gear)||gear<-1||gear>5)return;
  if(gear===s.gear && !s.auto) return;
  if((gear<0 && s.v>0.65)||(gear>0 && s.v<-.65)) return emit('stop');
  if(s.speed*(gear===-1?155:ratios[gear])>7300) return emit('overrev');
  if(manual) s.auto=false;
  s.prevGear=s.gear;
  s.gear=gear;
  s.shift=.24;
  emit('shift');
}
// Extra paved width beyond the left edge at x = -3.55 m. Keep the
// geometry fixed when weather or wartime props change during a manoeuvre.
export function pulloutWidth(s,d) {
  const ix=sectorAt(d), at=d-ix*LENGTH;
  if(at<115 || at>600)return 0;
  const kind=area(s,ix).kind;
  if(kind==="bridge"||kind==="mountain"||kind==="city"||kind==="snow")return 0;
  // Leave room for tunnel portals, the fork mouth and both tapers.
  const zone=wrap(ix,5);
  const start=zone===1?326:zone===3?144:zone===2?125:205;
  const end=zone===1?575:start+347;
  return 3.25*ease((at-start)/23)*ease((end-at)/32);
}

// Fixed sites clear of the portals, turnout tapers, junctions and landmarks.
// In each permitted interval choose a flat, comparatively straight approach.
const gateSites=new Map();
function checkpointSite(s) {
  if(s.warMode==="peace")return null;
  const auto=s.warMode==="auto";
  const block=auto?Math.floor((s.distance+280)/9690):Math.floor((s.distance+240)/(2*LENGTH));
  const key=block*2+Number(auto);
  if(gateSites.has(key))return gateSites.get(key);
  const middle=block*9690+4220;
  const start=auto?Math.floor(middle/LENGTH)-1:block*2;
  let best=Infinity,site=null;
  for(let i=start;i<=start+(auto?2:1);i++){
    const kind=area(s,i).kind;
    if(kind==="bridge" || kind==="city")continue;
    const [lo,hi]=[[98,165],[80,114],[515,586],[537,596],[98,165]][wrap(i,5)];
    for(let x=lo;x<=hi;x+=4) {
      const d=i*LENGTH+x;
      if(auto && (warAt(s,d-90)<.7 || warAt(s,d+40)<.7))continue;
      const score=2*Math.abs(incline(d))+Math.abs(incline(d+16)-incline(d-16))+
        .3*Math.abs(slope(d+15)-slope(d-15))+(auto?Math.abs(d-middle)*.0001:0);
      if(score<best){site=d;best=score;}
    }
    if(!auto && site!==null)break;
  }
  if(gateSites.size>=32)gateSites.delete(gateSites.keys().next().value);
  gateSites.set(key,site);
  return site;
}

export function checkpointAt(s) {
  const d=checkpointSite(s), gap=d-s.distance;
  if(d===null || gap>238 || gap< -85)return null;
  const gate=s.checkpoint;
  if(gate?.d===d && Math.abs(gate.last-s.distance)<10)return gate;
  // A jump or a save restored practically under the arm must not lower it
  // through the car. A stopped car at the inspection line can check again.
  const passed=gap<4 || (s.v>0 && gap<8+s.v*s.v/14.4);
  return {d,lift:1,remaining:passed?0:3,phase:passed?"cleared":"approach"};
}

function updateCheckpoint(s,dt,emit) {
  const gate=s.checkpoint=checkpointAt(s);
  if(!gate)return null;
  gate.last=s.distance;
  const gap=gate.d-s.distance;
  if(gate.phase==="open" && gap<0)gate.phase="cleared";
  if(gate.phase==="open" || gate.phase==="cleared")return gate;
  if(s.running && s.v>.15 && gap<Math.max(135,s.v*s.v/6+12) && !gate.warned){
    gate.warned=true;
    emit("checkpoint");
  }
  if(gate.phase==="approach"){
    // Leave the arm up for vehicles ahead. Only our lane is inspected.
    const clear=!s.traffic.some(c=>(c.dir??c.v)>=0 && c.d>s.distance && c.d<gate.d+8);
    gate.lift=clamp(gate.lift+(gap<74 && clear?-1:1)*dt*1.25);
    if(s.running && !gate.lift && gap<=9 && Math.abs(s.v)<.1 && s.gear!==-1){
      gate.phase="checking";
      emit("checking");
    }
  } else if(gap>10 || s.gear===-1){
    gate.phase="approach";
    gate.remaining=3;
  } else if(s.running) {
    gate.remaining=gate.remaining<dt+1e-7?0:gate.remaining-dt;
    gate.lift=ease(1-gate.remaining/.8);
    if(!gate.remaining){gate.phase="open";emit("release");}
  }
  return gate;
}

function stopAtArm(s,gate,cruising,dt) {
  if(!gate || gate.phase==="open" || gate.phase==="cleared" || s.v<0)return;
  const room=Math.max(0,gate.d-s.distance-8);
  // The cruise controller brakes first. A firmer final limit also protects a
  // manual driver who stays on the accelerator right up to the checkpoint.
  const decel=cruising?4.5:7.2;
  const limit=gate.phase==="checking" || room<.05?0:Math.max(0,Math.sqrt(2*decel*room)-decel*dt*.5);
  if(s.v>=limit){s.v=limit;s.brake=true;}
}

// Vehicle centres use the same road coordinates and widths as both views.
const laneCentre=1.74, driverHalf=.91, bayLine=-4.99;
const half=c=>(vehicleWidth[c.type] || vehicleWidth.car)*.5;
const lengthGap=c=>c.type==="convoy"?5.8:c.type==="bike"?3.4:4.65;

// Reserve the entire path, including the rear overhang and a final 40 m
// for merging from a stop. Require clearance on both sides of the vehicle.
function turnout(s,c) {
  const span=92+5*c.v;
  if(c.v<4 || c.v>21 || bayLine+half(c)>-3.6)return false;
  for(let d=c.d-5;d<=c.d+span+5;d+=4) {
    if(warAt(s,d)>.05 || pulloutWidth(s,d)<-bayLine+half(c)+.26-3.55)return false;
  }
  c.end=c.d+span;
  return true;
}

function cruiseTarget(s,gate) {
  let target=s.cruise/3.6;
  if(gate && gate.phase==="approach"){
    target=Math.min(target,Math.sqrt(6.4*Math.max(0,gate.d-s.distance-8)));
  }
  for(const c of s.traffic) {
    const gap=c.d-s.distance;
    if(gap<=0 || Math.abs(c.x-s.x)>=half(c)+driverHalf+.13)continue;
    // Keep following until there is actual side clearance, including when
    // a car is signalling. Allow more stopping distance in poor visibility.
    const headway=lengthGap(c)+3+s.v*(1.16+.45*s.wet+.3*s.fog);
    const safe=Math.max(0,c.v);
    const room=Math.max(0,gap-lengthGap(c)-1);
    target=Math.min(target,safe+.3*(gap-headway),Math.sqrt(safe*safe+2*(5.6-s.wet)*room));
  }
  return Math.max(0,target)*3.6;
}

function spawnTraffic(s) {
  const density=s.trafficMode==="busy"?.63:s.trafficMode==="quiet"?1.72:1.12;
  if(s.nextCar>s.distance+750&&Number.isFinite(s.nextCar))s.nextCar=s.distance+280;
  while(s.distance+285>s.nextCar) {
    const k=s.trafficId, same=k===1 || (k%3===0 && hash(k*36)>=.42);
    if(s.checkpoint && Math.abs(s.nextCar-s.checkpoint.d)<18)s.nextCar=s.checkpoint.d+29;
    // A vehicle already at the entry point may have caught up with another.
    if(s.traffic.some(c=>((c.dir??c.v)>=0)===same && Math.abs(c.d-s.nextCar)<39)){
      s.nextCar+=42;
      continue;
    }
    s.trafficId++;
    const type=s.war>.55&&hash(k*21)<.68?"convoy":
      same?(k===1?"car":["car","taxi","bike","van"][wrap(k,4)]):
        ["taxi","van","car","bike","van"][wrap(k,5)];
    const speed=same?(k===1?10:14+hash(k*11)*5):-12-hash(k*7)*8;
    s.traffic.push({d:s.nextCar,x:same?-laneCentre:laneCentre,v:speed,type,giveWay:0});
    s.nextCar+=(102+hash(k*5)*156)*density;
  }
  s.traffic=s.traffic.filter(c=>c.d>s.distance-105 && c.d<s.distance+750);
}

function requestPass(s,dt,emit) {
  let lead;
  const press=s.horn && !s.hornHeld;
  s.hornHeld=s.horn;
  for(const c of s.traffic) {
    if(c.giveWay)return;
    if((c.dir??c.v)>=0 && c.d>s.distance && (!lead||c.d<lead.d))lead=c;
  }
  if(!lead || s.v<3 || Math.abs(s.x-lead.x)>1.5)return;
  const z=lead.d-s.distance, closing=s.v-lead.v;
  if(z<lengthGap(lead)+2 || z>Math.min(65,18+s.v*2.55) || closing<-.95) {
    lead.follow=0;
    return;
  }
  // A horn tap belongs only to the nearest vehicle. Holding it cannot
  // request a second pass when a new vehicle enters the same stretch.
  if(press)lead.request=s.time+4;
  const steady=s.cruise/3.6>lead.v+1.5 && Math.abs(closing)<2.8;
  lead.follow=steady?(lead.follow||0)+dt:0;
  if(!(lead.request>s.time || lead.follow>4.2+4.5*s.wet))return;
  if(z<lengthGap(lead)+3+Math.max(0,closing)*2.6 || lead.checkAt>s.time)return;
  lead.checkAt=s.time+.4;
  if(!turnout(s,lead))return;
  Object.assign(lead,{giveWay:"signal",age:0,follow:0,request:0});
  emit('yield');
}

function yieldLine(s,c,dt) {
  if(!c.giveWay)return -laneCentre;
  c.age+=dt;
  const z=c.d-s.distance;
  const clear=z< -Math.max(8,lengthGap(c)+3);
  const backingOff=z>8+Math.max(0,s.v-c.v)*2 && (z>48 || s.v<c.v-2 || c.age>11);
  const mergeSafe=(clear||backingOff) && !s.traffic.some(o=>o!==c && (o.dir??o.v)>=0 &&
    Math.abs(o.d-c.d)<6.5+Math.max(0,o.v-c.v));
  if(c.giveWay==="signal" && c.age>=1)c.giveWay="pull";
  if(c.giveWay==="pull" && mergeSafe) {
    c.giveWay="merge";
    c.age=0;
  }
  if(c.giveWay==="signal"){c.indicator=-1;return -laneCentre;}
  if(c.giveWay==="merge"){
    if(!mergeSafe){c.giveWay="pull";c.age=0;}
    else {
      c.indicator=1;
      if(Math.abs(c.x+laneCentre)<.035){c.giveWay=0;c.indicator=0;c.checkAt=s.time+6;}
      if(c.age>.85||!c.giveWay)return -laneCentre;
    }
  }
  if(c.giveWay==="pull")c.indicator=Math.abs(c.x-bayLine)>.07?-1:0;
  return bayLine;
}

function traffic(s,dt,emit) {
  if(s.trafficMode==="empty"){s.traffic.length=0;s.nextCar=s.distance+95;return;}
  spawnTraffic(s);
  requestPass(s,dt,emit);

  for(const c of s.traffic) {
    c.dir??=c.v<0?-1:1;
    c.pace??=Math.abs(c.v);
    c.indicator=0;
    const z=c.d-s.distance, oncoming=c.dir<0;
    let speed=c.pace, line=laneCentre;
    if(!oncoming){
      line=yieldLine(s,c,dt);
      if(c.giveWay==="pull") {
        // Take off speed gently as the wheels enter the bay. The queue
        // controller below can still brake harder for a real obstruction.
        const roll=Math.max(7.2,c.v-2.25*dt);
        speed=Math.min(roll,speed,Math.max(0,(c.end-c.d-40)*.35));
      }
      if(c.giveWay==="merge")speed=Math.min(6.5,speed);
    } else if(z>-9 && z<Math.max(48,2.7*(s.v-c.v))) {
      const need=s.x+driverHalf+half(c)+.38;
      if(need>line){
        line=Math.min(need,3.43-half(c));
        if(line<need-.12 && z>0)speed=Math.min(speed,Math.max(0,(z-8)*.4));
      }
    }
    // A limited sideways speed avoids snapping at the edge of a tunnel or
    // as the player crosses the centre line near an approaching vehicle.
    const rate=Math.min(oncoming?1.25:1.07,Math.abs(c.v)*.21);
    c.dx=mix(c.dx||0,clamp((line-c.x)*2.2,-rate,rate),dt*7);
    const x=c.x+c.dx*dt;
    if(Math.abs(z)>lengthGap(c)+.5 || Math.abs(x-s.x)>driverHalf+half(c)+.06 ||
      Math.abs(x-s.x)>Math.abs(c.x-s.x))c.x=x;

    // Follow the nearest vehicle travelling in the same direction, including
    // cars queued behind a driver who is yielding. Never run through a queue.
    let gap=Infinity, ahead=0;
    if(!oncoming && s.checkpoint?.lift<1 && c.d<s.checkpoint.d)gap=s.checkpoint.d-c.d;
    for(const o of s.traffic) {
      const distance=(o.d-c.d)*c.dir;
      if(distance>0 && distance<gap && (o.dir??(o.v<0?-1:1))===c.dir){
        gap=distance;
        ahead=Math.abs(o.v);
      }
    }
    const playerGap=-z*c.dir;
    if(playerGap>0 && playerGap<gap && Math.abs(c.x-s.x)<driverHalf+half(c)+.12) {
      gap=playerGap;
      ahead=Math.max(0,s.v*c.dir);
    }
    const old=Math.abs(c.v);
    speed=Math.min(speed,Math.max(0,ahead+(gap-7-old*(1.1+s.wet*.4))*.46));
    // Settle the queue behind a stationary car instead of creeping through
    // the whole inspection with the brake lights flickering.
    if(!oncoming && s.checkpoint?.phase==="checking" && !ahead && gap<14+2*s.wet)speed=0;
    if(speed<.25)speed=0;
    const v=old+clamp(speed-old,-dt*(6.5-s.wet),dt*1.8);
    const actual=Math.min(v,Math.max(0,(gap-6.6)/dt));
    c.brake=actual<old-dt*.32 || (actual<.5 && speed<.5);
    c.v=actual*c.dir;
    c.d+=c.v*dt;
  }
}

// A stationary obstruction, a sudden cut-in or a manual approach can exceed
// the normal braking model. Resolve contact before the bodies trade places.
function avoidContact(s,dt,emit) {
  const dir=Math.sign(s.v);
  for(const c of s.traffic) {
    const gap=(c.d-s.distance)*dir;
    if(gap<=0 || Math.abs(c.x-s.x)>=half(c)+driverHalf)continue;
    const limit=Math.max(0,(gap-lengthGap(c))/dt)+Math.max(0,c.v*dir);
    if(Math.abs(s.v)<=limit)continue;
    if(!s.hit && !s.cruise && Math.abs(s.v-c.v)>1.4) {
      s.hit=.68;
      emit('hit');
    }
    s.v=dir*limit;
    s.brake=true;
  }
}
export function step(s,keys,dt,emit) {
  s.time+=dt;
  s.windowOpen=clamp(s.windowOpen+clamp(s.windowTarget-s.windowOpen,-dt,dt));
  s.temp=mix(s.temp,s.running?.46+.085*s.throttle:.05,dt*.045);
  if(s.running) {
    s.startAge+=dt;
    s.fuel-=dt*(.000018+s.throttle*.00048);
    if(s.fuel<.025){s.fuel=.95;emit('fuel');}
  }
  s.eject=clamp(s.eject+(s.discOut?3:-3)*dt);
  s.hit=Math.max(0,s.hit-dt);
  s.birds=Math.max(0,s.birds-dt);
  s.flash=Math.max(0,s.flash-3*dt);
  s.spark=Math.max(0,s.spark-dt);
  if(s.heat>0) {
    const h=s.heat;
    s.heat=Math.max(0,s.heat-dt);
    if(h>4.6 && s.heat<=4.6) { s.spark=4.6; emit('pop'); }
    s.lighter=clamp((7.2-s.heat)/2.6)*clamp(s.heat*1.2);
  } else s.lighter=0;
  const steerTarget=keys.wheel??((Number(!!keys.right)-Number(!!keys.left))||keys.axis||0);
  const prev=s.steer;
  s.steer+=clamp(steerTarget-s.steer,-dt*2.8,dt*2.8);
  if(Math.abs(s.steer)<.001)s.steer=0;
  s.swingSpeed+=(-s.swing*17-2.7*s.swingSpeed+.18*Math.cos(s.time*2.3))*dt+(s.steer-prev)*1.05;
  s.swing=clamp(s.swing+s.swingSpeed*dt,-.62,.62);
  s.shift=Math.max(0,s.shift-dt);
  const pedal=keys.gas?1:clamp(keys.throttle||0),foot=keys.brake?1:clamp(keys.stop||0);
  if(foot>.02)s.cruise=0;
  const gate=updateCheckpoint(s,dt,emit);
  const holding=gate?.phase==="checking";
  const cruising=s.cruise && !pedal;
  const error=cruising?cruiseTarget(s,gate)-s.speed:0;
  const braking=holding?1:foot||(cruising?clamp((-error-1)/16):0);
  s.brake=braking>.05;
  const demand=foot||holding?0:pedal||(cruising?clamp(error*.22+.23):0);
  s.throttle=mix(s.throttle,s.running?demand:0,dt*(demand?5:8));
  if(s.running) {
    s.engine=Math.min(1,s.engine+dt*2.8);
    if(s.auto && !s.shift && !s.stick) {
      if(s.gear<1) shift(s,1,emit,false);
      else if(s.gear<5 && s.speed>[0,31,54,80,109][s.gear]) shift(s,s.gear+1,emit,false);
      else if(s.gear>1 && s.speed<[0,0,20,40,64,93][s.gear]) shift(s,s.gear-1,emit,false);
    }
    const rev=Math.abs(s.v)*3.6*(s.gear===-1?155:ratios[s.gear]);
    const clutch=s.gear===0||s.shift>0||!!s.stick;
    const rpm=clutch?800+5450*s.throttle:Math.max(805+9*Math.cos(s.time*11)+s.throttle*980,rev);
    s.rpm=mix(s.rpm,Math.min(6900,rpm)*s.engine,dt*9);
    const drive=clutch?0:s.throttle*s.engine*clamp((6760-rev)/580);
    const thrust=(s.gear===-1?-3.6:[0,5.9,4.65,3.9,3.24,2.78][s.gear])*drive;
    const drag=.27+.00152*s.v*s.v+(s.offroad?Math.abs(s.v)*.35:0)+(!clutch?.35:0)*(1-s.throttle);
    const brake=drag+braking*(9.6-s.wet*2.8);
    const force=thrust-incline(s.distance)*7*clamp(Math.abs(s.v));
    const v=s.v+force*dt;
    s.v=Math.sign(v)*Math.max(0,Math.abs(v)-brake*dt);
    if (s.gear===-1)s.v=Math.max(s.v,-7);
  }
  if(s.running){
    stopAtArm(s,gate,cruising,dt);
    avoidContact(s,dt,emit);
  }
  s.speed=Math.abs(s.v)*3.6;
  const ds=s.v*dt, d=s.distance;
  // A little caster and road-following assistance keep the wheel usable on a keyboard.
  const curve=(slope(d+2)-slope(d-2))/4;
  const grip=1-.22*s.wet;
  const steering=.47/(1+s.speed*.012);
  const assist=s.steeringAssist && Math.abs(s.steer)<.08 && s.v>0;
  const drift=curve*s.speed*s.speed*.00041;
  const guided=assist && s.cruise;
  const lane=-1.48;
  const target=steering*s.steer*grip+(guided?drift:0)+(assist?clamp((lane-s.x)*.050,-.106,.106):0);
  s.yaw+=(target-s.yaw)*dt*(4+grip*2.5);
  const oldX=s.x;
  s.x+=ds*(s.yaw-drift);
  for(const c of s.traffic) {
    if(Math.abs(c.d-(d+ds))<lengthGap(c)+.25 && Math.abs(c.x-s.x)<half(c)+driverHalf &&
      Math.abs(c.x-s.x)<Math.abs(c.x-oldX))s.x=oldX;
  }
  s.offroad=Math.abs(s.x)>3.22;
  if(Math.abs(s.x)>3.86) {
    s.x=clamp(s.x,-3.86,3.86);
    s.yaw*=.55;
    if(!s.hit && s.speed>30) {s.hit=.6; s.v*=.67; s.cruise=0; emit('edge');}
  }
  s.distance=d+ds;
  s.travelled+=Math.abs(ds);
  s.bump=mix(s.bump,s.reducedMotion?0:s.brake && s.speed>2?2:-s.throttle,dt*4);
  const region=s.index;
  if(s.scenicIndex!==null && sectorAt(s.distance)!==s.scenicIndex){
    Object.assign(s,{scenicIndex:null,skyMode:"cycle",seasonMode:"auto",warMode:"auto",weatherMode:"auto"});
  }
  conditions(s,true);
  if(region!==s.index) {
    s.indicator=0;
    if(s.index>region)emit('area');
    delete s.forks[s.index+(s.index>region?-10:10)];
  }
  const fork=nextFork(s);
  if(fork && !s.forks[fork]){s.forks[fork]=-1;s.indicator=-1;emit('fork');}
  const wants=s.wiperMode===0?s.rain+s.snow>.13:s.wiperMode===1;
  if(s.wipe || wants) {
    s.wipe+=dt*(.74+s.rain*.36);
    if(s.wipe>=1)s.wipe=wants?s.wipe-1:0;
  }
  s.wiper=.5-.5*Math.cos(2*Math.PI*s.wipe);
  if(s.running)traffic(s,dt,emit);
}
