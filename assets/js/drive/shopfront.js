// Projecting signs are bolted to the near corner of a shop and share its brand.
import {hash,clamp} from "./road.js";
import {box,line} from "./sky.js";
import {toned} from "./layers.js";
import {light} from "./light.js";
import {shops,label,emblem} from "./retail.js";

const {round,abs,sin,max}=Math;

const signs=shops.map(({blade,trim,ink,lamp,light},i)=>{
  const canvas=document.createElement("canvas");
  canvas.width=50;canvas.height=56+24*blade.length;
  const c=canvas.getContext("2d"),h=canvas.height,col=i===1||i===4?"#fff5ce":lamp;
  const rect=(...args)=>box(c,...args);
  rect(3,1,44,h-2,"#24192f");rect(0,5,50,h-10,"#24192f");
  rect(3,6,44,h-13,col);rect(6,9,38,h-19,i===3?ink:i===0?"#d02e2a":trim);
  rect(7,8,36,34,light);emblem(c,i,23,24,2,ink);
  rect(3,41,44,3,col);
  for(let j=0;j<blade.length;j++){
    label(c,blade[j],19,49+24*j,3,ink);
    label(c,blade[j],17,47+24*j,3,"#fffad6");
  }
  for(let k=0;k<6;k++)rect(8+k*6,h-15,3,2,light);
  return canvas;
});

export function bladeSign(c,p,side,style,night,fog,scale) {
  const f=p.f*scale;
  if(f<4)return;
  const sprite=signs[style],{lamp,light:bulb}=shops[style];
  const x=p.x-side*1.03*f,y=p.y-(2.13+sprite.height/50)*f;
  const w=round(f),h=round(sprite.height*f/50);
  // Stay bars run down to the wall below the coping.
  for(const t of [.48,.84]){
    box(c,p.x-side*.75*f,y+t*h,side*.8*f,max(1,.085*f),"#28253a");
    box(c,p.x-side*.73*f,y+t*h,side*.73*f,1,"#afa192");
  }
  c.drawImage(toned(sprite,fog,night),round(x-w*.5),round(y),w,h);
  const power=c.globalAlpha*clamp(1-fog)*night;
  light(c,x,y+h*.53,1.42*f,2.32*f,lamp,power*.91);
  light(c,x,y+h*.15,1.06*f,.69*f,bulb,power*.56);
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

const menus=shops.map(({ink,light,trim},i)=>{
  const image=document.createElement("canvas");
  image.width=39;image.height=61;
  const c=image.getContext("2d");
  for(const d of [3,31])box(c,d,36,4,25,"#4a2d3c");
  box(c,0,0,39,55,"#462534");box(c,2,2,35,52,"#c98554");
  box(c,4,4,31,48,ink);emblem(c,i,18,17,2,light);
  box(c,7,31,24,1,trim);
  for(let k=0;k<3;k++){
    box(c,8,35+5*k,10+k*2,2,"#fff6ca");box(c,26,35+5*k,4,2,light);
  }
  return image;
});
export function planter(c,p,side,seed,night,store){
  const f=p.f;
  if(f<10)return;
  const x=p.x-side*f*.72,y=p.y;
  if(store!==undefined&&store!==1&&store!==4){
    c.drawImage(menus[store],round(x-.39*f),round(y-1.22*f),round(.78*f),round(1.22*f));
    return;
  }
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
