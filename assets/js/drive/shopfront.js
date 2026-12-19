// Blade signs are perpendicular to the shopfront and bolted to the near
// corner. Mounts, bulbs and overhangs all use the wall's projection.
import {hash,clamp} from "./road.js";
import {box,line} from "./sky.js";
import {toned} from "./layers.js";
import {light} from "./light.js";

const {round,abs,sin,max}=Math;
const bulbs=["#ff5a43","#40c2ff","#40eea3","#ff568d"];
const inks=["#a52636","#124579","#156054","#822747"];
const marks=[
  [[14,0,31,1,2,4,8],[0,4,4,4,4,4,0],[1,1,18,10,4,10,17],[0,17,1,2,4,8,16]], // ラーメン
  [[14,17,1,2,4,8,31],[2,6,10,18,31,2,2],[0,0,31,0,0,0,0],[17,17,17,31,17,17,17]],
  [[14,17,17,17,17,17,14],[30,17,17,30,16,16,16],[31,16,16,30,16,16,31],[17,25,21,21,19,17,17]],
  [[14,17,16,23,17,17,14],[14,17,17,31,17,17,17],[17,27,21,21,17,17,17],[31,16,16,30,16,16,31]]
];
const signs=marks.map((glyphs,i)=>{
  const canvas=document.createElement("canvas");canvas.width=17;canvas.height=65;
  const c=canvas.getContext("2d");
  box(c,1,0,15,65,"#271d34");box(c,0,2,17,60,"#271d34");
  box(c,1,2,15,60,bulbs[i]);box(c,2,3,13,58,inks[i]);
  box(c,3,3,11,10,"#ffdb8e");
  const cx=8,cy=8;
  for(let j=0;j<8;j++){
    const a=j*Math.PI/4;
    line(c,cx,cy,cx+4*sin(a),cy+4*Math.cos(a),inks[i]);
  }
  for(let j=0;j<4;j++)for(let y=0;y<7;y++)for(let x=0;x<5;x++){
    if((glyphs[j][y]>>(4-x))&1)box(c,4+x*2,15+j*11+y,2,1,"#fff5c9");
  }
  for(let k=0;k<4;k++)box(c,3+k*3,58,2,1,"#ffe295");
  return canvas;
});

export function bladeSign(c,p,side,style,night,fog,scale) {
  const f=p.f*scale;
  if(f<4)return;
  const x=p.x-side*.9*f,y=p.y-5.28*f;
  const w=round(.86*f),h=round(3.21*f);
  for(const t of [.15,.81]){
    box(c,p.x-side*.7*f,y+t*h,side*.73*f,max(1,.085*f),"#28253a");
    box(c,p.x-side*.65*f,y+t*h,side*.66*f,1,"#afa192");
  }
  c.drawImage(toned(signs[style],fog,night),round(x-w*.5),round(y),w,h);
  const power=c.globalAlpha*clamp(1-fog)*night;
  light(c,x,y+h*.5,1.46*f,2.5*f,bulbs[style],power*.6);
  light(c,x,y+h*.13,1.27*f,.45*f,"#ffb064",power*.53);
}

export function lanterns(c,s,x,y,f,fade){
  if(y-4.5*f<0)return;
  const t=s.reducedMotion?0:s.time;
  const power=fade*(1-s.war);
  const n=12;
  const drop=j=>y-(5.35+.024*(j-6)**2)*f;
  const span=j=>x+(j-6)*.95*f;
  for(let j=1;j<=n;j++){
    c.globalAlpha=power;
    line(c,span(j-1),drop(j-1),span(j),drop(j),"#252033");
    if(j===n)break;
    const u=span(j)+.046*f*sin(t*1.65+j*.32);
    const a=drop(j)+.16*f,r=max(1,.14*f),alt=j%3===0;
    const ink=alt?"#ffb65b":"#ed4543";
    line(c,span(j),drop(j),u,a,"#292138");
    box(c,u-r,a+.04*f,r*2,r*2.45,ink);
    box(c,u-r*.63,a,r*1.26,r*3.05,ink);
    box(c,u-r*.47,a+r*.43,r,r*2,alt?"#fff594":"#ffa451");
    for(const v of [0,3])box(c,u-r*.66,a+v*r,r*1.32,max(1,.32*r),"#472332");
    light(c,u,a+r*1.5,r*6,r*6,alt?"#ffbe49":"#ff3e25",power*s.night*.84);
  }
}

export function planter(c,p,side,seed,night){
  const f=p.f;
  if(f<10)return;
  const x=p.x-side*f*.72,y=p.y+.12*f;
  const color=night>.5?"#8e4c54":"#be6952";
  box(c,x-f*.41,y-f*.37,.86*f,.4*f,"#3c293a");
  box(c,x-f*.37,y-f*.34,.72*f,.31*f,color);
  box(c,x-f*.44,y-f*.41,.89*f,.09*f,"#e8aa74");
  for(let i=0;i<20;i++){
    const u=x+f*(hash(seed*31+i)-.5)*.82,v=y-f*(.43+.27*hash(i*31+seed));
    line(c,u,y-f*.42,u-.04*f,v,i%2?"#4b654b":"#2f4040",max(1,round(f*.04)));
    box(c,u-.07*f,v,.1*f,.07*f,["#ffd58d","#f07172","#eef098","#708649"][i%4]);
  }
}
