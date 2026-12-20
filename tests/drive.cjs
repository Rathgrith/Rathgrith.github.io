// Fixed-step tests of the same gearbox and road modules used in the browser.
const assert = require("node:assert/strict");
const { carCenter, lens, lever, rearFace, farVent, nearVent, consoleFace } = require("../assets/js/drive/cabin.js");
const { position, slot, gearLabel, dragStick } = require("../assets/js/drive/gearbox.js");
const { createDrive, shift, step, conditions, nextFork, LENGTH, seasons: allSeasons, weatherTypes } =
  require("../assets/js/drive/road.js");
const dt = 1 / 60;

// Viewed from the driver's seat, with neutral spanning the middle row.
for (const [gear, x, y] of [[1,-1,-1], [3,0,-1], [5,1,-1], [2,-1,1], [4,0,1], [-1,1,1], [0,0,0]]) {
  assert.deepEqual(position(gear), { x, y });
  assert.equal(slot(x, y), gear);
  assert.equal(slot(x, 0), 0);
}
assert.equal(gearLabel(-1), "R");
assert.equal(gearLabel(0), "N");
// Mirror, centre stack and neutral gear have the same lateral displacement
// from the driver, despite their different distances from the eye.
for (const [[x],depth] of [[rearFace.point(.5,.5),.734],[consoleFace.point(.5,0),1.035504],[lever.point(0,0),.82]]) {
  assert(Math.abs((x-lens.x)*depth/lens.f-carCenter)<1e-6);
}
// The two outboard registers and the middle of the fascia share one plane.
for (const v of [0, .5, 1]) {
  const level = farVent.point(0,v)[1];
  for (const vent of [farVent, nearVent]) {
    for (const u of [0,1]) assert(Math.abs(vent.point(u,v)[1]-level)<1e-6);
  }
  assert(Math.abs(consoleFace.point(.5,(13+42*v)/120)[1]-level)<1e-6);
}
// The near row of the H-pattern is slightly wider. A vertical drag should
// stay in one column even when the grab starts off the centre of the cap.
const [far,near]=[-1,1].map(y=>lever.point(1,y)[0]-lever.point(-1,y)[0]);
assert(far < near);
assert(rearFace.point(1,0)[1] < rearFace.point(0,0)[1]);
for(const [top,bottom] of [[1,2],[3,4],[5,-1]]) {
  const {x}=position(top);
  const at=y=>lever.point(x,y).map((n,i)=>Math.round(n)+(i?6:-4));
  const drag=dragStick(top,...at(-1));
  assert.equal(drag(...at(0)).gear,0);
  assert.equal(drag(...at(1)).gear,bottom);
  assert.equal(drag(...at(-1)).gear,top);
  const straight=dragStick(top,0,0);
  for(let y=0;y<30;y++)straight(0,y);
  assert.equal(straight(0,30).gear,bottom);
}
const first = dragStick(1, 107, 82);
assert.equal(first(107, 82).gear, 1);
assert.equal(first(107, 95).gear, 0);
assert.equal(first(107, 116).gear, 2);
const second = dragStick(2, 50, 54);
assert.equal(second(71, 54).gear, 2, "No sideways shift while engaged");
assert.equal(second(58, 40).gear, 0);
assert.equal(second(78, 40).gear, 0);
assert.equal(second(85, 27).gear, 3);
assert.equal(dragStick(5, 33, 14)(33, 48).gear, -1, "One fast motion from fifth to reverse");

// Selecting a slot and accepting the shift are separate actions.
const car = createDrive();
const events = [];
const select = gear => shift(car, gear, type => events.push(type));
Object.assign(car, { v: 30, speed: 108, gear: 5 });
select(-1);
select(1);
assert.deepEqual(events, ["stop", "overrev"]);
assert.equal(car.gear, 5);
assert(car.auto);
Object.assign(car, { v: 0, speed: 0 });
select(-1);
assert.equal(car.gear, -1);
assert(!car.auto);
Object.assign(car, { v: -3, speed: 10.8 });
select(1);
assert.equal(events.at(-1), "stop");
assert.equal(car.gear, -1);
select(0);
assert.equal(car.gear, 0);

