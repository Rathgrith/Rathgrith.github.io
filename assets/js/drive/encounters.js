// Both the scenery pass and the audio cues use the same world-space sites.
// Times are simulation seconds. Pausing the engine loop freezes the scene.
import {area,clamp,ease,LENGTH,mix,pulloutWidth,sectorAt,warAt,wrap} from "./road.js";
import {leftEdge,rightEdge} from "./frame.js";
import {toned} from "./layers.js";
import {light} from "./light.js";
import {box,line} from "./sky.js";

const {floor, max, min, round, sin}=Math;
const railX=7.78, halfCar=1.33, carLength=13;
const ink="#211d35", shade="#3c3a55", steel="#706d83", fog="#ada9af";
const cream="#ffe5b0", white="#fff7d7", gold="#ffae31", ruby="#c7413d";
const blue="#38849a", green="#18615f", mint="#52b492", pine="#183e49";

// Reserve a strip on dry land. No tracks on bridges, at a fork mouth or
// inside the two tunnel profiles. Catenary masts sit beyond the far rail.
const lines=new Set(["bay","port","cape","coast","field","garden"]);
function railway(s,i) {
  if(!lines.has(area(s,i).name))return null;
  const a=[6,334,135,136,12][wrap(i,5)];
  const base=i*LENGTH;
  const start=base+a,end=base+min(608,a+405);
  if(warAt(s,start)>.02||warAt(s,end)>.02)return null;
  return {start,end};
}

export function railwaySetback(s,d,offset) {
  if(offset<5.83||offset>11)return offset;
  const track=railway(s,sectorAt(d));
  if(!track||d<track.start-13||d>track.end+9)return offset;
  return 11+(offset-5.83)*.62;
}

function party(s,i) {
  const name=area(s,i).name;
  const at={grove:117,town:234,city:134,village:wrap(i,5)===1?117:234,lake:186}[name];
  if(at===undefined||s.storm>.12||s.dust>.32||s.snow>.25)return null;
  const d=i*LENGTH+at;
  if(warAt(s,d)>.05)return null;
  const night=s.night>.42;
  if(s.rain>.2&&!night)return null;
  // On the lake road the entire group stays on the landward pavement.
  const side=name==="lake"?1:-1;
  const x=side*(5.52+(side<0?pulloutWidth(s,d):0));
  const since=s.time-s.honkAt;
  const gap=d-s.distance;
  const wave=gap<76&&(s.horn||since>=0&&since<5&&gap+since*max(0,s.v)<83);
  return {d,night,wave,x};
}

// Start one service on entry, including after a map jump. No game-state
// writes from drawing: photographs and duplicate views cannot dispatch it.
const services=new WeakMap(), greeted=new WeakMap();
function timetable(s,track) {
  const trip=services.get(s);
  const start=trip?.start===track.start?trip.time:0;
  const front=track.end-30-(s.time-start)*16;
  return front<track.start-carLength*2-1?null:front;
}

export function encounterCue(s) {
  const site=party(s,s.index);
  if(!site||site.d-s.distance>85)greeted.delete(s);
  if(site) {
    const gap=site.d-s.distance;
    if(gap>3&&gap<74){
      if(site.wave){
        greeted.set(s,site.d);
        return {id:"wave"+site.d,message:site.night?"The lanterns bob in reply!":"The whole class waves back!",audio:"chime"};
      }
      if(greeted.get(s)===site.d)return null;
      return {id:"parade"+site.d,message:site.night?"Lantern procession · Honk to say hello":"School outing · Honk to say hello"};
    }
  }
  const track=railway(s,s.index);
  if(!track||s.distance<track.start-16||s.distance>=track.end){
    services.delete(s);
    return null;
  }
  let trip=services.get(s);
  if(!trip||trip.start!==track.start||s.time<trip.time||Math.abs(s.distance-trip.last)>45) {
    // New drives approach a train from behind the horizon; map jumps
    // further along the line see the same service a little closer in.
    trip={start:track.start,time:s.time,last:s.distance,waiting:true};
    services.set(s,trip);
  }
  if(trip.waiting){
    // Browsing the stereo before pulling away must not cost the encounter.
    trip.time=s.time;
    trip.waiting=s.v<.2;
  }
  trip.last=s.distance;
  const head=timetable(s,track);
  if(head!==null&&head-s.distance>6&&head-s.distance<=91) {
    return {id:"train"+track.start,message:"Local train on the right",audio:"train"};
  }
  return null;
}

