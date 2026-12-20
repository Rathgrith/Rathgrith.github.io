import {skyArt} from "./sky-art.js";
import { frame, leftEdge, rightEdge } from "./frame.js";
import {light} from "./light.js";
import {clamp, mix, hash, ease, area, wrap, sectorStart, sequence} from "./road.js";

export function tint(a,b,t) {
  const rgb=[16,8,0].map(n=>Math.round(mix(a>>n&255,b>>n&255,t)));
  return "rgb("+rgb.join(",")+")";
}
const round=Math.round, sin=Math.sin, cos=Math.cos;
// Common screen-space direction for sunlight on the bay, road and dashboard.
export function skyLight(s,h,pan) {
  const a=(s.hour-6)*Math.PI/12;
  const air=clamp(1-Math.max(s.fog,s.dust*.92,s.snow*.94,s.storm,s.rain*1.1));
  return {
    sunX:round(306+182*cos(a)+pan*.52),sunY:round(h-22-164*sin(a)),
    moonX:round(288+177*sin(a)+pan*.4),moonY:round(h-16+79*sin(a)),
    air,power:air*(1-s.night)*ease((sin(a)+.11)*8)
  };
}
export function box(c,x,y,w,h,color) {
  c.fillStyle=color; c.fillRect(round(x),round(y),round(w),round(h));
}
export function line(c,x,y,u,v,col,w=1) {
  const n=Math.ceil(Math.max(Math.abs(x-u),Math.abs(y-v)));
  if(!n || n>1800)return;
  c.fillStyle=col;
  for(let i=0;i<=n;i++) c.fillRect(round(mix(x,u,i/n)),round(mix(y,v,i/n)),w,w);
}
function disc(c,x,y,r,color) {
  for(let i=-r;i<=r;i++){
    const w=Math.sqrt(r*r-i*i);
    box(c,x-w,y+i,w*2+1,1,color);
  }
}
export function color(a,b,t) {
  return [16,8,0].reduce((n,k)=>n+(round(mix(a>>k&255,b>>k&255,t))<<k),0);
}
export function shade(s,day,dusk,night,rain) {
  return color(color(color(day,dusk,s.dusk),night,s.night),rain,s.rain*.52);
}
const {abs,floor,max,min}=Math;

// Cool rose dawn, copper dusk and a separate colour temperature for weather.
// Atmospheric effects can change at any point while travelling between areas.
function palette(s) {
  const overcast=max(s.storm,s.rain*.99,s.fog*.9,s.dust*.9,s.snow*.94);
  const dawn=s.hour<12?s.dusk:0;
  return (day,evening,night,rain,morning=evening)=>{
    const sunset=dawn?morning:evening;
    const clear=color(color(day,sunset,s.dusk),night,s.night);
    if(overcast<.004)return clear;
    let clouds=color(rain,night,s.night*.74);
    if(s.dust)clouds=color(clouds,color(0xf0ad63,0x744464,s.night),s.dust*.43);
    if(s.snow)clouds=color(clouds,color(0xdbe2fa,0x7079a2,s.night),s.snow*.34);
    if(s.fog)clouds=color(clouds,color(0xe4e4dc,0x656487,s.night),s.fog*.35);
    return color(clear,clouds,overcast);
  };
}

function band(c,y0,y1,stops,step=2) {
  for(let y=y0;y<y1;y+=step) {
    const p=(y-y0)*(stops.length-1)/(y1-y0),a=floor(p);
    box(c,leftEdge,y,frame.width,min(step,y1-y),tint(stops[a],stops[a+1],p-a));
  }
}

function tile(c,cel,offset,base,alpha=1) {
  if(alpha<=.005)return;
  let x=leftEdge-wrap(leftEdge-round(offset),cel.width);
  c.globalAlpha=alpha;
  for(;x<rightEdge;x+=cel.width)c.drawImage(cel,x,base-cel.height);
  c.globalAlpha=1;
}

