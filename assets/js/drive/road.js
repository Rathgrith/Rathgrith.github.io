// Distances are metres. The road continues in both the map and the simulation.
export const LENGTH = 640;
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
export function conditions(s) {
  const d=s.distance;
  s.index=sectorAt(d);
  s.area=area(s,s.index);
  s.inside=tunnel(d);
  // One continuous sky, from late afternoon through dawn. No timer or finish line.
  const hour=[-1,6.1,12.2,17.6,23.6][skies.indexOf(s.skyMode)];
  s.hour=hour>=0?hour:wrap(17.35+d/357+s.time/1500,24);
  const sun=Math.sin((s.hour-6)*Math.PI/12);
  s.night=ease((.06-sun)*2.75);
  s.dusk=ease(1-Math.abs(sun-.055)*1.85);
  s.season=s.seasonMode==='auto'?seasons[wrap(Math.floor((d+320)/1880),seasons.length)]:s.seasonMode;
  const phase=wrap(d+280,9690);
  s.war=s.warMode==='auto'?ease((phase-3660)/300)*ease((5400-phase)/300):Number(s.warMode==='war');
  const front=wrap(Math.floor(d/520),12), offset=wrap(d,520);
  const climate=s.area.kind;
  let wx=['clear','fog','clear','rain','storm','clear','fog','clear','clear','rain','snow','clear'][front];
  if(climate==='desert')wx='dust';
  if(climate==='snow'||(s.season==='winter'&&['rain','storm'].includes(wx)))wx='snow';
  s.weather=s.weatherMode==='auto'?wx:s.weatherMode;
  const intensity=s.weatherMode==='auto'?.18+.82*ease(Math.min(offset,520-offset)/126):1;
  s.storm=s.weather==='storm'?intensity:0;
  s.rain=s.weather==='rain'?intensity*.76:s.storm;
  s.fog=s.weather==='fog'?intensity:0;
  s.dust=s.weather==='dust'?intensity:0;
  s.snow=s.weather==='snow'?intensity:0;
  s.frost=Math.max(s.snow,Number(s.season==='winter'||climate==='snow'));
  s.wet=Math.max(s.rain,s.frost*.75);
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
    forks:{}, traffic:[], trafficId:1, nextCar:94, spark:0, birds:0, flash:0, bump:0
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
// Match a slower car in our lane while retaining the driver's selected speed.
// The target is the lead car's speed plus a small fraction of the excess gap.
// Metres and m/s here, km/h at the pedals and dashboard.
function cruiseTarget(s) {
  let target=s.cruise/3.6;
  const headway=8+1.25*s.v;
  for(const car of s.traffic) {
    const gap=car.d-s.distance;
    if(gap<=0 || car.v<0 || Math.abs(car.x-s.x)>1.79)continue;
    target=Math.min(target,car.v+(gap-headway)*.28);
  }
  return Math.max(0,target)*3.6;
}
function traffic(s,dt,emit) {
  while(s.distance+285>s.nextCar) {
    const k=s.trafficId++;
    const nearby=hash(k*36)<.42;
    const same=k===1 || (k%3===0 && !nearby);
    s.traffic.push({d:s.nextCar, x:same?-1.57:1.57, v:same?9+hash(k*11)*5:-12-hash(k*7)*8, type:same?(k%2?'car':'taxi'):'van',giveWay:0});
    s.nextCar+=102+hash(k*5)*156;
  }
  s.traffic=s.traffic.filter(c=>c.d>s.distance-68 && c.d<s.distance+750);
  for(const c of s.traffic) {
    // A car we passed can catch up again when we slow for the next vehicle.
    const behind=s.distance-c.d;
    const trailing=c.v>0 && behind>0 && s.v>=0 && Math.abs(c.x-s.x)<1.8;
    c.d+=(trailing?clamp(s.v+(behind-12)*.35,0,c.v):c.v)*dt;
    const z=c.d-s.distance;
    // Faster drivers can ask to pass. A slower car also makes room after a
    // stretch of steady following, so one truck can't set the pace forever.
    const following=s.cruise/3.6>c.v+1 && z>5 && z<32 && Math.abs(s.v-c.v)<1.5;
    c.follow=following && !c.giveWay ? (c.follow||0)+dt : 0;
    if((s.horn||c.follow>12) && z>3 && z<75 && c.v>0 && !c.giveWay) {
      c.giveWay=7;
      emit('yield');
    }
    // Don't merge back across a car still passing on the right.
    if(c.giveWay && (z < -7 || z > 32))c.giveWay=Math.max(c.giveWay-dt,0);
    c.x=mix(c.x,c.v>0?c.giveWay>0?-3.23:-1.57:1.57,dt*1.4);
    if(!c.passed && !s.hit && z>0 && z<4.8 && Math.abs(c.x-s.x)<1.64) {
      c.passed=true;
      s.hit=.68;
      s.v=c.v>0?Math.min(s.v*.51,c.v*.78):s.v*.18;
      s.x+=s.x>c.x?.32:-.32;
      s.cruise=0;
      emit('hit');
    }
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
  const steerTarget=keys.wheel??(Number(!!keys.right)-Number(!!keys.left));
  const prev=s.steer;
  s.steer+=clamp(steerTarget-s.steer,-dt*2.8,dt*2.8);
  if(Math.abs(s.steer)<.001)s.steer=0;
  s.swingSpeed+=(-s.swing*17-2.7*s.swingSpeed+.18*Math.cos(s.time*2.3))*dt+(s.steer-prev)*1.05;
  s.swing=clamp(s.swing+s.swingSpeed*dt,-.62,.62);
  s.shift=Math.max(0,s.shift-dt);
  if(keys.brake)s.cruise=0;
  const cruising=s.cruise && !keys.gas;
  const error=cruising?cruiseTarget(s)-s.speed:0;
  const braking=keys.brake?1:cruising?clamp((-error-1)/16):0;
  s.brake=braking>.05;
  const demand=keys.gas?1:cruising?clamp(error*.22+.23):0;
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
  s.speed=Math.abs(s.v)*3.6;
  const ds=s.v*dt, d=s.distance;
  // A little caster and road-following assistance keep the wheel usable on a keyboard.
  const curve=(slope(d+2)-slope(d-2))/4;
  const grip=1-.22*s.wet;
  const steering=.47/(1+s.speed*.012);
  const assist=s.steeringAssist && Math.abs(s.steer)<.08 && s.v>0;
  const drift=curve*s.speed*s.speed*.00041;
  const guided=assist && s.cruise;
  const passing=guided && s.traffic.some(c=>c.giveWay && c.d>d-7 && c.d<d+75);
  const lane=passing?-1.08:-1.48;
  const target=steering*s.steer*grip+(guided?drift:0)+(assist?clamp((lane-s.x)*.050,-.106,.106):0);
  s.yaw+=(target-s.yaw)*dt*(4+grip*2.5);
  s.x+=ds*(s.yaw-drift);
  s.offroad=Math.abs(s.x)>3.22;
  if(Math.abs(s.x)>3.86) {
    s.x=clamp(s.x,-3.86,3.86);
    s.yaw*=.55;
    if(!s.hit && s.speed>30) {s.hit=.6; s.v*=.67; s.cruise=0; emit('edge');}
  }
  s.distance=d+ds;
  s.travelled+=Math.abs(ds);
  s.bump=mix(s.bump,s.brake && s.speed>2?2:-s.throttle,dt*4);
  const region=s.index;
  conditions(s);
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
    if(s.wipe>=1) s.wipe=0;
  }
  s.wiper=.5-.5*Math.cos(2*Math.PI*s.wipe);
  if(s.running)traffic(s,dt,emit);
}