export function encounters(s,items) {
  for(const i of [s.index,s.index+1]) {
    const site=party(s,i);
    if(site) {
      const z=site.d-s.distance;
      if(z>1.95&&z<164)items.push({key:"encounter",type:"outing",offset:site.x,z,site});
    }
    const track=railway(s,i);
    if(!track||track.start>s.distance+216||track.end<s.distance+2)continue;
    const head=timetable(s,track);
    // Short sections share the road's depth sort and floor clipping. In
    // particular a passing van can obscure just part of a carriage.
    const first=max(0,floor((s.distance+2-track.start)/4));
    for(let j=first;track.start+j*4<min(track.end,s.distance+216);j++){
      const d=track.start+j*4;
      const z=max(2,d-s.distance),end=min(d+4,track.end)-s.distance;
      if(end<=z)continue;
      items.push({key:"encounter",type:"track",z,end,offset:railX,
        post:j%6===0&&d-s.distance>=2,head:head===null?null:head-s.distance,
        fade:ease((d+4-track.start)/16)*ease((track.end-d)/16)*ease((216-z)/30)});
    }
  }
}

function paint(w,h) {
  const canvas=document.createElement("canvas");
  canvas.width=w;canvas.height=h;
  const c=canvas.getContext("2d");
  const rect=(x,y,w,h,color)=>box(c,x,y,w,h,color);
  const stroke=(x,y,u,v,col,size)=>line(c,x,y,u,v,col,size);
  function oval(x,y,rx,ry,col) {
    for(let j=-ry;j<=ry;j++){
      const r=round(rx*Math.sqrt(1-(j/ry)**2));
      rect(x-r,y+j,r*2+1,1,col);
    }
  }
  return {canvas,rect,stroke,oval};
}

const windows=(night)=>night?["#ffc86c","#ffa74d","#ce7348","#96e4ed"]:["#91c2d4","#84a9bd","#547a98","#ffe19e"];

// Four-colour enamel, fluted steel skirts and a destination roll. 40 texels
// per metre, including a sprung diamond pantograph touching the contact wire.
function cab(night) {
  const {canvas,rect:r,stroke:l,oval:o}=paint(106,190);
  const [glass,sky,shadow,glint]=windows(night);
  r(9,152,88,21,ink);r(20,174,66,7,shade);
  for(const x of [22,70]) {
    r(x,160,15,30,ink);r(x+3,166,3,23,steel);
    r(x+7,177,5,8,shade);
  }
  r(3,58,100,108,ink);r(0,66,106,89,ink);
  r(7,49,92,16,ink);r(12,45,82,9,ink);
  r(8,52,90,9,steel);r(14,47,78,5,fog);
  r(5,58,96,100,green);r(2,67,102,85,mint);
  r(4,68,98,72,cream);r(4,128,98,23,green);
  r(5,130,96,3,mint);r(6,141,94,4,gold);
  r(4,150,97,9,pine);r(6,161,95,4,fog);
  for(const x of [8,65]) {
    r(x,79,33,47,green);r(x+2,81,29,42,ink);
    r(x+4,83,25,37,shadow);r(x+4,83,25,19,sky);
    r(x+4,83,25,6,glass);r(x+4,88,15,2,glint);
    l(x+4,106,x+25,85,"#fff0ba55",3);
    r(x+3,103,26,2,shade);
    r(x+3,117,27,4,shade);
    l(x+15,118,x+6,103,ink,2);
    o(x+15,66,10,10,pine);o(x+15,66,7,7,gold);o(x+15,66,5,5,white);
    o(x+15,153,5,5,ink);o(x+15,153,3,3,ruby);
    r(x+6,167,22,10,steel);r(x+8,167,19,3,fog);
    for(let y=171;y<177;y+=3)r(x+8,y,17,1,shade);
  }
  o(83,106,5,6,ink);r(80,106,7,6,"#d98f66");r(75,101,14,3,ink);
  r(74,112,17,5,pine);r(80,112,6,4,white);
  r(42,73,22,88,pine);r(44,76,18,80,cream);
  r(45,79,16,43,ink);r(47,82,12,37,sky);
  r(45,125,16,31,green);r(47,127,4,7,white);r(47,141,12,4,gold);
  r(34,55,38,19,ink);r(36,57,34,15,white);
  // 普通 (local) on a backlit linen roll.
  r(41,59,2,2,ink);r(47,59,2,2,ink);
  for(const y of [61,65])r(39,y,12,1,ink);
  for(const x of [40,43,46,49])r(x,62,1,3,ink);
  r(40,67,10,4,ink);r(42,68,6,1,white);r(42,70,6,1,white);
  r(54,59,2,2,ink);r(54,63,2,6,ink);
  l(53,70,56,68,ink);r(56,70,12,1,ink);
  r(58,59,9,1,ink);l(65,60,62,62,ink);
  for(const y of [62,64,66])r(58,y,9,1,ink);
  for(const x of [58,62,66])r(x,62,1,7,ink);
  r(42,164,22,14,ink);r(47,166,12,5,steel);
  l(38,165,45,182,ink,3);l(65,165,61,182,ink,3);
  return canvas;
}

