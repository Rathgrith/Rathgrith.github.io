// Run the same vehicle simulation used by the browser, without a renderer.
const assert = require("node:assert/strict");
const { createDrive, step, conditions, area, sectorAt, tunnel, branchAt, pulloutWidth,
  vehicleWidth, LENGTH, checkpointAt, warAt } = require("../assets/js/drive/road.js");
const dt = 1 / 60;
const width = c => vehicleWidth[c.type] / 2;
const car = (d, v, type = "car") => ({ d, v, type, x: v < 0 ? 1.74 : -1.74 });
function drive(distance, v, traffic, options = {}) {
  const s = Object.assign(createDrive(), { distance, v, speed: v * 3.6, traffic,
    nextCar: Infinity, running: true, engine: 1, gear: v > 7 ? 3 : 1, weatherMode: "clear" }, options);
  conditions(s);
  return s;
}

function checkLocation(s, c) {
  assert(Number.isFinite(c.v + c.d + c.x));
  const outer = Math.abs(c.x) + width(c);
  if (outer <= 3.55) return;
  assert(c.x < 0 && c.giveWay, "Only a yielding car may leave its lane");
  for (const d of [c.d - 4, c.d, c.d + 4]) {
    assert(outer + 0.15 <= 3.55 + pulloutWidth(s, d), "Body outside paved area at " + d);
  }
}

// No bay overlaps a tunnel, a junction or the narrow road types.
const route = createDrive();
for (let d = -LENGTH * 20; d < LENGTH * 20; d += 2) {
  const w = pulloutWidth(route, d);
  if (!w) continue;
  assert(w > 0 && w <= 3.25 && !tunnel(d) && branchAt(route, d) === null);
  assert(!["bridge", "mountain", "city", "snow"].includes(area(route, sectorAt(d)).kind));
}

// Use the actual steering controls to cross the dashed line, release
// the wheel and either return manually or follow the closing taper.
const noContact=e=>assert(!["edge","hit"].includes(e),e);
let bays=0;
for(let d=-LENGTH*20;d<LENGTH*20;d++){
  if(pulloutWidth(route,d)!==3.25||pulloutWidth(route,d-1)===3.25)continue;
  let end=d;
  while(pulloutWidth(route,end)>0)end++;
  for(const manualReturn of [true,false]){
    const cruise=manualReturn?65:120;
    const s=drive(d+8,cruise/3.6,[],{cruise,warMode:"peace",weatherMode:manualReturn?"clear":"snow"});
    let entered=false,returned=false,held=0;
    for(let k=0;k<1800&&s.distance<end+15;k++){
      if(s.x< -3.7)entered=true;
      if(entered&&s.distance>d+90&&s.x> -3.2)returned=true;
      const old=s.x;
      step(s,{left:!entered,right:manualReturn&&!returned&&s.distance>d+90},dt,noContact);
      assert(!s.offroad&&s.cruise===cruise&&Math.abs(s.x-old)<.12);
      if(s.x< -4.7)held+=dt;
      if(s.distance>d+65&&s.distance<d+90)assert(s.x< -4.7);
    }
    assert(held>1&&returned&&s.distance>=end&&Math.abs(s.x+1.48)<.35,"Missed turnout at "+d);
  }
  bays++;
}
assert(bays>20);

// Manual steering uses the same asphalt, with no cruise or lane assist.
const unassisted=drive(257,11,[],{steeringAssist:false,warMode:"peace"});
for(let i=0;i<300;i++){
  const back=i>=200;
  step(unassisted,{left:!back&&unassisted.x> -3.7,right:back&&unassisted.x< -3.2,gas:true},dt,noContact);
  if(i>=100&&!back)assert(unassisted.x< -4.7);
  assert(!unassisted.offroad);
}
assert(unassisted.x> -2.5);

// The extra room ends with the pavement. Narrow roads keep their kerb.
const kerb=drive(850,14,[],{x:-3.81,steer:-1,yaw:-.2});
let edge=false;
for(let i=0;i<20;i++)step(kerb,{left:true},dt,e=>{if(e==="edge")edge=true;});
assert(edge&&kerb.offroad&&kerb.x>= -3.86);

// Braking and parking in the bay must not teleport the car back.
// Backing out encounters the shorter of the two tapers first.
const parked=drive(294,12,[],{x:-4.99,warMode:"peace"});
for(let i=0;i<180;i++)step(parked,{brake:true},dt,noContact);
assert(parked.v===0&&parked.x< -4.8&&!parked.offroad);
Object.assign(parked,{gear:-1,auto:false});
for(let i=0;i<1400&&parked.distance>200;i++){
  step(parked,{gas:true},dt,noContact);
  assert(!parked.offroad);
}
assert(parked.distance<=200&&parked.x> -2.5);

