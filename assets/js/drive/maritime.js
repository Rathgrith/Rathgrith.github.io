// The ferry stays offshore and sails to the left. Bake alternate bearings
// in its native 138x52 silhouette so the reflection can sample the very same
// projected hull. Only encountered views are cached, irrespective of time.
import {panel,prism,beam} from "./pier.js";
import {box,line} from "./sky.js";
import {clamp} from "./road.js";

const {sin,cos,round,abs,PI}=Math;
const ink="#252338",steel="#525377",glass="#346082",rust="#a5393b";
const white="#fff4cf",cream="#ffdfac",peach="#eeac84",scarlet="#ed5744";
const cache=new WeakMap();

function bake(sprite,bearing,lit,paint) {
  let views=cache.get(sprite);
  if(!views)cache.set(sprite,views=new Map());
  const step=round(clamp(bearing,-1,1)*12),key=step*2+(lit?1:0);
  if(!views.has(key)){
    const out=document.createElement("canvas");
    out.width=sprite.width;out.height=sprite.height;
    const c=out.getContext("2d");
    c.imageSmoothingEnabled=false;
    paint(c,step/12,lit);
    views.set(key,out);
  }
  return views.get(key);
}

function passengerShip(c,bearing,lit) {
  const yaw=.69*bearing,co=cos(yaw),si=sin(yaw);
  // Local coordinates measure from the waterline. The bows taper to the
  // port and starboard plating while the stern ends in a square transom.
  function P(u,y,v) {
    const f=287/(295+u*si-v*co);
    return {x:69+(u*co+v*si)*f,y:52-y*f,f};
  }
  const hull=(r,t,d,h)=>{
    const rim=[[-r,0],[-r+13,d*.77],[-r+28,d],[t-7,d],[t,d*.71],[t,-d*.71],[t-7,-d],[-r+28,-d],[-r+13,-d*.77]];
    return rim.map(([x,v])=>P(x,h,v));
  };
  const bottom=hull(53,53,8,0),stripe=hull(56,57,9,4),trim=hull(61,61,10,11),top=hull(66,65,11,19);
  const plate=(a,b,shades)=>{
    for(let i=0;i<9;i++){
      const j=(i+1)%9;
      if(b[j].x<=b[i].x)continue;
      panel(c,[a[i],a[j],b[j],b[i]],shades[i]||shades[4]);
      beam(c,b[i],b[j],i<3?white:steel,.72);
    }
  };
  plate(bottom,stripe,[rust,scarlet,scarlet,rust,rust]);
  plate(stripe,trim,[steel,ink,ink,steel,ink]);
  plate(trim,top,[white,cream,cream,peach,steel]);
  panel(c,top,steel);
  const side=(x,y,v,w,h,col)=>{
    const q=P(x,y,v);
    box(c,q.x,q.y,w,h,col);
  };
  for(let x=-42;x<58;x+=6)side(x,16,10,2,2,ink);
  for(let x=-36;x<51;x+=5)side(x,7,10,2,1,cream);
  const cabin=(x,y,w,h,d,n)=>{
    prism(c,P,x,y,0,w,h,d,lit?"#a76655":n===0?"#ffd7aa":cream,"#976365");
    const count=n===0?16:13;
    for(let i=0;i<count;i++){
      const u=x-w+2+i*(2*w-1)/count,light=lit?(i%3?"#ffdf82":"#ffa34d"):glass;
      const a=P(u,y+h-2,d),b=P(u+(2*w-1)/count-1,y+h-2,d);
      const low=y+h-7;
      panel(c,[a,b,P(u+(2*w-1)/count-1,low,d),P(u,low,d)],light);
      if(lit)beam(c,a,b,white,1);
      if(n===0&&i%3===0)side(u,y+2,d,4,1,steel);
    }
    for(const k of [-1,1]){
      const x0=x+k*w;
      if((k<0)===(si>0))for(let j=-d+2;j<=d-2;j+=4){
        beam(c,P(x0,y+3,j),P(x0,y+7,j),lit?cream:ink,2.2);
      }
    }
    prism(c,P,x,y+h,0,w+2,1.8,d+1,steel,ink);
    beam(c,P(x-w-2,y+h+1.5,d+1),P(x+w+2,y+h+1.5,d+1),white,.91);
  };
  cabin(-1,18,48,10.5,9,0);
  cabin(-6,30,35,8.5,7,1);
  prism(c,P,10,40,0,7.2,9,5,scarlet,rust);
  prism(c,P,10,46,0,7.4,3.2,5.2,ink,ink);
  for(const x of [-53,-36,31,49]){
    side(x,18,10,5,5,rust);side(x+1,17,10,3,3,white);side(x+2,16,10,1,1,ink);
  }
  for(let j=0;j<5;j++)beam(c,P(31+j*4,30,7),P(31+j*4,34,7),ink,1);
  beam(c,P(29,34,7),P(48,34,7),white,1);
  beam(c,P(37,33,0),P(62,19,0),steel,1);
  beam(c,P(-32,40,0),P(-32,51,0),ink,2);
  beam(c,P(-51,27,0),P(-32,51,0),ink,1);
  beam(c,P(-32,51,0),P(-15,40,0),steel,1);
  beam(c,P(-38,45,0),P(-22,45,0),ink,1);
  prism(c,P,-8,40,0,4,3,2,steel,ink);
  side(-31,50,0,6,2,scarlet);
  side(-32,51,0,2,1,lit?"#ff8855":cream);
}