function carriage(night) {
  const {canvas,rect:r,stroke:l,oval:o}=paint(520,190);
  const [glass,sky,shadow,glint]=windows(night);
  r(12,153,495,14,ink);
  for(const x of [41,393]) {
    for(const a of [x,x+54]) {
      o(a+15,175,15,14,ink);o(a+15,175,11,10,steel);o(a+15,175,8,8,ink);
    }
    r(x,162,84,14,shade);r(x+2,163,80,4,steel);
    for(let a=x+8;a<x+80;a+=20)r(a,169,13,4,ink);
  }
  for(let x=131;x<377;x+=42) {
    r(x,162,37,17,ink);r(x+2,162,32,14,shade);
    for(let a=x+5;a<x+31;a+=5)r(a,163,2,12,steel);
  }
  r(0,55,520,110,ink);r(3,47,514,14,ink);
  r(5,50,510,8,steel);r(7,50,505,2,fog);
  for(let x=26;x<490;x+=93){
    r(x,37,67,12,ink);r(x+2,39,62,7,fog);
    r(x+4,41,57,5,steel);
    for(let k=6;k<57;k+=5)r(x+k,42,3,4,shade);
  }
  for(const x of [190,238])r(x,32,11,12,shade);
  r(180,30,78,4,ink);
  for(const x of [180,251]){
    l(216,2,x,16,ink,3);l(x,16,216,30,ink,3);
    l(x,16,216,30,steel,1);
  }
  r(195,0,45,4,ink);r(198,0,39,1,fog);
  r(2,58,516,99,green);r(2,62,516,4,mint);
  r(3,69,514,59,cream);r(3,72,514,4,white);
  r(3,129,514,4,mint);r(3,142,514,5,gold);r(3,158,514,3,steel);
  for(let x=7;x<512;x+=16)r(x,153,3,2,pine);
  function window(x,w,i) {
    r(x,79,w,45,pine);r(x+2,81,w-4,40,ink);
    r(x+4,83,w-8,35,shadow);r(x+4,83,w-8,21,sky);
    r(x+4,83,w-8,10,glass);r(x+4,85,w-8,2,night?white:glint);
    if(i%4!==0) {
      const a=x+floor(w*.5);
      r(a-7,110,17,8,i%2?green:shade);
      o(a,103,6,8,ink);r(a-6,104,5,6,"#c48261");
      r(a-6,100,9,4,ink);
    }
    if(i%2)l(x+4,106,x+19,91,"#ffffff5e",2);
    r(x+2,96,w-4,2,steel);
    if(w>35)r(x+floor(w/2),82,2,36,shade);
    r(x,124,w,2,fog);
  }
  for(const x of [8,478])window(x,33,0);
  for(const x of [48,237,426]) {
    r(x,69,46,92,pine);r(x+2,71,42,86,fog);
    for(let j=0;j<2;j++){
      const a=x+3+j*21;
      r(a,74,19,80,cream);r(a,128,19,26,green);
      r(a,142,19,5,gold);window(a+1,17,0);
      r(a+4,125,6,4,steel);
    }
    r(x+5,155,36,3,steel);r(x+11,60,23,6,ink);r(x+13,61,18,4,gold);
  }
  for(const x of [100,289]){
    for(let j=0;j<3;j++)window(x+45*j,40,j+x);
    for(let j=2;j<15;j+=3)r(x+j,136,2,4,white);
  }
  return canvas;
}