let polar;
function aurora() {
  if(polar)return polar;
  polar=document.createElement("canvas");
  polar.width=1380;polar.height=114;
  const a=polar.getContext("2d");
  for(let x=0;x<polar.width;x+=2) {
    const y=82+sin(x*.018)*14+sin(x*.046)*5+sin(x*.065)*3;
    const height=31+16*sin(x*.023)+9*cos(x*.083);
    const energy=(.38+.62*hash(x+911))*(.6+.4*cos(x*.014));
    for(let j=0;j<height;j+=2) {
      const p=j/height;
      a.globalAlpha=.49*energy*(1-p)**1.65;
      box(a,x,y-j,2,2,p<.26?"#68f9d9":p<.43?"#66decf":"#9282ff");
    }
  }
  return polar;
}
function nocturne(c,s,h,pan,source,alpine,time) {
  const {air,moonX:x,moonY:y}=source;
  const alpha=s.night*air;
  if(alpha<.004)return;
  for(let i=1;i<299;i++){
    const x=leftEdge+wrap(round(hash(i*11)*frame.width+pan*.35),frame.width);
    const y=round(h-10-hash(i*33)*151);
    const bright=i%17===0;
    c.globalAlpha=alpha*(bright?.87:.19+hash(i*509)*.57);
    box(c,x,y,bright?2:1,1,i%4?"#cddfff":"#ffe9b8");
    if(bright){
      c.globalAlpha=alpha*(.38+.21*sin(time*1.45+i));
      box(c,x,y-2,1,5,"#fff0b5");
      box(c,x-2,y,5,1,"#ffffff");
    }
  }
  const curtains=max(alpine,s.frost*.72)*alpha;
  if(curtains>.015){
    tile(c,aurora(),pan*.38-192+sin(time*.06)*33,h-24,curtains);
    tile(c,aurora(),pan*.41-121-sin(time*.11)*22,h-38,curtains*.42);
  }
  light(c,x,y,71,64,"#468eff",alpha*.38);
  light(c,x,y,32,30,"#b1d3ff",alpha*.4);
  c.globalAlpha=alpha*.7;
  disc(c,x,y,14,"#9bbadf");
  c.globalAlpha=alpha;
  disc(c,x,y,13,"#fff2bd");
  for(const [a,b,r] of [[5,-6,4],[-8,2,3],[-4,8,3],[0,-3,2],[9,3,2],[3,6,2],[-3,-9,2]]) {
    disc(c,x+a,y+b,r,"#ebdbb5");
    box(c,x+a-1,y+b+r,r+1,1,"#fff9d8");
  }
  c.globalAlpha=1;
}

function sunshine(c,s,h,source) {
  const {sunX:x,sunY:y,power}=source;
  if(y>h+18||power<.005)return;
  light(c,x,y,258,116,"#ff6032",s.dusk*power*.44);
  light(c,x,y,127,109,"#ff9448",power*.41);
  light(c,x,y,76,69,"#ffc943",power*.41);
  for(let j=4;j>=0;j--){
    c.globalAlpha=power*(.088-j*.015);
    disc(c,x,y,22+j*6,"#ffdd80");
  }
  c.globalAlpha=power;
  disc(c,x,y,18,"#ffe190");
  disc(c,x,y-1,16,"#fffedb");
  for(let j=0;j<3;j++)box(c,x-14+j*2,y+7+3*j,30-j*5,1,"#ffdc85");
  c.globalAlpha=1;
}

function vapour(c,s,h,pan,time,rgb,source) {
  const high=[
    rgb(0xfff7d8,0xffda94,0x7e78a0,0xb7bac9,0xffe9b4),
    rgb(0xfffdf0,0xffb872,0x555989,0x9699aa,0xffcab4),
    rgb(0xe1f3f1,0xfa856b,0x3b4771,0x878fa6,0xf2a8ac),
    rgb(0xc0e2ef,0xd26876,0x2c3c67,0x747c99,0xcf91ab),
    rgb(0x99c4e2,0x935484,0x27355a,0x575f81,0x997daa),
    rgb(0x85acce,0x704378,0x1d294c,0x434969,0x756ba0)
  ];
  const pale=rgb(0xf5f6de,0xffc287,0x645b83,0x9394a4,0xffd3c4);
  const low=high.map(n=>color(n,pale,.42));
  tile(c,skyArt("low",low),-408+pan*.42+time*.64,h,.82);
  tile(c,skyArt("high",high),-428+pan*.51+time*1.35,h,1-s.fog*.68);
  if(source.air<.985){
    tile(c,skyArt("overcast",high),-172+pan*.53+time*2.3,h,(1-source.air)*(.86-s.fog*.41));
  }
  const glow=s.dusk*source.power;
  light(c,source.sunX,source.sunY,125,51,"#ff9854",glow*.39);
  light(c,source.sunX,source.sunY+3,113,11,"#ffdb76",glow*.33);
}

