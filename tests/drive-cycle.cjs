const assert = require("node:assert/strict");
const { createDrive, conditions, checkpointAt, LENGTH, step, warAt, wrap } = require("../assets/js/drive/road.js");
const { cycle, drives, relocate, scenicDrive } = require("../assets/js/drive/journey.js");
const tick = s => step(s, {}, 1/60, () => {});
const clockDelta = (a,b) => wrap(b-a+12,24)-12;
const ambience = s => [s.hour,s.night,s.dusk,s.war];

function compareAuto(s) {
  const ordinary = {...s};
  conditions(ordinary);
  assert.deepEqual(ambience(s),ambience(ordinary));
}

// Computing a checkpoint while the scenery still looks peaceful must
// not cache an empty site for the rest of the journey.
const field = createDrive();
Object.assign(field,{distance:3800,warMode:"peace"});
conditions(field);
cycle(field);
assert.equal(warAt(field,3900),0);
const gate = checkpointAt(field);
for(let i=0;i<270;i++)tick(field);
assert(Math.abs(field.war-.5)<1e-6);
assert.equal(field.war,warAt(field,3900));
for(let i=0;i<300;i++)tick(field);
assert.equal(field.war,1);
assert(gate && gate.d===checkpointAt(field)?.d);

for(let i=0;i<drives.length;i++){
  const s=createDrive();
  scenicDrive(s,i);
  s.distance=(s.index+1)*LENGTH-.01;
  s.v=12;
  conditions(s);
  const start=ambience(s);
  tick(s);
  assert.equal(s.scenicIndex,null);
  assert.equal(s.skyMode,"cycle");
  assert.equal(s.warMode,"auto");
  assert.deepEqual(ambience(s),start,drives[i][1]);
  let travel=0;
  for(let j=0;j<1200;j++){
    const before=ambience(s);
    tick(s);
    const delta=clockDelta(before[0],s.hour);
    assert(Math.abs(delta)<.02 && Math.abs(s.night-before[1])<.03);
    assert(Math.abs(s.war-before[3])<.01);
    travel+=Math.abs(delta);
  }
  // The two night presets cross midnight heading forward.
  if(start[0]===23.6)assert(travel<4 && s.hour<4);
  compareAuto(s);
}

const s=createDrive();
Object.assign(s,{skyMode:"night",warMode:"war"});
conditions(s);
const start=ambience(s);
cycle(s);
assert.deepEqual(ambience(s),start);
for(let i=0;i<120;i++)tick(s);
const mid=ambience(s);
cycle(s);
assert.deepEqual(ambience(s),mid);
s.skyMode="noon";
conditions(s,true);
assert.equal(s.hour,12.2);
assert.equal(s.war,mid[3]);
cycle(s);
relocate(s,"town");
compareAuto(s);
assert.equal(s.war,0);
console.log("Cycle passed: six scenic exits, midnight, fixed sky, war, checkpoint and map jump.");

// Seasons are a spatial gradient in auto mode. The profile is reversible
// and visual changes can also be interrupted while the car is parked.
const {plantingAt,seasonWeights,seasons,shoreExtension,tunnel,area,sectorStart,groundBlend}=require("../assets/js/drive/road.js");
const trip=createDrive();
trip.weatherMode="clear";
const sample=()=>[...seasons.map(k=>trip.seasonal[k]),trip.frost,trip.wet];
const close=(a,b,tolerance)=>a.forEach((v,i)=>{
  assert(Number.isFinite(v)&&v>=0&&v<=1);
  assert(Math.abs(v-b[i])<tolerance,"Discontinuity at "+trip.distance);
});
for(const d of [-320,1560,3440,5320,7200,12160,12800,12840]){
  trip.distance=d-.01;conditions(trip);
  const before=sample();
  const plants=Array.from({length:23},(_,i)=>plantingAt(trip,d+i*8));
  trip.distance=d+.01;conditions(trip,true);
  close(sample(),before,.001);
  assert.deepEqual(plants,plants.map((_,i)=>plantingAt(trip,d+i*8)));
  trip.distance=d-.01;conditions(trip,true);
  assert.deepEqual(sample(),before);
}
trip.distance=3440;conditions(trip);
assert.equal(trip.seasonal.autumn,.5);
assert.equal(trip.seasonal.summer,.5);
for(const [mode,seconds] of [["winter",2],["spring",2],["autumn",9],["auto",9]]){
  const before=sample(),ahead=seasonWeights(trip,3540);
  trip.seasonMode=mode;
  conditions(trip,true);
  assert.deepEqual(before,sample());
  assert.deepEqual(ahead,seasonWeights(trip,3540));
  for(let i=0;i<seconds*60;i++){
    const prev=sample();tick(trip);
    close(sample(),prev,.004);
  }
  if(seconds>8)assert.equal(trip.seasonFade,null);
}
assert.equal(trip.seasonal.autumn,.5);
for(const d of [640,1920,3840,5120,7680,8960,12160]){
  trip.forks[12]=1;
  assert(shoreExtension(trip,d-.01)>80,"Not enough ground for the outer row of props at "+d);
}
for(const d of [7197,8335,11535]){
  assert(tunnel(d)&&!tunnel(d-.01));
  for(let z=-8;z<=8;z+=.5)assert(shoreExtension(trip,d+z)>22.4);
}
console.log("Season transitions passed in both directions, including interrupted manual changes and alpine boundaries.");

// The same metre of verge must have the same material when approached
// from either side, including the offset origin and the second route loop.
for(const choice of [-1,1]){
  trip.forks=Object.fromEntries(Array.from({length:63},(_,i)=>[i-21,choice]));
  for(let i=-20;i<=40;i++){
    const d=sectorStart(i),from=area(trip,i-1).kind,to=area(trip,i).kind;
    if(from===to||from==="bridge"||to==="bridge"){
      assert.equal(groundBlend(trip,d),null);
      continue;
    }
    assert.deepEqual(groundBlend(trip,d),{from,to,t:.5});
    let last=0;
    for(let j=-35;j<36;j++){
      trip.distance=d-90;conditions(trip);
      const mix=groundBlend(trip,d+j);
      trip.distance=d+90;conditions(trip);
      assert.deepEqual(groundBlend(trip,d+j),mix);
      assert(mix.t>last&&mix.t-last<.022);
      last=mix.t;
    }
    assert(last>.999);
  }
}
console.log("Ground materials passed for both branches, reverse travel and repeated sectors.");
