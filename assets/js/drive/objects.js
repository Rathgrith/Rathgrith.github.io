import {depthPainter} from "./relief.js";
import {paintLandmarks} from "./landmark-art.js";

export {vehicleWidth} from "./road.js";

// Each phase owns a different, immutable canvas so the distance tint cache
// remains valid. Reading the clock directly allows photo and mirror passes
// to revisit an earlier instant without advancing any simulation state.
const animations=new WeakMap();
export function animateLandmarks(shapes,s) {
  const tracks=animations.get(shapes);
  if(!tracks)return;
  const t=s.reducedMotion?0:Math.max(0,s.time||0);
  for(const {name,frames,hz} of tracks) {
    shapes[name]=frames[Math.floor(t*hz)%frames.length];
  }
}

// The same traffic model is seen from the front in an oncoming lane, and
// from the back when following it. Mirrors use the opposite sign.
const vehicleViews = {
  car: ["car", "carFront"],
  taxi: ["taxi", "taxiFront"],
  van: ["vanRear", "van"],
  bike: ["bike", "bikeFront"],
  convoy: ["convoy", "convoyFront"]
};
export function vehicleSprite(type, v) {
  return vehicleViews[type][v < 0 ? 1 : 0];
}
// Relative coordinates keep the lights on their housings when switching
// from the small mirror cutouts to the high-resolution traffic atlas.
const sedanLights=[[14/62,25/42],[47/62,25/42]];
export const vehicleLights = {
  car:sedanLights, carFront:sedanLights, taxi:sedanLights, taxiFront:sedanLights,
  van:[[.25,31/46],[.75,31/46]], vanRear:[[.25,36/46],[.75,36/46]],
  bike:[[.5,35/48]], bikeFront:[[.5,25/48]],
  convoy:[[.2,52/68],[54/70,52/68]], convoyFront:[[.2,50/68],[55/70,50/68]]
};

