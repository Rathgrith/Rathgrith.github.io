// Weather is evaluated on the simulation clock, including while parked.
// Switching modes midway must preserve the actual mixture on that frame.
const assert=require("node:assert/strict");
const {createDrive,conditions,step,weatherTypes}=require("../assets/js/drive/road.js");
const values=s=>[s.rain,s.fog,s.dust,s.storm,s.snow,s.frost,s.wet];
const s=createDrive();
const advance=seconds=>{
  for(let i=0;i<seconds*60;i++) {
    const old=values(s);
    step(s,{},1/60,()=>{});
    values(s).forEach((v,j)=>{
      assert(Number.isFinite(v)&&v>=0&&v<=1);
      assert(Math.abs(v-old[j])<.006,"Abrupt weather change");
    });
  }
};
function choose(mode){
  const before=values(s);
  s.weatherMode=mode;
  conditions(s,true);
  assert.deepEqual(values(s),before);
}
for(const from of weatherTypes.slice(1))for(const to of weatherTypes.slice(1)){
  s.weatherMode=from;conditions(s);
  choose(to);advance(1.5);choose("fog");advance(1);choose(to);advance(18);
  const actual=values(s);
  conditions(s);
  assert.deepEqual(actual,values(s));
}
s.weatherMode="storm";conditions(s);
choose("clear");advance(6);
assert(!s.rain&&s.wet>.5,"Dry road immediately after rain");
advance(12);assert(!s.wet);
s.weatherMode="auto";s.distance=519.9;conditions(s);
s.distance=520.1;conditions(s,true);
assert.equal(s.fog,0);
advance(4.5);assert(Math.abs(s.fog-.5)<.001);
advance(5);assert.equal(s.fog,1);
console.log("Weather passed: 36 interrupted transitions, natural fronts and drying");
