import {clamp,ease,hash,wrap} from "./road.js";
import {box,line} from "./sky.js";
import {light} from "./light.js";
const {round,floor,abs,min,max}=Math;

// The pavement is sampled in metres. Its cracks, patches and tyre marks
// stay put when the player stops, turns the steering wheel or reverses.
function roadTexture(){
  const tile=document.createElement("canvas");
  tile.width=320;tile.height=768;
  const c=tile.getContext("2d");
  for(const x of [43,114,203,274]){
    for(let i=0;i<6;i++)box(c,x-i*2-2,0,i*4+4,tile.height,"#17152a07");
  }
  for(let i=0;i<4400;i++){
    const x=hash(i*7)*320,y=hash(51*i)*768;
    box(c,x,y,hash(i+8)*1.8+.65,1+hash(i+7)*2,i%3?"#15152f39":"#ffe3c13a");
  }
  for(let i=0;i<32;i++){
    const x=hash(78*i+95)*302,y=hash(71*i+6)*710;
    if(i%5===0){
      const w=8+hash(i)*27,h=16+hash(i+5)*40;
      box(c,x,y,w,h,"#17152d47");box(c,x+1,y+1,w-2,h-2,"#aaa8b124");
    } else {
      let u=x,v=y;
      for(let j=0;j<6;j++){
        const next=u+round((hash(i*31+j)-.55)*11);
        line(c,u,v,next,v+4,"#21183278");
        u=next;v+=4;
      }
    }
  }
  return tile;
}
const asphalt=roadTexture();
const pavement=[];
function curb(city){
  const tile=document.createElement("canvas");tile.width=128;tile.height=256;
  const c=tile.getContext("2d");
  box(c,0,0,128,256,"#18142532");
  if(city){
    for(let i=0;i<=8;i++)for(let j=0;j<=5;j++){
      const x=15+24*j,y=32*i-(j%2)*16;
      box(c,x,y,23,31,hash(i+j*18)>.5?"#f4c3ab3b":"#e6e1fe25");
      box(c,x,y,22,1,"#ffddb933");
    }
    box(c,15,0,4,256,"#e98633");
    for(let j=0;j<256;j+=4)box(c,16,j,2,2,"#ffdf8f");
  }
  for(let j=0;j<256;j+=16) {
    box(c,0,j,12,15,"#847882");
    box(c,1,j,6,15,"#514960");
    box(c,7,j,2,15,"#ead1ad");
    box(c,9,j,3,15,"#c6ad9f");
  }
  // Recessed cast-iron grates with a bright lip on the outside.
  box(c,1,110,8,23,"#201f35");box(c,2,110,1,23,"#ffd8a3");
  for(let j=111;j<133;j+=3)box(c,3,j,5,1,"#79768a");
  for(let i=1;i<240;i++)box(c,hash(i+14)*125,hash(i+17)*255,2,1,"#16132745");
  return tile;
}
for(const city of [false,true]){
  const right=curb(city),left=document.createElement("canvas");
  left.width=128;left.height=256;
  const pen=left.getContext("2d");
  pen.translate(128,0);pen.scale(-1,1);pen.drawImage(right,0,0);
  pavement.push([left,right]);
}

export function surface(c,s,at,z,x,y,n,f,edge,right,kind,inside,branch,coast){
  if(z>72)return;
  const k=floor(at*16), fade=ease((72-z)/47);
  const a=round(x-3.55*f),b=round(right);
  c.globalAlpha=fade*(inside?.52:1);
  c.drawImage(asphalt,0,wrap(k,768),320,1,a,y,b-a,n);
  if(!inside&&branch===null){
    const urban=kind==="city";
    const path=pavement[+urban];
    const span=urban?128:12;
    const w=round(f*span/32);
    c.globalAlpha=fade*(.78-.35*s.night);
    if(urban||coast||kind==="mountain"||kind==="snow")
      c.drawImage(path[0],128-span,wrap(k,256),span,1,round(edge)-w,y,w,n);
    if(urban||kind==="mountain"||kind==="bridge")
      c.drawImage(path[1],0,wrap(k,256),span,1,b,y,w,n);
  }
  c.globalAlpha=1;
}

// Cast light on the road before occluding it with actors, rail segments
// and buildings. Only the lit side of a wet surface catches the long streak.
export function roadLighting(c,s,cam,items,clip) {
  const night=s.night*(1-s.war);
  const sun=(1-max(s.rain,s.snow,s.fog,s.night))*.28;
  const trees=["sakura","tree","pine","snowpine","maple","palm"];
  for(const obj of items){
    const {z,key,offset}=obj;
    if(!offset||z<4||z>92||clip[floor(z)]<cam.h-50)continue;
    const lamp=key==="lamp",shop=key==="shop"||key==="arcade";
    const canopy=trees.includes(key);
    if(!lamp&&!shop&&!canopy)continue;
    const {x,y,f}=cam.project(z);
    if(y>249||y>clip[floor(z)]+2)continue;
    const sign=Math.sign(offset), exposure=ease((92-z)/54);
    if(sun>.02&&(canopy||shop)&&abs(offset)<14){
      const u=x+(offset-sign*1.6)*f;
      for(let i=0;i<5;i++){
        const h=max(1,round(f*(.038+i*.031)));
        c.globalAlpha=exposure*sun*(.8-i*.12);
        const w=f*(2.25+hash(i+floor(obj.d))*2.8);
        box(c,u-w*.5,y-h,w,h*2,"#1b1938");
      }
    }
    if(!lamp&&!shop||night<.05)continue;
    const u=x+(offset-sign*(lamp?1.7:1.2))*f;
    const tint=shop?(hash(obj.d)>.5?"#ff4992":"#50e3ff"):"#ffbb63";
    light(c,u,y,4.2*f,.52*f,tint,night*exposure*(shop?.28:.46));
    if(s.wet>.05){
      const len=min(62,f*2.5);
      for(let k=0;k<len;k+=2) {
        const n=hash(floor(obj.d)+k*47),v=1-k/len;
        const w=max(1,round((.04+n*.62)*f*v));
        c.globalAlpha=clamp(v*exposure*night*s.wet*n*.87);
        box(c,u-w+f*(n-.5)*.38,y+k,w*2,1,tint);
      }
    }
  }
  c.globalAlpha=1;
}
