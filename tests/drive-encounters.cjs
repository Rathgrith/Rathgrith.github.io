// The event planner is independent of the drawing surface and the audio bus.
const assert = require("node:assert/strict");
const {createDrive,conditions,LENGTH,branchAt,tunnel,pulloutWidth,sectorAt,area,warAt} = require("../assets/js/drive/road.js");
const {cityCorner}=require("../assets/js/drive/street-life.js");
const {encounters,encounterCue,railwaySetback} = require("../assets/js/drive/encounters.js");

// Nine lots form one block. Check the street as a whole, including
// opposite pavements and negative coordinates when reversing.
let previous=-Infinity;
for(let block=-50;block<=50;block++){
  const machines=[];
  for(let lot=block*9;lot<block*9+9;lot++)for(const side of [-1,1]){
    cityCorner(lot*3+2,side,"spring",false,(key,d,x)=>{
      if(key==="vending")machines.push({d,x});
    });
  }
  assert.equal(machines.length,1);
  assert(machines[0].d-previous>=120);
  assert(Math.abs(machines[0].x)>5);
  previous=machines[0].d;
}

const place = (distance,options={}) => {
  const s=Object.assign(createDrive(),{distance,warMode:"peace",skyMode:"noon",weatherMode:"clear"},options);
  conditions(s);
  return s;
};
const events=s=>{const list=[];encounters(s,list);return list;};
const party=s=>events(s).find(e=>e.type==="outing");

// Waiting at the title screen or tuning the stereo cannot miss the service.
// While the driver stops for a photo, the train keeps moving 16 m/s.
const s=place(0);
assert.equal(encounterCue(s),null);
s.time=240;
s.v=16;
let cue,now;
for(let i=0;i<150;i++) {
  cue=encounterCue(s);
  if(cue){now=i/10;break;}
  s.time+=.1;
  s.distance+=1.6;
}
assert.equal(cue.audio,"train");
assert(now>5&&now<15);
assert.equal(encounterCue(s).id,cue.id);
const before=events(s);
assert.deepEqual(before,events(s));
assert(before.some(e=>e.z<=e.head&&e.head<e.end));
s.v=0;
s.time+=1;
encounterCue(s);
assert(Math.abs(before[0].head-events(s)[0].head-16)<1e-6);
s.time+=20;
assert.equal(encounterCue(s),null);
assert.equal(events(s)[0].head,null);
assert(railwaySetback(s,122,7.5)>10);
assert.equal(railwaySetback(s,122,5.1),5.1);
assert.equal(railwaySetback(s,122,-7.5),-7.5);

// Day trips and evening lanterns share a site, including gamepad horn taps
// released before the next frame. Do not repeat the invitation after a wave.
for(const options of [{},{skyMode:"night",weatherMode:"rain"}]) {
  const t=place(721,options);
  const prompt=encounterCue(t);
  assert.match(prompt.message,/Honk/);
  assert.equal(party(t).site.night,Boolean(options.skyMode));
  assert.equal(party(t).site.wave,false);
  t.honkAt=t.time;
  t.time+=.09;
  const answer=encounterCue(t);
  assert.notEqual(answer.id,prompt.id);
  assert.equal(answer.audio,"chime");
  assert.equal(party(t).site.wave,true);
  t.time+=5;
  assert.equal(party(t).site.wave,false);
  assert.equal(encounterCue(t),null);
}
for(const weatherMode of ["rain","storm","dust","snow"])assert(!party(place(721,{weatherMode})));
assert(party(place(4630)).offset>0);
assert(!party(place(4630,{forks:{7:1}})));

// Test the whole repeating itinerary, both branches, including reverse travel.
const seen=new Set();
for(const choice of [-1,1])for(const warMode of ["peace","auto","war"]){
  const forks={};
  for(let i=-20;i<=21;i++)forks[i]=choice;
  for(let d=-20*LENGTH;d<20*LENGTH;d+=79) {
    const car=place(d,{forks,warMode});
    const items=events(car);
    if(warMode==="war")assert.equal(items.length,0);
    for(const item of items){
      assert(item.z>=1.95&&item.z<232);
      const at=d+item.z;
      const site=area(car,sectorAt(at));
      seen.add(site.name);
      assert.notEqual(site.kind,"bridge");
      assert.equal(branchAt(car,at),null);
      assert(!tunnel(at));
      assert(warAt(car,at)<.06);
      if(item.type==="track") {
        assert(item.offset-1.75>5.8);
        assert(item.end>item.z&&!tunnel(d+item.end));
      } else {
        const bay=item.offset<0?pulloutWidth(car,at):0;
        assert(Math.abs(item.offset)-1.4-bay>4);
      }
    }
  }
}
for(const name of ["bay","field","cape","town","lake","grove","village","city"])assert(seen.has(name));
console.log("Drive encounters passed across "+seen.size+" locations.");