let land;
function horizon(s,pan,rgb,weights) {
  const {town,alpine,desert,tropic}=weights;
  if(!land) {
    const canvas=document.createElement("canvas");
    canvas.width=frame.width;canvas.height=112;
    land=canvas.getContext("2d");land.imageSmoothingEnabled=false;
    land.translate(-leftEdge,0);
  }
  const c=land,h=c.canvas.height;
  c.clearRect(leftEdge,0,frame.width,h);
  const mountain=[
    rgb(0x525d84,0x553e69,0x292a55,0x5a617d),
    rgb(0x5a739b,0x644c7f,0x36315c,0x636985),
    rgb(0x7392b0,0x976186,0x514167,0x6f7696),
    rgb(0x91aaba,0xd17875,0x6a517b,0x8086a0),
    rgb(0xbcbbbe,0xffa56f,0x745985,0x999db1),
    rgb(0x94b5da,0xcb8fa1,0x736d95,0x8c98b6),
    rgb(0xb9d2eb,0xebae95,0x918bad,0xa7aabd),
    rgb(0xf9f7ec,0xffd79a,0xbdc6e1,0xc3c2cf),
    rgb(0xfffbe9,0xfff0bf,0xebe8e7,0xd2d2d0),
    rgb(0x8cb1c2,0xb66d7d,0x584264,0x888da8)
  ];
  const far=rgb(0xb7ced5,0xe98e79,0x785280,0x989cb0);
  const ridges=mountain.map(n=>color(n,far,.43));
  const slide=round(pan*.52+s.distance*.021);
  const clear=clamp(1-s.fog*.82-s.snow*.36-s.dust*.56-s.rain*.32);
  tile(c,skyArt("range",ridges),slide-365,h,.87*clear);
  if(desert>.005) {
    const mesa=mountain.map(n=>color(n,rgb(0xc15e43,0xd85e43,0x663859,0x9d6957),.55));
    tile(c,skyArt("mesas",mesa),slide-145,h,desert*clear);
  }
  if(tropic>.005)tile(c,skyArt("isles",mountain),slide-106,h,tropic*clear);
  if(alpine>.005)tile(c,skyArt("pass",ridges),slide-440,h,alpine*clear);
  const peak=round(396+pan*.55+94*sin(s.distance*.00074));
  const strength=clamp(.9-town*.8-alpine*.53-desert-tropic)*clear;
  if(strength>.005) {
    c.globalAlpha=strength;
    const slopes=mountain.map((n,i)=>color(n,far,i===9?.27:i<5?.19:.07));
    for(const n of mountain.slice(0,5))slopes.push(color(n,far,.42));
    c.drawImage(skyArt("mountain",slopes),peak-208,h-89);
    c.globalAlpha=1;
  }
  const front=rgb(0x41637c,0x563964,0x1d2947,0x474d67);
  const village=rgb(0xeed8ba,0xffb762,0xffdb83,0xefbd8f);
  const windows=rgb(0x9cd3e6,0xdab0b7,0x93ebff,0x98ccdf);
  const townColors=[
    rgb(0x455d7b,0x483660,0x161d40,0x48475e),
    front,rgb(0x6888a1,0x895677,0x29305c,0x696779),
    rgb(0x84adc3,0xce7376,0x4d4b83,0x8f8a9a),
    color(front,windows,.29+.52*s.night),color(front,village,.31+.66*s.night),
    rgb(0xb35654,0xfd8a52,0xff5243,0xdb7249)
  ];
  if(town>.005) {
    tile(c,skyArt("skyline",townColors.map(n=>color(n,far,.48))),slide-231,h,town*clear);
    tile(c,skyArt("city",townColors),pan*.7+s.distance*.045-390,h,town*clear);
  }
  const river=mountain.map(n=>color(n,front,.42));
  tile(c,skyArt("near",river),pan*.72+s.distance*.039-198,h,(1-.6*town-.75*desert)*clear*.92);
  const edges=[color(front,0x131a35,.25),front,color(front,far,.24),windows,village,0xff9752];
  tile(c,skyArt("shore",edges),pan*.85+s.distance*.071-360,h,1-.58*s.fog);
  return land.canvas;
}