// The initial odometer reading is not a physical barrier behind the car.
const reverse = createDrive();
reverse.running = true;
shift(reverse, -1, () => {});
for (let i = 0; i < 240; i++) step(reverse, { gas: true }, dt, () => {});
assert(reverse.v < 0 && reverse.distance < -10 && reverse.speed <= 25.2);
assert(Math.abs(reverse.travelled + reverse.distance) < 1e-6);
reverse.distance = -119;
conditions(reverse);
assert.equal(reverse.area.name, "bay");
assert.equal(reverse.weather, "clear");
reverse.distance = -121;
conditions(reverse);
assert.equal(reverse.area.name, "alpine");
for (const distance of [-0.01, -3 * LENGTH - 40, -9876, -32100]) {
  reverse.distance = distance;
  conditions(reverse);
  assert(reverse.area.name && allSeasons.includes(reverse.season) && weatherTypes.includes(reverse.weather));
  assert(reverse.hour >= 0 && reverse.hour < 24 && reverse.war >= 0 && reverse.war <= 1);
}

const scene = createDrive();
Object.assign(scene, { skyMode: "noon", weatherMode: "storm", warMode: "war" });
conditions(scene);
step(scene, {}, dt, () => {});
assert(scene.rain && scene.lights && scene.wiper > 0 && scene.war === 1);
Object.assign(scene, { weatherMode: "clear", warMode: "peace" });
conditions(scene);
assert(!scene.rain && !scene.lights && !scene.war);

// Approach a slower car at highway speed on a wet road, match its speed
// without cancelling cruise, then return to the set speed on clear asphalt.
const wet = createDrive();
const lead = { d: 60, v: 10, x: -1.57, giveWay: 0 };
Object.assign(wet, { running: true, engine: 1, gear: 5, v: 120 / 3.6, speed: 120,
  cruise: 120, weatherMode: "storm", traffic: [lead], nextCar: Infinity });
conditions(wet);
for (let i = 0; i < 720; i++) {
  step(wet, {}, dt, () => {});
  assert(lead.d - wet.distance > 8);
}
assert.equal(wet.cruise, 120);
assert(Math.abs(wet.speed - lead.v * 3.6) < 3);
wet.traffic.length = 0;
for (let i = 0; i < 1200; i++) step(wet, {}, dt, () => {});
assert(wet.speed > 115);

// Drive beyond two full route cycles without resetting cruise. Alternate
// fork choices on successive visits to the same junctions.
const s = createDrive();
s.running = true;
s.cruise = 112;
const gears = new Set(), places = new Set(), weather = new Set(), seasons = new Set();
let sectors = 0, forks = 0, transitions = 0, nearTarget = 0;
function emit(event) {
  if (event === "area") sectors++;
  if (event === "hit" || event === "edge") assert.fail(event + " at " + s.distance + " m");
  if (event === "fork") s.forks[nextFork(s)] = Math.floor(forks++ / 4) % 2 ? 1 : -1;
}
for (let frame = 0; frame < 120000 && s.index < 50; frame++) {
  const atWar = s.war > 0.5;
  step(s, {}, dt, emit);
  if (atWar !== (s.war > 0.5)) transitions++;
  assert.equal(s.cruise, 112);
  if (Math.abs(s.speed - s.cruise) < 3) nearTarget++;
  assert(s.running && s.auto && Math.abs(s.x) < 4 && s.rpm >= 0 && s.rpm < 7500);
  gears.add(s.gear);
  places.add(s.area.name);
  weather.add(s.weather);
  seasons.add(s.season);
}
assert(s.distance >= 50 * LENGTH && nearTarget > 10000);
assert.equal(sectors, s.index);
assert(forks >= 10 && Object.keys(s.forks).length < forks && s.traffic.length < 20);
assert.deepEqual(gears, new Set([1, 2, 3, 4, 5]));
for (const name of ["cape", "pass", "lake", "ridge"]) assert(places.has(name), name);
for (const type of ["clear", "fog", "rain", "storm", "snow", "dust"]) assert(weather.has(type), type);
assert.equal(seasons.size, 4);
assert(transitions >= 4, "War and peace must recur");
step(s, { brake: true }, dt, emit);
assert.equal(s.cruise, 0);
console.log("Drive passed: H-pattern, shift guards, reverse, adaptive cruise, " + sectors + " sectors, " +
  places.size + " places, " + weather.size + " weather types and " + transitions + " wartime transitions.");