// A neighbouring car keeps priority. Slow in the bay and merge behind
// it without a body overlap, even with the automatic cruise still on.
const adjacent=car(400,15);
const merging=drive(400,15,[adjacent],{x:-4.99,cruise:54,warMode:"peace"});
let waited=false;
for(let i=0;i<1300&&merging.distance<570;i++){
  step(merging,{},dt,noContact);
  if(merging.brake&&merging.x< -4.5)waited=true;
  if(Math.abs(merging.x-adjacent.x)<width(adjacent)+.91)assert(adjacent.d-merging.distance>5);
  assert(!merging.offroad&&merging.cruise===54);
}
assert(waited&&merging.distance>=570&&merging.x> -2);

// If the player changes lanes during the advance signal the NPC
// withdraws its offer instead of following them into the same space.
const yielding=car(278,11);
const taking=drive(257,11,[yielding],{horn:true,cruise:42,warMode:"peace"});
step(taking,{},dt,noContact);
assert.equal(yielding.giveWay,"signal");
for(let i=0;i<200;i++){
  step(taking,{left:taking.x> -3.7},dt,noContact);
  assert.equal(yielding.x,-1.74);
}
assert(!yielding.giveWay&&!yielding.indicator&&taking.x< -4.7);
console.log("Driver turnouts passed:",bays,"sites, steering, cruise, parking, reversing and merging");

// The last stretch of a bay can look wide enough but leaves no room to return.
for (const d of [12, 426, 825, 1275, 2120, 2670, 6480]) {
  const lead = car(d + 21, 10);
  const s = drive(d, 10, [lead], { horn: true, cruise: 36 });
  for (let i = 0; i < 180; i++) {
    step(s, {}, dt, e => assert.notEqual(e, "yield"));
    assert(!lead.giveWay && !lead.indicator && lead.x === -1.74);
  }
}

// A held horn requests a single pass. Check the whole manoeuvre, including
// the return signal and the relative position of the two other vehicles.
for (const type of Object.keys(vehicleWidth)) {
  const lead = car(252, 11, type), next = car(278, 11), other = car(308, -16);
  const s = drive(231, 11, [next, other, lead], { horn: true, cruise: 42, warMode: "peace" });
  let requests = 0, left = 0, right = 0, recessed = false, brakes = false;
  for (let i = 0; i < 1200; i++) {
    const x = lead.x;
    step(s, {}, dt, e => { if (e === "yield") requests++; });
    assert(!next.giveWay && !other.giveWay && !s.hit);
    if (lead.indicator < 0) left += dt;
    if (lead.indicator > 0) {
      assert(s.distance - lead.d > 7, "Returning before the pass is clear");
      right += dt;
    }
    if (lead.x < -1.76) assert(left >= 0.95);
    if (lead.x + width(lead) < -3.55) recessed = true;
    if (lead.brake) brakes = true;
    assert(Math.abs(lead.x - x) < 1.1 * dt);
    checkLocation(s, lead);
  }
  assert.equal(requests, 1);
  assert(recessed && brakes && right > 0.8 && !lead.giveWay && Math.abs(lead.x + 1.74) < 0.05);
}

// When the player blocks the opposite lane, approaching traffic must brake
// rather than cross a wall or run through the player. A rear car queues too.
const front = car(895, -16, "convoy"), rear = car(811, 13);
const blocked = drive(850, 0, [front, rear], { x: 1.6 });
for (let i = 0; i < 720; i++) {
  step(blocked, {}, dt, () => {});
  checkLocation(blocked, front);
  assert(front.d - blocked.distance > 6 && !blocked.hit);
}
assert(front.x > 2 && Math.abs(front.v) < 0.1);
blocked.x = -1.48;
const tail = car(blocked.distance - 39, 15);
blocked.traffic.push(tail);
for (let i = 0; i < 720; i++) step(blocked, {}, dt, () => {});
assert(front.d < blocked.distance - 15 && Math.abs(front.x - 1.74) < 0.1);
assert(blocked.distance - tail.d > 6 && tail.v < 0.15);