// Curved bands follow a tapered cylinder. The mullions and access windows
// rotate across it with the viewing angle, independently of the beacon.
function beaconTower(c,bearing) {
  const a=bearing*.92;
  const pale=[ink,"#918390","#bf9c9a",peach,cream,white];
  const red=[ink,"#6c3447",rust,"#ce443f",scarlet,"#ff8657"];
  for(let y=28;y<90;y++){
    const r=round(9+(y-28)*.13);
    for(let x=-r;x<=r;x++) {
      const q=x/r,z=Math.sqrt(1-q*q);
      const h=y+round(z*(91-y)*.041);
      const band=y>=40&&y<52||y>=68&&y<80;
      const i=abs(x)===r?0:1+round(clamp(.38*z-.67*q+.34)*4);
      box(c,23+x,h,1,2,(band?red:pale)[i]);
    }
  }
  for(const y of [34,59,82])for(let j=0;j<4;j++){
    const t=a+j*PI/2,r=9+(y-28)*.13;
    if(cos(t)<.17)continue;
    const x=23+sin(t)*r,w=round(5*cos(t)),h=y+2*cos(t);
    box(c,x-w/2,h,w,6,ink);box(c,x-w/2+1,h+1,w-1,3,glass);
    box(c,x-w/2-1,h+6,w+2,1,cream);
  }
  const ring=(y,r,z)=>Array.from({length:12},(_,i)=>{
    const t=i*PI/6+a;
    return {x:23+r*sin(t),y:y+z*cos(t),f:1};
  });
  const top=ring(12,14,1.9);
  for(let i=0;i<12;i++){
    const p=top[i],q=top[(i+1)%12];
    if(q.x>p.x)panel(c,[{x:23,y:1},p,q],p.x<20?scarlet:rust);
  }
  box(c,22,0,2,6,ink);
  const lamp=ring(11,10,1.7),ledge=ring(23,16,2.6);
  for(let i=0;i<12;i++){
    const p=lamp[i],q=lamp[(i+1)%12];
    if(q.x<=p.x)continue;
    box(c,p.x,p.y,q.x-p.x+1,13,p.x<26?white:cream);box(c,p.x,p.y,1,12,rust);
  }
  panel(c,ledge,ink);
  for(let i=0;i<12;i++){
    const p=ledge[i],q=ledge[(i+1)%12];
    if(q.x<=p.x)continue;
    line(c,p.x,p.y-5,q.x,q.y-5,ink);
    line(c,p.x,p.y-5,p.x,p.y,steel);
    line(c,p.x,p.y,q.x,q.y,ink,4);
    line(c,p.x,p.y,q.x,q.y,peach);
    line(c,p.x,p.y+4,23+(p.x-23)*.57,34,ink);
  }
}

export const ferryView=(shape,bearing,lit)=>bake(shape,bearing,lit,passengerShip);
export const lighthouseView=(shape,bearing)=>bake(shape,bearing,false,beaconTower);