function water(c,s,h,pan,time,rgb,source,terrain) {
  const {sunX,moonX,air,power}=source;
  const base=rgb(0x3c829f,0x584977,0x182954,0x47546c);
  const near=rgb(0x265779,0x38295d,0x0c1537,0x2d344b);
  const horizon=rgb(0xa6dde1,0xfba775,0x694d75,0x9094aa);
  const crest=rgb(0xafe5ec,0xff9676,0x637eaf,0x9da8ba);
  const dusk=power*s.dusk,moon=air*s.night;
  band(c,h,h+78,[horizon,color(horizon,base,.65),base,color(base,near,.31),near]);
  box(c,leftEdge,h+78,frame.width,111,tint(near,near,0));
  for(let j=0;j<48;j++) {
    const choppy=sin(time*1.8+j*2.8)*j*.28+sin(j*8+.84*time)*2;
    c.globalAlpha=(.68-j*.014)*(.67+hash(j*48)*.33);
    const y=max(0,floor(terrain.height-3-j*1.72-choppy*.68));
    c.drawImage(terrain,0,y,terrain.width,2,leftEdge+round(choppy),h+j,frame.width,1);
  }
  c.globalAlpha=1;
  const wavelets=skyArt("swell",[color(base,crest,.55),near,base,horizon]);
  tile(c,wavelets,pan*.62+time*.5,h+wavelets.height,.33+s.rain*.2);
  tile(c,wavelets,pan*.86-time*2.2-313,h+wavelets.height+14,.23);
  const shine=tint(crest,horizon,.36);
  const shade=tint(base,near,.43);
  for(let i=0;i<333;i++) {
    const p=hash(i*53+1),z=p*p;
    const u=leftEdge+wrap(hash(i*743+37)*frame.width+pan*(.6+z*.32)+time*(.4+z*3.2),frame.width);
    const wave=sin(time*1.2+i*46);
    const y=h+z*131+wave*p*.75;
    const w=2+hash(i*9)*p*29;
    c.globalAlpha=.18+.17*hash(i)+.065*wave;
    box(c,u,y,w,1,i%3?shine:shade);
  }
  const weight=clamp(dusk+moon);
  if(weight>.02){
    const x=moon>dusk?moonX:sunX;
    const warm=moon>dusk?"#a2d9ff":"#ffac42";
    light(c,x,h+20,118,51,warm,weight*.58);
    for(let j=0;j<133;j++){
      const z=hash(j*91+17),p=z*z;
      const span=14+p*51,phase=time*1.48+j;
      const u=x+(hash(j*37+1)-.5)*span*2.15+sin(phase)*span*.14;
      const w=(3+hash(j*493)*span*.75)*(.8+.17*cos(phase));
      c.globalAlpha=weight*(1-p)*(.48+.5*hash(j*13));
      box(c,u-w*.5,h+p*79,max(1,w),1,j%3?warm:"#fff7cb");
    }
  }
  c.globalAlpha=1;
}

export function horizonWeights(s) {
  const next=area(s,s.index+1);
  const approach=ease((s.distance-sectorStart(s.index+1)+155)/155);
  const amount=fn=>mix(Number(fn(s.area)),Number(fn(next)),approach);
  // Both roads are visible up to the fork. Keep their shared skyline even
  // if the driver changes the indicator at the last moment. Resolve the
  // mountain or lake as the two routes separate, also when reversing.
  function alpine(r,index){
    const height=Number(r.kind==="mountain"||r.kind==="snow");
    if(sequence[wrap(index,sequence.length)])return height;
    return mix(.35,height,ease((s.distance-sectorStart(index))/110));
  }
  return {
    alpine:mix(alpine(s.area,s.index),alpine(next,s.index+1),approach),
    desert:amount(r=>r.kind==="desert"),
    tropic:amount(r=>r.kind==="tropical"),
    town:amount(r=>r.kind==="city"||r.name==="port"||r.kind==="bridge")
  };
}

export function sky(c,s,h,pan) {
  const rgb=palette(s);
  const clock=s.reducedMotion?0:s.time;
  const source=skyLight(s,h,pan);
  const weights=horizonWeights(s);
  h=round(h);
  const end=rgb(0xfff6cf,0xffe8a1,0xad607c,0xbac1d4,0xffdbad);
  band(c,0,h,[
    rgb(0x1967ac,0x443675,0x090d29,0x30374f,0x494d94),
    rgb(0x418fcd,0x77477f,0x10183b,0x454c68,0x616fa2),
    rgb(0x67bae5,0xca5e7b,0x162755,0x606984,0xb986aa),
    rgb(0x89d8ef,0xff866a,0x2f3d70,0x7c8194,0xee9f9f),
    rgb(0xb6e8ed,0xffb367,0x674d7a,0x9498b1,0xffb999),end
  ]);
  nocturne(c,s,h,pan,source,weights.alpine,clock);
  sunshine(c,s,h,source);
  vapour(c,s,h,pan,clock,rgb,source);
  const terrain=horizon(s,pan,rgb,weights);
  c.drawImage(terrain,leftEdge,h-terrain.height);
  water(c,s,h,pan,clock,rgb,source,terrain);
  return {...source,end};
}