let daylight,moonlight;
export function drawEncounter(c,s,cam,item,mist,night) {
  if(c.globalAlpha<.01)return;
  c.save();
  c.imageSmoothingEnabled=false;
  const dark=item.site?.night??(night>.42);
  const art=dark?(moonlight??=textures(true)):(daylight??=textures(false));
  if(item.type==="outing")drawParty(c,s,cam,item,mist,night,art);
  else drawTrain(c,cam,item,mist,night,art);
  c.restore();
}

function textures(night) {
  return {front:cab(night),side:carriage(night),party:[]};
}

// The ballast and sleepers follow the same grade as the road. The carriage
// sides use perspective-correct columns rather than stretching a billboard.
function drawTrain(c,cam,item,mist,night,art){
  const {z,end,head,offset:x}=item;
  const a=cam.project(z),b=cam.project(end);
  if(min(a.x+(x-2)*a.f,b.x+(x-2)*b.f)>rightEdge||max(a.x+(x+2)*a.f,b.x+(x+2)*b.f)<leftEdge)return;
  c.globalAlpha*=item.fade;
  const alpha=c.globalAlpha;
  const dark=night>.42;
  const rail=dark?"#8d84a0":"#ddd4b9",stone=dark?"#47435c":"#7c7071";
  const n=max(1,round(a.y)-round(b.y));
  for(let j=0;j<n;j++) {
    const t=(j+.5)/n;
    const f=mix(b.f,a.f,t),u=mix(b.x,a.x,t)+x*f;
    const y=round(b.y)+j;
    const depth=end-(end-z)*(1-t*a.f/f);
    const sleeper=wrap(end-depth,.8)<.25;
    const stripe=(p,q,col)=>box(c,u+p*f,y,max(1,q*f),1,col);
    stripe(-1.73,3.46,stone);
    if(sleeper)stripe(-1.28,2.56,shade);
    for(const dx of [-.54,.54]) {
      stripe(dx-.09,.17,ink);stripe(dx-.06,.08,rail);
    }
    if(head!==null&&depth>=head&&depth<head+2*carLength+.33)stripe(-1.45,2.98,"#180f30aa");
  }
  if(item.post) {
    const u=a.x+(x+1.77)*a.f;
    box(c,u-.08*a.f,a.y-5.55*a.f,max(1,.16*a.f),5.55*a.f,shade);
    if(a.f>9)box(c,u-.08*a.f,a.y-5.55*a.f,max(1,.045*a.f),5.55*a.f,fog);
    box(c,u-2.07*a.f,a.y-5.28*a.f,2.18*a.f,max(1,.11*a.f),steel);
    line(c,u,a.y-4.49*a.f,u-1.08*a.f,a.y-5.25*a.f,shade,max(1,round(.07*a.f)));
    box(c,u-1.83*a.f,a.y-5.28*a.f,max(1,.11*a.f),.55*a.f,shade);
    for(let j=0;j<3;j++)box(c,u-1.91*a.f,a.y-(5.18-j*.12)*a.f,max(1,.25*a.f),max(1,.07*a.f),rail);
  }
  for(const h of [4.76,5.28])line(c,a.x+x*a.f,a.y-h*a.f,b.x+x*b.f,b.y-h*b.f,shade);
  if(head===null||head>=end||head+27<z)return;
  for(let k=1;k>=0;k--) {
    const start=head+k*(carLength+.33);
    const from=max(start,z),to=min(start+carLength,end);
    if(to<=from)continue;
    const near=cam.project(from),far=cam.project(to);
    const sheet=toned(art.side,mist,night);
    for(const sign of [-1,1]) {
      const edge=x+sign*halfCar;
      const u=near.x+edge*near.f,v=far.x+edge*far.f;
      if((v-u)*sign<=0)continue;
      const lo=max(leftEdge,round(min(u,v))),hi=min(rightEdge,round(max(u,v)));
      for(let i=lo;i<hi;i++) {
        const t=clamp((i+.5-u)/(v-u));
        const f=mix(near.f,far.f,t),y=mix(near.y,far.y,t);
        const texel=min(sheet.width-1,floor((from-start+(to-from)*t*far.f/f)*sheet.width/carLength));
        c.drawImage(sheet,texel,0,1,sheet.height,i,round(y-4.75*f),1,max(1,round(4.75*f)));
      }
    }
    if(start<z)continue;
    const f=near.f,u=near.x+x*f;
    const left=round(u-halfCar*f),w=round(u+halfCar*f)-left;
    const h=round(4.75*f);
    c.drawImage(toned(art.front,mist,night),left,round(near.y)-h,w,h);
    if(!k)for(const side of [-1,1]) {
      const px=u+side*.714*f,py=near.y-3.1*f;
      const power=alpha*clamp(1-mist)*(.54+night*.43);
      light(c,px,py,f*.84,f*.75,"#ffbe51",power);
      light(c,px,py,f*1.48,f*.17,"#ffe596",power);
      box(c,px-f*.1,py-f*.1,max(1,f*.2),max(1,f*.2),white);
    }
  }
}