// Forced war at the bay, the field preset and the first natural war zone.
// Include a driver who never releases the pedal and a queue ahead of us.
for (const [start, mode, speed, queue] of [[0, "war", 65, false], [3840, "war", 0, false],
  [3840, "auto", 80, true], [3708, "auto", 120, false]]) {
  const s = drive(start, speed === 120 ? 120 / 3.6 : 0, [], {
    cruise: speed, warMode: mode, weatherMode: "storm", gear: speed === 120 ? 5 : 1
  });
  const { d } = checkpointAt(s);
  assert(warAt(s, d) > 0.8);
  for (let i = d - 30; i <= d + 30; i++) {
    assert(!tunnel(i) && !pulloutWidth(s, i) && branchAt(s, i) === null);
  }
  const lead = car(start + 34, 10), behind = car(start - 34, 13);
  if (queue) s.traffic.push(lead, behind, car(d + 130, -14));
  let held = 0, raised = false, halted = false;
  const events = [];
  for (let i = 0; i < 2400 && s.distance < d + 25; i++) {
    const previous = lead.d;
    step(s, { gas: !speed }, dt, e => {
      if (["checkpoint", "checking", "release"].includes(e)) events.push(e);
    });
    const gate = checkpointAt(s);
    assert(s.cruise === speed && !s.hit && gate.lift >= 0 && gate.lift <= 1);
    if (queue) {
      if (previous < d && lead.d >= d) assert.equal(gate.lift, 1);
      if (behind.v < 0.1 && behind.brake) halted = true;
      if (gate.lift < 1) assert(behind.d < d && lead.d > d + 7);
    }
    if (gate.phase === "checking") {
      held += dt;
      assert.equal(s.v, 0);
      assert(s.brake && d - s.distance >= 7 && d - s.distance <= 9);
      if (gate.lift > 0 && gate.lift < 1) raised = true;
    }
    if (s.distance >= d) assert.equal(gate.lift, 1);
  }
  assert.deepEqual(events, ["checkpoint", "checking", "release"]);
  assert(raised && Math.abs(held - 3) < 0.04 && (!queue || halted));
  assert(s.distance >= d + 25 && checkpointAt(s).phase === "cleared");
}

// Reconstruct a stopped car at the gate, cancel the inspection by changing
// mode, then teleport to another sector without a stale lift or countdown.
const resume = drive(0, 0, [], { warMode: "war", cruise: 65 });
resume.distance = checkpointAt(resume).d - 8;
for (let i = 0; i < 90; i++) step(resume, {}, dt, () => {});
assert.equal(checkpointAt(resume).phase, "checking");
resume.warMode = "peace";
assert.equal(checkpointAt(resume), null);
for (let i = 0; i < 120; i++) step(resume, {}, dt, () => {});
assert(resume.v > 2 && resume.cruise === 65);
Object.assign(resume, { warMode: "war", distance: 3840 });
assert.equal(checkpointAt(resume).phase, "approach");
assert.equal(checkpointAt(resume).remaining, 3);

// Two route cycles per traffic density. Check the actual speed, body clearance,
// shoulder tapers and same-direction following distance on every update.
for (const [trafficMode, cruise] of [["quiet", 65], ["normal", 95], ["busy", 120]]) {
  const s = drive(0, 0, [], { cruise, trafficMode, nextCar: 94 });
  const weather = ["auto", "storm", "clear", "fog", "snow", "dust", "rain"];
  let requests = 0, passed = 0, checks = 0;
  const timeStep = 1 / 30;
  function emit(e) {
    if (e === "yield") requests++;
    if (e === "release") checks++;
    if (e === "hit" || e === "edge") assert.fail(e + " at " + s.distance);
  }
  for (let i = 0; i < 90000 && s.distance < 40 * LENGTH; i++) {
    s.weatherMode = weather[s.index % weather.length];
    step(s, {}, timeStep, emit);
    assert(s.cruise === cruise && !s.hit);
    for (const c of s.traffic) {
      checkLocation(s, c);
      if (c.lastD !== undefined) {
        assert(Math.abs(c.v - (c.d - c.lastD) / timeStep) < 1e-6);
        assert(Math.abs(c.x - c.lastX) < 1.3 * timeStep);
        if (c.dir > 0 && c.lastGap > 0 && c.d <= s.distance) passed++;
      }
      c.lastD = c.d;
      c.lastX = c.x;
      c.lastGap = c.d - s.distance;
      if (Math.abs(c.x - s.x) < width(c) + 0.91) assert(Math.abs(c.lastGap) > 5);
      for (const o of s.traffic) {
        if (o === c || c.dir !== o.dir) continue;
        assert(Math.abs(o.d - c.d) > 6, "Traffic queue overlap");
      }
    }
  }
  assert(s.distance >= 40 * LENGTH && requests > 0 && passed > 0 && checks >= 2);
  console.log(trafficMode, Math.floor(s.distance), "m,", passed, "passes,", requests, "signals,", checks, "checks");
}