// Pixel cutouts for the roadside. All coordinates are native pixels, with the
// ground at the bottom centre. Paint once and reuse at different distances.
export function makeObjects() {
  const objects = {};
  const ink = "#201e38", shade = "#383250", blue = "#53527a", slate = "#707ba1";
  const night = "#282943", gold = "#ffb661", cream = "#ffe5aa", white = "#fff8d1";
  const brick = "#9b354a", red = "#e54e41", coral = "#ff8060", wood = "#794353";
  const sand = "#d9926c", tan = "#b37562", wall = "#f7c495", pink = "#ffa4a3";
  const glass = "#395375", reflection = "#78aac1";
  let c, seed = 2001;
  function rand(n) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return Math.floor(seed * n / 4294967296);
  }
  function sprite(name, width, height) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    objects[name] = canvas;
    c = canvas.getContext("2d");
    return canvas;
  }
  function variant(name, base) {
    const original = objects[base];
    sprite(name,original.width,original.height);
    c.drawImage(original,0,0);
  }
  function box(x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), w, h);
  }
  function line(x, y, endX, endY, color, size = 1) {
    const dx = endX - x, dy = endY - y;
    const steps = Math.max(1, Math.abs(dx), Math.abs(dy));
    for (let i = 0; i <= steps; i++) {
      box(x + dx * i / steps, y + dy * i / steps, size, size, color);
    }
  }
  // Integer scanlines keep the silhouettes crisp even on low-DPI displays.
  function poly(color, ...points) {
    const ys = points.filter((_, i) => i % 2);
    for (let y = Math.min(...ys); y < Math.max(...ys); y++) {
      const edges = [];
      for (let i = 0; i < points.length; i += 2) {
        const j = (i + 2) % points.length;
        const a = points[i + 1], b = points[j + 1];
        if ((a <= y) !== (b <= y)) {
          edges.push(Math.round(points[i] + (points[j] - points[i]) * (y - a) / (b - a)));
        }
      }
      edges.sort((a, b) => a - b);
      for (let i = 1; i < edges.length; i += 2) box(edges[i - 1], y, edges[i] - edges[i - 1] + 1, 1, color);
    }
  }
  function oval(x, y, rx, ry, color) {
    for (let i = -ry; i <= ry; i++) {
      const half = Math.round(rx * Math.sqrt(1 - i * i / (ry * ry)));
      box(x - half, y + i, 2 * half + 1, 1, color);
    }
  }

  // Branches, broken sprays of leaves, and the sunlit edge of each canopy.
  function deciduous(name, palette) {
    sprite(name, 100, 89);
    c.translate(4,4);
    poly(ink, 39,85, 43,62, 40,42, 49,44, 50,66, 55,85);
    poly(wood, 41,85, 44,62, 42,46, 46,47, 47,65, 44,85);
    line(44,65,42,79,tan);
    line(49,73,52,84,shade);
    for (const [x,y] of [[18,34],[68,29],[31,18],[60,40],[10,45],[80,36]]) {
      line(44,60,x,y,ink,3);
      line(44,59,x,y,wood);
      line((44+x)/2, (60+y)/2, x+6, y-8, ink, 2);
    }
    const clusters = [
      [64,45,16],[33,43,15],[52,39,18],[16,45,11],[77,39,11],[30,35,17],
      [12,33,9],[70,29,14],[23,24,13],[50,25,18],[64,19,11],[38,16,13],[51,11,9]
    ];
    for (const [x,y,r] of clusters) {
      oval(x,y,r,r-3,palette[0]);
      const sprays = [];
      for (let i = 0; i < 32; i++) {
        const u = rand(r*2)-r;
        const v = Math.round((rand(r*2)-r) * Math.sqrt(1-(u/r)**2) * 0.78);
        sprays.push([u,v,2+rand(4)]);
      }
      sprays.sort((a,b) => b[1] - a[1]);
      for (const [u,v,d] of sprays) {
        const index = Math.max(0, Math.min(3, Math.round(1.35 - (u*0.7+v*1.3)/r + rand(2)*0.45)));
        const px = x+u, py = y+v;
        oval(px,py,d,d-1,palette[index]);
        box(px-1,py-d+1,2,1,palette[index+1]);
        for (let i=0; i<4; i++) {
          const tx = px + rand(d*2+3) - d - 1, ty = py + rand(d*2) - d;
          box(tx,ty,1+rand(3),1+rand(2),palette[Math.max(0,index+rand(3)-1)]);
        }
      }
    }
    if (name === "sakura") {
      for (let i=0;i<32;i++) box(rand(89),42+rand(40),1+rand(2),1,palette[2+rand(3)]);
    }
  }
  deciduous("tree", ["#1f2d46","#2e4956","#47665b","#808453","#b6ac61"]);
  deciduous("sakura", ["#653455","#a44868","#d96882","#f9939a","#ffd1b3"]);

  deciduous("maple", ["#532b46","#923847","#be4738","#ee733f","#ffc35a"]);

  sprite("pine", 54, 101);
  box(24,38,6,63,ink);
  box(25,56,2,45,wood);
  box(25,88,1,8,tan);
  for (let i=8;i>=0;i--) {
    const y=6+i*8, r=4+i*2.4;
    poly("#1c2741",27,y-7,27-r,y+13,27+r,y+13);
    oval(27,y+10,Math.floor(r*0.72),6,"#1c2741");
    for (const dir of [-1,1]) {
      const spread = 0.79 + rand(22) / 100;
      for (let j=0;j<20;j++) {
        const t = rand(99)/100;
        const x = Math.round(27+dir*r*spread*t), h = Math.round(y+14*t)+rand(6)-3;
        const col = dir>0 ? "#25384c" : (j%3 ? "#315957" : "#4b715e");
        line(27,y+2,x,h,col,2);
        line(x,h,x+dir*2,h+rand(5),col,2);
        if (dir<0 && j%2) box(x,h-1,2,1,"#858c59");
      }
    }
  }

  // Utility poles. The first three insulators are also wire anchors.
  sprite("pole",48,112);
  box(21,2,7,110,ink);
  box(22,3,4,109,wood);
  box(22,3,1,109,sand);
  box(22,91,4,16,night);
  for (let y=91; y<107; y+=5) line(22,y+2,25,y,gold,2);
  for (const y of [8,27,46,51,79]) box(20,y,9,2,shade);
  for(const [y,x1,x2] of [[11,4,44],[29,10,39]]) {
    line(22,y+10,x1+6,y,ink);
    line(27,y+10,x2-6,y,ink);
    box(x1,y,x2-x1+1,3,ink);
    box(x1,y,x2-x1+1,1,slate);
  }
  for(const [x,y] of [[6,7],[24,6],[41,7],[12,25],[36,25]]) {
    box(x-1,y-2,3,6,ink);
    box(x-2,y-1,5,2,blue);
    box(x-2,y-1,4,1,wall);
    box(x-1,y+2,3,1,slate);
  }
  line(12,25,14,36,ink);
  line(14,36,19,42,ink);
  line(36,25,34,40,ink);
  for (const x of [11,29]) {
    box(x,37,10,14,ink);
    box(x+1,38,8,11,blue);
    box(x+1,38,3,11,slate);
    box(x,38,10,1,wall);
    box(x,47,9,1,shade);
    box(x+2,34,2,4,shade);
  }
  line(25,52,32,53,ink);
  line(32,53,31,59,ink);
  line(31,59,25,62,ink);
  box(22,65,4,10,cream);
  for(let y=66; y<75; y+=2) box(23,y,2,1,blue);

  sprite("lamp",64,86);
  box(29,18,5,68,ink);
  box(30,18,2,68,slate);
  box(30,18,1,50,wall);
  box(28,68,7,18,shade);
  box(29,69,2,17,blue);
  line(29,17,35,8,ink,4);
  line(35,8,54,4,ink,4);
  line(30,17,35,8,slate,2);
  line(35,8,53,4,wall);
  poly(shade,44,5,59,4,62,8,44,9);
  box(45,9,16,2,gold);
  box(46,9,14,1,white);
  oval(53,10,11,7,"#ffc56832");
  poly("#ffd47718",46,10,59,10,64,46,32,46);

  // Roof tiles are laid in fans, then interrupted by a thicker ridge cap.
  function roof(x,y,w,h,temple=false) {
    const inset = Math.round(w/6);
    poly(night,x+inset,y,x+w-inset,y,x+w,y+h,x,y+h);
    poly(blue,x+inset,y,x+w-inset*2,y,x+w-2*inset+3,y+h,x,y+h);
    for(let j=1;j<h;j+=4) {
      const dx = Math.round(inset*(1-j/h));
      box(x+dx,y+j,w-2*dx,1,shade);
    }
    for(let j=2;j<w;j+=5) {
      const top = x+inset+j*(w-2*inset)/w;
      line(top,y,x+j,y+h,shade);
      line(top-1,y,x+j-1,y+h,j<w*0.62 ? slate:blue);
    }
    box(x+inset-2,y-1,w-inset*2+5,3,ink);
    box(x+inset-2,y-1,w-inset*2+5,1,temple ? gold:slate);
    box(x-1,y+h-1,w+3,4,ink);
    box(x-1,y+h-1,w+3,1,slate);
    for (let i=0; i<w; i+=5) box(x+i,y+h,2,1,blue);
    if (temple) for(const dir of [-1,1]) {
      const start = dir<0 ? x : x+w;
      for(let i=0;i<9;i++) {
        box(start-dir*i,y+h-Math.round(7/(i+1)),1,5,ink);
        box(start-dir*i,y+h-Math.round(7/(i+1)),1,1,gold);
      }
      line(start-dir*inset,y-5,start-dir*(inset+7),y+1,ink,3);
      line(start-dir*inset,y-5,start-dir*(inset+7),y+1,gold);
    }
  }
  function windowPane(x,y,w,h,lit) {
    box(x,y,w,h,ink);
    box(x+1,y+1,w-2,h-2,lit?gold:glass);
    box(x+1,y+1,w-2,2,lit?sand:blue);
    if(lit) box(x+1,y+3,w-2,Math.max(1,h-6),cream);
    else line(x+1,y+h-4,x+w-3,y+2,slate,2);
    box(x+Math.floor(w/2),y+1,1,h-2,wood);
    box(x,y+4,w,1,lit?tan:night);
    box(x,y+h,w,1,sand);
  }
  sprite("torii",88,76);
  for(const dir of [-1,1]) {
    const x = 41+dir*20;
    line(x,11,x+dir*4,68,ink,8);
    line(x+1,12,x+dir*4+1,67,brick,6);
    line(x+1,14,x+dir*4+1,66,red,4);
    line(x+1,20,x+dir*4+1,69,coral);
    box(x+dir*4-1,65,10,11,night);
    box(x+dir*4-1,65,10,1,gold);
    box(x-2,12,12,5,wood);
  }
  box(8,10,72,4,red);
  box(8,13,72,2,brick);
  box(13,24,63,6,brick);
  box(13,24,63,4,red);
  box(13,24,63,1,coral);
  poly(ink,0,1,16,5,72,5,87,1,84,8,70,11,17,11,3,8);
  box(12,5,64,1,slate);
  box(39,12,11,15,gold);
  box(40,13,9,13,ink);
  box(44,15,1,8,gold);
  for(let y=16;y<23;y+=3) box(42,y,5,1,gold);
  line(25,30,44,37,sand);
  line(44,37,65,30,sand);
  for(let i=0;i<5;i++) {
    const y=37-3*Math.abs(2-i);
    box(28+i*8,y,2,3,white);
    box(27+i*8,y+3,2,3,cream);
  }

  sprite("vending",31,48);
  box(1,1,29,46,ink);
  box(2,2,23,43,red);
  box(2,2,1,41,coral);
  box(25,2,4,43,brick);
  box(3,4,21,23,ink);
  box(4,5,19,21,white);
  for(let y=6;y<=20;y+=7) {
    for(let i=0;i<6;i++) {
      box(5+i*3,y,2,4,[red,coral,gold,glass,reflection][rand(5)]);
      box(5+i*3,y+1,1,2,cream);
    }
    box(4,y+4,19,2,glass);
    for(let x=5;x<23;x+=3) box(x,y+4,1,1,gold);
  }
  box(4,29,9,4,cream);
  box(16,28,7,7,night);
  box(17,29,5,2,"#7ef8cb");
  box(18,33,2,1,pink);
  box(5,37,16,5,brick);
  box(6,38,14,3,night);

  sprite("busstop",28,58);
  box(12,10,4,48,ink);
  box(13,10,1,48,sand);
  box(5,55,17,3,blue);
  oval(14,12,12,12,brick);
  oval(13,11,11,11,red);
  oval(13,11,9,9,cream);
  box(8,6,11,10,glass);
  box(9,7,9,4,reflection);
  box(11,6,5,1,white);
  for(const x of [9,16]) {
    box(x,12,2,2,white);
    box(x,16,2,2,ink);
  }
  box(6,24,16,21,shade);
  box(7,25,14,19,cream);
  box(7,25,14,4,blue);
  box(9,26,9,1,white);
  for(let y=30;y<44;y+=3) box(8,y,12,1,tan);
  box(11,29,1,15,red);

  sprite("sign",55,71);
  box(24,27,5,44,ink);
  box(25,27,2,44,slate);
  box(25,31,1,40,sand);
  box(1,1,53,31,night);
  box(2,2,51,28,cream);
  box(3,3,49,26,"#205394");
  box(15,8,3,19,white);
  poly(white,10,12,16,5,22,12);
  box(6,18,11,2,white);
  poly(white,9,14,4,19,9,24);
  // 山口
  box(26,9,10,6,white);
  box(28,9,6,4,"#205394");
  box(30,6,2,8,white);
  box(39,7,9,8,white);
  box(41,9,5,4,"#205394");
  box(25,17,23,1,reflection);
  // Route 9 shield, followed by a distance in kilometres.
  poly(cream,24,19,33,19,32,25,28,28,25,25);
  box(27,20,3,3,glass);
  box(28,21,1,1,cream);
  box(29,22,1,3,glass);
  box(35,20,1,5,white);
  box(37,20,1,3,white);
  box(37,22,3,1,white);
  box(39,20,1,5,white);
  box(42,21,1,4,white);
  box(43,23,1,1,white);
  box(44,22,1,1,white);
  box(44,24,1,1,white);
  box(46,22,4,1,white);
  for(const x of [46,48,50]) box(x,23,1,2,white);

  sprite("wind",102,125);
  poly(blue,49,46,52,46,56,125,46,125);
  poly(cream,49,46,51,46,52,125,46,125);
  for (let i=0; i<3; i++) {
    const a=i*2*Math.PI/3 + 0.53;
    const rotor=(d,w)=>[Math.round(50+d*Math.cos(a)-w*Math.sin(a)),Math.round(49+d*Math.sin(a)+w*Math.cos(a))];
    poly(wall,...rotor(0,0),...rotor(14,-4),...rotor(50,1),...rotor(15,2));
    line(...rotor(4,0),...rotor(49,1),cream,2);
    line(...rotor(46,1),...rotor(49,1),coral,2);
  }
  oval(50,49,5,5,tan);
  oval(49,48,4,4,white);

  sprite("lighthouse",46,90);
  poly(blue,14,27,32,27,40,90,6,90);
  poly(cream,14,27,24,27,26,90,6,90);
  for(const y of [40,68]) {
    const end=y===40?34:37;
    box(46-end,y,2*end-46,12,brick);
    box(46-end,y,end-22,12,red);
    box(46-end,y,3,12,coral);
  }
  for(const y of [32,57,81]) box(18,y,4,8,night);
  box(7,24,32,5,night);
  box(8,24,30,1,sand);
  box(13,11,20,13,wood);
  box(14,12,18,11,white);
  for(let x=14;x<=32;x+=6) box(x,12,1,11,brick);
  poly(brick,9,12,23,1,37,12);
  poly(red,10,12,23,1,23,12);
  box(22,0,2,7,ink);
  box(8,19,30,1,shade);
  for (let x=8;x<38;x+=5) box(x,20,1,4,shade);
  oval(22,18,22,8,"#fff18d30");
  oval(22,18,16,6,"#fff18d40");

  sprite("ferry",138,54);
  poly(shade,2,34,135,32,123,51,16,51);
  poly(cream,3,34,134,32,129,41,8,41);
  box(15,48,110,4,brick);
  box(19,23,96,11,wall);
  box(27,13,70,11,cream);
  box(24,12,76,2,night);
  box(15,22,103,2,blue);
  for(let x=21;x<115;x+=6) box(x,26,4,5,glass);
  for(let x=29;x<95;x+=5) box(x,15,4,4,blue);
  for(let x=16;x<125;x+=6) box(x,36,2,2,shade);
  box(73,3,15,9,red);
  box(73,3,15,3,night);
  box(35,0,2,12,night);
  line(18,19,35,0,shade);
  box(37,1,6,3,coral);
  box(104,17,2,6,ink);
  for(let i=0;i<40;i++) box(rand(131),51+rand(3),1+rand(7),1,white);

  // Shared bodywork for the two rear silhouettes.
  function sedan(name, paint, middle, dark) {
    sprite(name,62,42);
    oval(31,39,30,2,"#151628aa");
    for (const x of [7,46]) {
      box(x,28,9,13,ink);
      box(x,34,2,6,shade);
    }
    poly(ink,4,21,12,7,18,5,44,5,50,7,58,21,58,37,4,37);
    poly(middle,6,22,13,8,18,6,44,6,49,8,56,22,57,33,5,33);
    box(16,6,26,1,white);
    poly(night,10,19,16,8,46,8,52,19);
    poly(glass,12,18,17,9,45,9,50,18);
    poly(reflection,14,15,17,9,44,9,46,11,23,15);
    poly("#dbb4ae",18,9,38,9,26,11,17,11);
    for(const x of [18,37]) box(x,14,7,4,night);
    for(const x of [1,54]) {
      box(x,14,7,4,ink);
      box(x,14,6,2,middle);
    }
    box(27,16,9,2,red);
    box(6,19,48,3,paint);
    box(8,19,27,1,white);
    box(5,22,52,9,middle);
    box(5,23,52,6,dark);
    box(14,24,34,3,night);
    box(29,23,4,2,white);
    for(const x of [6,42]) {
      box(x,23,14,6,brick);
      box(x+1,23,12,4,red);
      box(x+1,24,10,1,pink);
      box(x===6?7:51,23,4,2,gold);
      box(x===6?16:43,27,3,1,white);
    }
    box(5,30,52,5,dark);
    box(5,30,50,2,paint);
    box(6,32,36,2,middle);
    box(24,27,14,7,shade);
    box(25,28,12,5,cream);
    for(let x=26;x<36;x+=3) box(x,30,2,2,glass);
    box(10,36,5,2,slate);
    box(11,36,3,1,ink);
    if (name==="taxi") {
      box(25,2,12,4,ink);
      box(26,1,10,4,gold);
      box(27,1,7,2,white);
      box(28,4,6,1,red);
    }
  }
  sedan("car","#fff6d9","#c7bdd0","#817a9b");
  sedan("taxi",cream,"#ef9a37","#bc5737");
  for (const name of ["car","taxi"]) {
    const taxi = name === "taxi";
    const paint = taxi ? "#ef9a37" : "#c7bdd0", dark = taxi ? "#bc5737" : "#817a9b";
    variant(name+"Front",name);
    // The hood, two sun visors and a driver replace the trunk and brake bar.
    box(24,15,13,4,glass);
    box(15,17,32,2,night);
    box(29,9,5,2,night);
    oval(21,14,3,3,ink);
    line(16,17,30,15,ink);
    line(32,17,44,15,ink);
    box(5,21,52,15,dark);
    poly(paint,13,18,48,18,56,23,6,23);
    poly(taxi?gold:white,15,19,46,19,37,21,10,22);
    box(6,22,50,1,taxi?cream:white);
    box(5,23,52,6,ink);
    for (const x of [7,42]) {
      box(x,23,13,5,sand);
      box(x,24,13,3,cream);
      box(x===7?11:43,24,8,3,white);
      box(x===7?6:53,24,3,4,gold);
    }
    for (const y of [23,25,27]) box(21,y,20,1,slate);
    box(29,24,4,3,white);
    box(5,29,52,3,paint);
    box(6,29,45,1,taxi?gold:white);
    box(10,32,42,3,night);
    for (const x of [9,47]) box(x,32,6,2,cream);
    box(23,30,16,6,ink);
    box(24,30,14,5,taxi?"#28565b":white);
    for(let x=25;x<37;x+=3) box(x,32,2,2,taxi?white:glass);
    box(9,36,7,2,ink);
  }

  sprite("van",56,46);
  oval(28,43,27,2,"#141426aa");
  for (const x of [9,39]) box(x,34,8,11,ink);
  box(7,4,42,37,ink);
  box(9,2,38,38,"#acb2c6");
  box(10,1,36,2,cream);
  box(8,4,40,2,"#d3d3d8");
  box(9,6,38,17,night);
  box(10,7,36,12,glass);
  poly(reflection,10,7,45,7,45,12,10,17);
  poly("#cba6a9",10,7,37,7,10,12);
  box(14,14,8,6,night);
  oval(17,14,3,3,ink);
  box(34,17,8,3,night);
  line(13,21,26,18,ink);
  line(31,21,43,18,ink);
  for(const x of [1,48]) {
    box(x,10,6,9,ink);
    box(x+1,11,3,6,blue);
    box(x,18,7,2,night);
  }
  box(8,23,38,4,cream);
  box(8,27,40,8,blue);
  box(9,28,38,6,ink);
  box(10,29,36,1,slate);
  box(10,31,36,1,slate);
  for(const x of [9,37]) {
    box(x,28,10,6,gold);
    box(x+1,29,8,4,white);
    oval(x+4,31,10,7,"#fff5aa2b");
    box(x,35,9,1,cream);
  }
  box(8,37,40,3,shade);
  box(22,35,12,5,gold);
  for(let x=23;x<33;x+=3) box(x,37,2,2,wood);

  // A little flatbed, carrying produce crates tied down with canvas straps.
  variant("vanRear","van");
  box(8,6,40,34,"#acb2c6");
  box(10,7,36,13,blue);
  box(11,8,34,10,glass);
  poly(reflection,12,8,40,8,11,13);
  for (const x of [14,35]) box(x,14,7,5,night);
  for (let x=11;x<46;x+=11) box(x,6,2,15,cream);
  box(9,18,38,3,cream);
  for (const x of [10,29]) {
    box(x,16,17,9,wood);
    box(x,17,16,7,sand);
    box(x+5,18,6,2,wood);
    box(x+1,16,15,1,gold);
    line(x,22,x+16,22,tan);
  }
  box(7,23,42,18,ink);
  box(8,24,40,10,"#acb2c6");
  box(8,24,39,2,white);
  box(12,27,32,4,slate);
  box(13,28,30,3,"#ddd3d0");
  for(const x of [9,39]) {
    box(x,35,8,4,brick);
    box(x+1,35,6,3,red);
    box(x+2,35,4,1,pink);
    box(x,25,3,4,blue);
    box(x+1,25,1,3,white);
  }
  for(const x of [15,37]) box(x,32,4,3,blue);
  box(22,35,12,5,gold);
  for(let x=23;x<33;x+=3) box(x,37,2,2,wood);

  sprite("bike",28,48);
  box(10,30,8,18,ink);
  box(12,34,4,14,shade);
  box(7,32,14,6,night);
  box(8,33,12,4,red);
  box(9,33,10,1,pink);
  box(10,37,8,5,cream);
  box(7,37,2,8,blue);
  box(19,37,2,8,blue);
  box(21,36,3,7,slate);
  box(2,19,24,4,ink);
  for(const x of [1,23]) {
    box(x,13,4,3,night);
    box(x,14,3,1,wall);
    box(x+1,16,1,4,ink);
    box(x,31,4,2,gold);
  }
  poly(ink,2,23,5,15,9,11,20,11,24,16,26,23,21,31,7,31);
  box(7,14,14,15,blue);
  box(8,14,12,4,slate);
  box(9,17,10,1,gold);
  box(6,28,16,3,night);
  oval(14,7,7,7,ink);
  oval(14,6,6,6,cream);
  box(9,4,10,2,red);
  box(10,9,9,2,slate);

  variant("bikeFront","bike");
  oval(14,7,6,4,ink);
  box(10,5,9,3,glass);
  line(10,6,15,5,reflection);
  box(13,14,2,6,night);
  box(5,29,19,14,ink);
  for (const x of [7,19]) {
    box(x,29,2,13,slate);
    box(x,31,1,8,cream);
    box(x===7?4:20,25,4,3,gold);
  }
  oval(14,26,7,8,night);
  oval(14,25,5,5,slate);
  oval(14,25,4,4,cream);
  oval(14,24,3,3,white);
  oval(14,34,4,3,red);
  box(12,32,4,1,pink);
  box(11,35,6,8,ink);
  box(12,36,2,9,shade);

  sprite("cone",22,25);
  box(0,22,22,3,ink);
  box(1,21,20,2,brick);
  poly(brick,3,22,9,1,12,1,18,22);
  poly(red,4,22,9,1,11,1,14,22);
  line(9,2,5,19,coral);
  box(8,7,6,4,cream);
  box(6,15,10,4,cream);
  // Low shoulder vegetation and landmarks.
  sprite("grass",56,37);
  for (let i=0;i<64;i++) {
    const x = 14+rand(26), dx=rand(30)-15, y=3+rand(24);
    const stem = ["#555249","#81804a",sand,"#bca55d"][rand(4)];
    line(x,36,x+Math.round(dx*0.4),Math.round(18+y/2),stem);
    line(x+Math.round(dx*0.4),Math.round(18+y/2),x+dx,y,stem);
    if (y<13) line(x+dx,y,x+dx+Math.round(dx*0.3),y-4,rand(2)?cream:wall,2);
  }
  sprite("hydrangea",54,32);
  for(let j=0;j<100;j++) {
    const x = 6+rand(42), y = 10+rand(20)+Math.abs(Math.round((x-26)/3));
    oval(x,y,4,3,["#1f3046","#2d4a50","#41655e","#638058"][rand(4)]);
    line(x-3,y-2,x+3,y+2,"#78805b");
  }
  for(const [x,y] of [[10,18],[22,23],[32,12],[20,10],[43,23],[8,25],[38,18]]) {
    const petals=rand(2)?["#443264","#7857a5","#bb85c4","#eaabde"]:["#303569","#516aa1","#819cd7","#bfe2fb"];
    oval(x,y,6,5,petals[0]);
    for(let i=0;i<48;i++) {
      const u=rand(11)-6, v=rand(9)-5;
      if(u*u+v*v>35) continue;
      const level=Math.max(0,Math.min(3,Math.round(1.8-(u+v)/4)+rand(3)-1));
      box(x+u,y+v,2,2,petals[level]);
    }
    box(x-2,y-4,1,1,white);
  }

  sprite("post",19,36);
  box(3,3,13,31,brick);
  box(4,3,8,30,red);
  box(4,3,2,29,coral);
  oval(9,4,8,4,red);
  box(2,4,15,2,brick);
  box(4,2,7,1,coral);
  box(5,7,9,3,ink);
  box(5,7,9,1,wood);
  box(6,12,7,1,white);
  box(6,14,7,1,white);
  box(9,14,1,4,white);
  box(5,20,8,6,cream);
  box(6,21,5,1,wood);
  box(6,23,3,1,tan);
  box(2,32,15,3,ink);
  box(2,32,15,1,coral);
  box(0,34,19,2,blue);

  sprite("crossing",42,82);
  box(18,10,6,72,ink);
  for(let y=13; y<82; y+=10) {
    line(18,y+3,21,y,gold,3);
    line(18,y+4,21,y+1,sand);
  }
  for(const d of [-1,1]) {
    line(18-14*d,1,18+14*d,21,ink,6);
    line(19-14*d,2,19+14*d,22,gold,4);
    for (const k of [-10,7]) {
      line(19+k*d,12+Math.round(k*0.7),19+(k+3)*d,14+Math.round(k*0.7),ink,4);
    }
  }
  box(5,31,32,5,ink);
  for(const x of [10,32]) {
    oval(x,33,8,8,ink);
    oval(x,33,6,6,shade);
    oval(x,33,5,5,x===10?red:wood);
    if(x===10) {
      oval(x,33,3,3,coral);
      oval(x-1,32,2,2,gold);
      oval(x,33,10,10,"#f9575133");
    }
    box(x-5,27,11,1,blue);
  }
  box(13,44,17,12,ink);
  box(14,45,15,10,cream);
  poly(red,15,49,23,46,23,48,28,48,28,51,23,51,23,53);
  box(15,77,12,5,blue);
  box(16,78,2,4,slate);

  // Trees at the snow line, with a deep cap along each tier of boughs.
  sprite("snowpine",62,108);
  const ice = "#a6c4df", snow = "#f0f2e8";
  box(27,54,8,54,ink);
  box(28,91,2,17,wood);
  oval(31,106,14,2,ice);
  oval(28,105,10,1,snow);
  for(let i=8;i>=0;i--) {
    const y=2+9*i, radius=6+i*2.7;
    for(const dir of [-1,1]) {
      const end = 31+dir*Math.round(radius-rand(3));
      poly("#20374a",31,y, end,y+19, 31,y+23);
      for(let j=0;j<20;j++) {
        const x=Math.round(31+(end-31)*j/19), h=y+Math.floor(14*j/19);
        const base=h+3+rand(4);
        line(x,base,x+dir*(1+rand(3)),base+5,"#284259",2);
        line(x,h,x+dir*2,base+1,dir<0?"#466681":blue,2);
        box(x,h-1,2,3+rand(3),ice);
        box(x,h-1,2,1+rand(2),dir<0?snow:"#cbdbe8");
        if(rand(4)===0) box(x,h+4,1,2+rand(3),ice);
      }
    }
    oval(30,y+5,Math.round(2+i*.65),5,ice);
    oval(29,y+4,Math.round(1+i*.5),4,snow);
  }

  // Snow also settles in bands on the tips visible between the tiers.
  for(let i=0;i<=8;i++) {
    const y=14+i*9, radius=5+i*2.65;
    for(const d of [-1,1]) {
      for(let j=0; j<radius; j++) {
        const x=30+d*j, h=y+Math.round((j/radius)**1.5*10);
        if (j>2 && rand(9)===0) continue;
        box(x,h,2,3+rand(3),d>0?"#829eba":ice);
        box(x,h,2,1+rand(2),d>0?ice:snow);
      }
    }
  }

  sprite("cactus",45,79);
  const cactusDark="#355258", cactusMid="#478269", cactusSun="#8daf66";
  function stalk(x,y,r,end) {
    oval(x,y,r,r,cactusDark);
    box(x-r,y,2*r+1,end-y,cactusDark);
    oval(x-1,y,r-1,r-1,cactusMid);
    box(x-r+1,y,2*r-3,end-y,cactusMid);
    box(x-r+1,y-1,2,end-y,cactusSun);
    box(x+1,y,1,end-y,cactusDark);
    box(x-1,y,1,end-y-2,cactusSun);
    for(let i=y+3;i<end;i+=5) {
      box(x-r,i,1,1,cream);
      box(x-1,i+2,1,1,cream);
      box(x+r-2,i,1,1,cactusSun);
    }
  }
  for (const [x,y,h,dir] of [[6,24,45,1],[38,34,54,-1]]) {
    stalk(x,y,4,h);
    line(x-4,h,20,h+6,cactusDark,8);
    line(x-3,h-1,20,h+5,cactusMid,6);
    line(x-3,h-1,20,h+5,cactusSun,2);
    line(x-4,h+1,x-dir*3,h+3,cactusMid,2);
  }
  stalk(22,9,7,79);
  for(const [x,y] of [[17,3],[21,2],[8,20],[39,29]]) {
    oval(x,y,2,2,brick);
    box(x-1,y-1,2,2,coral);
    box(x,y-2,1,1,gold);
  }
  for(let j=0;j<6;j++) line(30,78,30+rand(13),69+rand(8),tan);

  const palm=depthPainter();
  c=palm.start(sprite("palm",88,105));
  for(let y=29;y<=104;y++) {
    const x=35+Math.round(8*((y-29)/75)**2), r=Math.floor(2+y*.034);
    box(x-r,y,r*2+1,1,wood);
    box(x-r,y,r+1,1,tan);
    box(x-r,y,1,1,sand);
    if(y%6===0) line(x-r,y-1,x+r,y,shade);
  }
  // Drooping fronds branch out along a bowed midrib.
  for(const [dx,dy,bow] of [[-18,26,19],[28,24,23],[-34,14,16],[47,10,19],
      [6,-23,7],[-24,-16,14],[33,-14,13],[-32,-5,12],[41,-2,21],[-22,18,18],[16,19,18]]) {
    if(dx===-18||dx===6||dx===-22)c=palm.layer(dx===-18?.028:dx===6?0:-.037);
    let lastX=35,lastY=29;
    for(let i=1;i<=20;i++) {
      const t=i/20, x=Math.round(35+dx*t), y=Math.round(29+dy*t-4*bow*t*(1-t));
      const drape=Math.round(9*Math.sin(t*Math.PI))+rand(3);
      const sunlit=dx<0 || dy<0;
      const color=sunlit?"#467059":"#2a5155";
      line(x,y,x+Math.sign(dx)*2,y+drape,i%4?color:"#203a49",2);
      line(lastX,lastY,x,y,sunlit?"#bca456":"#76844d",2);
      lastX=x;
      lastY=y;
    }
  }
  for(const [x,y] of [[38,30],[31,32],[35,33]]) {
    oval(x,y,3,4,wood);
    oval(x-1,y-1,2,2,tan);
  }

  palm.finish();

  sprite("sunflower",68,45);
  for(let i=0;i<9;i++) {
    const x=6+7*i, y=6+rand(16);
    line(x,y,x+rand(5)-2,44,"#456247",2);
    for(let j=0;j<3;j++) {
      const h=y+8+6*j, tip=x+((j+i)%2?8:-8);
      poly(j%2?"#54804c":"#819749",x,h+5,tip,h-2,tip,h+3);
      line(x,h+5,tip,h-2,"#426446");
    }
    oval(x,y,5,5,"#e98832");
    for(let k=0;k<8;k++) {
      const a=Math.PI*k/4;
      line(x,y,x+Math.round(5*Math.cos(a)),y+Math.round(5*Math.sin(a)),"#fbd35a",2);
    }
    oval(x,y,3,3,wood);
    oval(x+1,y+1,2,2,shade);
    box(x-1,y-1,2,1,sand);
  }

  // Abandoned checkpoints and the old cargo route.
  sprite("sandbags",78,27);
  for(let row=0;row<4;row++) {
    const count=row%2?4:5, y=20-row*6;
    for(let i=0;i<count;i++) {
      const x=i*15+(row%2?8:1), h=y-rand(2);
      box(x,h+1,15,5,shade);
      box(x+1,h,13,7,wood);
      box(x+1,h,12,5,"#a68467");
      box(x+2,h+1,10,3,"#b59c71");
      box(x+2,h,9,1,wall);
      box(x+1,h+1,1,3,sand);
      box(x+12,h+3,2,1,wood);
      box(x+rand(9)+3,h+rand(2)+1,1,1,"#8c765f");
    }
  }
  sprite("ruin",98,91);
  for(const [x,y] of [[13,9],[23,1],[28,14],[62,28],[84,18]]) {
    line(x,46,x,y,ink);
    line(x,y,x-5,y+4,wood);
  }
  // Cut-away floors behind the uneven brick facade.
  poly(night,9,89,9,31,16,22,35,17,36,35,46,44,61,41,66,28,78,21,89,29,89,89);
  box(12,35,67,4,blue);
  box(16,56,67,4,shade);
  poly("#88544e",6,88,6,13,13,13,13,6,23,6,23,11,32,11,32,19,37,19,37,34,
    30,36,30,48,42,55,50,66,67,58,67,31,75,31,75,23,85,23,85,88);
  for(let y=8;y<86;y+=4) {
    for(let x=8+(y%8);x<84;x+=8) {
      if((x<31&&y>18)||(x<22&&y>8)||(x>68&&y>34)||y>67)
        box(x,y,6,3,rand(2)?tan:"#a2695e");
    }
  }
  for(const [x,y] of [[12,18],[13,42],[71,39],[14,66],[70,66]]) {
    box(x,y,11,16,ink);
    box(x,y,10,1,sand);
    line(x+3,y+3,x+9,y+7,blue);
    box(x+5,y+1,1,8,wood);
    box(x-1,y+16,13,2,shade);
  }
  box(6,57,29,4,shade);
  box(6,57,29,1,sand);
  line(31,57,49,72,shade,3);
  line(56,66,76,47,wood,2);
  box(39,72,13,16,night);
  for(let j=0;j<63;j++) {
    const x=5+rand(88), y=84+rand(5)-Math.max(0,12-Math.floor(Math.abs(x-55)/2));
    oval(x,y,3+rand(2),2,rand(2)?shade:wood);
    box(x-2,y-2,4,1,rand(2)?tan:slate);
  }

  sprite("convoy",70,68);
  const olive="#696d4f", green="#444e44", canvas="#968556", khaki="#c4a667";
  oval(35,65,34,2,"#141528a0");
  box(7,8,56,47,ink);
  for (const x of [8,49]) {
    box(x,48,13,19,ink);
    for(let j=0;j<3;j++) box(x+2+4*j,57,2,9,shade);
    box(x-1,51,15,10,night);
    box(x,59,13,1,blue);
  }
  box(22,54,26,6,shade);
  oval(35,58,6,4,night);
  poly(ink,7,39,7,9,12,3,21,1,49,1,58,3,62,9,62,39);
  poly(olive,8,37,8,10,12,4,22,2,48,2,57,4,61,10,61,37);
  poly(canvas,8,36,8,10,12,4,22,2,48,2,57,4,47,5,24,4,12,7,11,36);
  for(const x of [1,63]) {
    box(x,18,6,9,night);
    box(x+1,19,3,6,blue);
    box(x,26,7,2,ink);
  }
  box(12,11,46,26,green);
  box(15,14,40,23,night);
  box(20,19,30,13,shade);
  box(23,21,24,8,glass);
  box(33,21,2,9,night);
  for(const x of [16,43]) {
    box(x,27,11,9,wood);
    box(x,27,11,2,tan);
    line(x+1,28,x+8,34,sand);
  }
  box(13,9,44,6,green);
  box(13,9,44,4,canvas);
  box(15,9,37,1,khaki);
  for(const x of [15,27,41,54]) box(x,8,2,7,green);
  box(8,35,54,16,green);
  for(let y=35;y<50;y+=5) {
    box(9,y,52,4,olive);
    box(9,y,50,1,canvas);
  }
  for(const x of [11,22,46,57]) {
    box(x,35,3,16,green);
    box(x,35,1,15,canvas);
    box(x,46,2,2,shade);
  }
  box(7,50,56,6,night);
  for(const x of [10,50]) {
    box(x,51,10,4,brick);
    box(x,51,7,3,red);
    box(x+1,51,5,1,pink);
    box(x+7,51,3,2,gold);
  }
  box(29,50,12,5,wall);
  for(let x=30;x<40;x+=3) box(x,52,2,2,green);
  box(7,56,56,2,green);

  variant("convoyFront","convoy");
  box(8,8,54,49,green);
  box(10,8,50,3,khaki);
  box(10,11,50,22,olive);
  box(9,12,52,20,night);
  for(const x of [11,36]) {
    box(x,14,23,15,glass);
    poly(reflection,x,14,x+22,14,x+22,17,x,24);
    poly("#dbb4ae",x,14,x+15,14,x,18);
    line(x+1,28,x+18,24,ink);
    box(x+5,9,4,1,gold);
  }
  oval(21,22,4,4,night);
  box(14,26,14,4,night);
  box(8,32,54,3,canvas);
  box(9,32,45,1,khaki);
  box(10,35,50,7,olive);
  box(18,37,34,19,green);
  box(20,38,30,17,night);
  for(let x=21;x<49;x+=4) box(x,39,2,15,olive);
  for(const x of [8,49]) {
    box(x,43,13,12,ink);
    box(x,43,13,2,canvas);
    box(x+1,45,11,9,green);
    oval(x+6,50,4,4,shade);
    oval(x+6,50,3,3,cream);
    box(x+4,48,4,2,white);
    box(x+3,39,6,2,gold);
  }
  box(6,55,58,5,green);
  box(6,55,58,2,olive);
  box(28,54,14,6,night);
  for(let x=30;x<41;x+=3) box(x,56,2,2,white);
  const tracks=paintLandmarks({sprite,box,line,poly,oval,roof,windowPane,rand},
    {ink,shade,blue,slate,night,gold,cream,white,brick,red,coral,wood,sand,tan,wall,pink,glass,reflection});
  animations.set(objects,tracks);
  for(const {name,frames} of tracks) objects[name]=frames[0];
  return objects;
}