// The same group wears sun hats and school bags on an outing or carries
// paper lanterns at the evening procession. Four poses, with two raised-arm
// positions so the whole line does not salute in unison.
function group(night,pose,rain) {
  const people=[];
  let r,l,o;
  const waving=pose>=2;
  const skin="#f5a771",sun="#ffcd91",hair="#432741";
  function lantern(x,y,col) {
    r(x-2,y-19,4,38,ink);r(x-8,y-14,16,28,ink);
    o(x,y,12,14,ink);o(x,y,10,13,col);o(x-1,y,8,11,cream);
    for(let j=-9;j<=9;j+=5)r(x-9,y+j,18,1,"#bb473b");
    r(x-8,y-15,16,3,ink);r(x-8,y+13,16,3,ink);
    r(x-2,y+17,4,10,ruby);
  }
  for(let i=0;i<4;i++){
    const person=paint(88,222);
    ({rect:r,stroke:l,oval:o}=person);
    people.push(person.canvas);
    const leader=i===3, x=44;
    const raised=(pose+i)%2, lift=waving?3*raised:0;
    const y=(leader?65:[102,88,97][i])-lift;
    const coat=[ruby,blue,"#835896",green][i];
    const lit=["#ff8064","#72cbdb","#e192bb",mint][i];
    const top=night?coat:leader?mint:white;
    const dim=night?shade:leader?green:fog;
    const hand=waving?x+(raised?26:18):x+25;
    const hy=waving?y-(raised?17:9):y+50+raised*3;
    o(x,219,31,3,"#17132d99");
    if(rain){
      const y0=y-31;
      l(x-22,y+53,x-22,y0,ink,2);
      for(let j=-32;j<=32;j++) {
        const h=round(20*Math.sqrt(1-(j/32)**2));
        r(x+j,y0-h,1,h+4,ink);
        r(x+j,y0-h+2,1,h+1,j%13===0?ink:j<0?lit:coat);
      }
    }
    for(const dir of [-1,1]) {
      const u=x+dir*10;
      l(u-6,y+70,u-6,215,ink,12);
      r(u-4,y+70,8,126-y,skin);
      r(u-4,196,8,17,white);
      r(u-4,198,8,2,coat);
      r(u-8,212,16,9,ink);
      r(u-6,214,12,3,coat);r(u-7,218,14,2,cream);
    }
    const hem=night?205:leader?208:y+82;
    r(x-16,y+45,32,hem-y-42,ink);
    r(x-14,y+47,28,hem-y-47,night?coat:pine);
    for(let j=-12;j<14;j+=7)r(x+j,y+56,3,hem-y-56,night?lit:shade);
    if(!night)r(x-2,y+72,4,14,ink);
    if(!night){
      r(x-23,y+13,41,41,ink);r(x-21,y+17,35,32,coat);
      r(x-21,y+32,4,13,lit);
    }
    l(x-18,y+20,x-27,y+49,ink,12);l(x-17,y+21,x-25,y+47,dim,9);
    o(x-21,y+56,6,7,ink);o(x-21,y+55,5,6,skin);
    l(x+8,y+21,x+18,y+28,ink,12);l(x+16,y+28,hand-5,hy,ink,11);
    l(x+10,y+22,x+19,y+28,top,9);l(x+17,y+28,hand-3,hy+2,top,7);
    if(leader&&!night) {
      const tip=waving?hand-6:hand+10;
      const ty=waving?4:22+raised*3;
      l(hand,hy+12,tip,ty,ink,4);l(hand,hy+12,tip,ty,cream,2);
      for(let j=0;j<43;j++) {
        const p=round(3*sin(.18*j+raised*1.6)),a=tip-j;
        r(a,ty+3+p,1,26,ink);r(a,ty+5+p,1,22,"#ef6e3b");
        if(j>3&&j<39)r(a,ty+7+p,1,18,gold);
        if(j>15&&j<27)r(a,ty+11+p,1,10,white);
        if(j>18&&j<24)r(a,ty+13+p,1,6,ruby);
      }
    }
    if(night)lantern(hand,hy-20,i%2?gold:ruby);
    o(hand,hy,6,7,ink);o(hand,hy,5,6,sun);
    if(waving&&!night&&!leader)for(let j=0;j<3;j++)r(hand-4+j*3,hy-9,2,9,sun);
    r(x-16,y+14,33,46,ink);r(x-14,y+16,29,41,dim);r(x-14,y+16,24,35,top);
    if(night) {
      l(x+9,y+18,x-9,y+37,cream,4);l(x-9,y+18,x+3,y+29,lit,4);
      r(x-15,y+40,31,12,gold);r(x-14,y+43,29,4,white);
      r(x+4,y+43,8,8,ruby);
      for(let j=y+65;j<196;j+=15) {
        r(x-12,j,7,3,cream);r(x-10,j-2,3,7,cream);
      }
    } else {
      for(const dx of [-12,8])r(x+dx,y+15,5,29,coat);
      l(x-9,y+20,x,y+31,blue,2);l(x+8,y+20,x,y+31,blue,2);
      r(x-5,y+31,12,10,shade);r(x-4,y+32,10,6,cream);
      r(x-2,y+34,6,2,coat);r(x-12,y+48,23,2,white);
    }
    if(i===0||leader){
      o(x-16,y+7,7,11,hair);o(x+15,y+7,7,11,hair);
    }
    o(x,y-2,18,19,ink);o(x,y-2,16,17,hair);
    o(x,y+2,13,13,skin);o(x-2,y+1,11,11,sun);
    for(const dx of [-8,4])r(x+dx,y+1,3,4,ink);
    r(x-3,y+8,7,2,ruby);if(waving)r(x-2,y+10,5,2,ruby);
    o(x-4,y-9,12,6,hair);o(x+9,y-7,6,8,hair);
    if(night) {
      o(x-12,y-15,7,7,lit);o(x-12,y-15,4,4,cream);
      r(x-15,y-8,4,8,lit);
    } else {
      o(x,y-13,18,12,ink);o(x,y-13,16,10,leader?blue:gold);
      o(x-5,y-18,8,3,leader?mint:cream);
      r(x-17,y-13,35,5,leader?pine:ruby);
      o(x,y-8,22,4,ink);o(x,y-9,21,3,leader?mint:gold);
    }
  }
  return people;
}

function drawParty(c,s,cam,item,mist,night,art) {
  const {z,offset,site}=item;
  const {x,y,f}=cam.project(z);
  const u=x+offset*f;
  if(u+1.4*f<leftEdge||u-1.4*f>rightEdge)return;
  const phase=s.reducedMotion?0:floor(s.time*(site.wave?5:1.3))%2;
  const pose=(site.wave?2:0)+phase;
  const rain=s.rain>.2;
  const id=pose+(rain?4:0);
  const people=art.party[id]??=group(site.night,pose,rain);
  c.globalAlpha*=ease((164-z)/44);
  // The group stands two abreast. A lantern belongs to its carrier and
  // follows the same ground point throughout the wave.
  for(const i of [2,0,3,1]){
    const {x,y,f}=cam.project(z+[.32,-.27,.46,-.11][i]);
    const u=x+(offset+(33+i*68-140)*.01)*f;
    const w=max(1,round(f*.88)),h=max(1,round(f*2.22));
    c.drawImage(toned(people[i],mist,night),round(u-w*.5),round(y)-h,w,h);
    if(!site.night)continue;
    const raised=(phase+i)%2;
    const hand=site.wave?(raised?26:18):25;
    const px=u+hand*f*.01;
    const py=y-(222-[102,88,97,65][i]+20+(site.wave?(raised?20:9):-50-raised*3))*f*.01;
    light(c,px,py,f*.46,f*.5,i%2?"#ffac31":"#ff592c",c.globalAlpha*clamp(1-mist)*.9);
  }
}
