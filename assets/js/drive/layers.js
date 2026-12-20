// Depth order for narrow, continuous roadside features. A whole rail cannot
// be drawn on top of the scene: the far spans would cut across nearby cars.
import {pulloutWidth,area,sectorAt,branchAt,tunnel,centre,height,clamp,ease,mix} from "./road.js";
import {leftEdge,rightEdge} from "./frame.js";
import {box, line} from "./sky.js";
const {max}=Math;

export function hasRail(kind,side) {
  return kind==="bridge"||kind==="mountain"||side<0&&["water","tropical","snow"].includes(kind);
}

export function addRails(items,s,gate) {
  // Sample each metre once. Portals, sector borders and checkpoint gaps
  // can all fall inside a span, so do not decide by the midpoint alone.
  const spacing=4, start=Math.floor((s.distance+1.8)/spacing)*spacing;
  const kind=s.area.kind, next=area(s,s.index+1).kind;
  const rails=new Uint8Array(156);
  for(let i=0;i<rails.length;i++){
    const at=start+i+.5;
    if(tunnel(at))continue;
    const ix=sectorAt(at);
    const zone=ix===s.index?kind:ix>s.index?next:area(s,ix).kind;
    const branch=branchAt(s,at);
    if(hasRail(zone,-1)&&(!gate||Math.abs(at-gate.d)>=12)&&
        (branch===null||branch>0||branch<=-8))rails[i]|=1;
    if(hasRail(zone,1)&&(branch===null||branch<0||branch>=8))rails[i]|=2;
  }
  for(const side of [-1,1]){
    const mask=side<0?1:2;
    let first=-1;
    for(let i=0;i<rails.length;i++){
      const active=rails[i]&mask;
      if(first>=0&&(!active||i%spacing===0)){
        const z=start+first-s.distance,end=start+i-s.distance;
        if(end>1.8){
          items.push({key:"rail",z:max(1.8,z),end,side,post:z>=1.8,route:s});
          // A terminal needs its own footing, even between regular posts.
          if(!active)items.push({key:"rail",z:end,end,side,post:true,route:s});
        }
        first=-1;
      }
      if(active&&first<0)first=i;
    }
  }
}
export function railSpan(c,cam,{z,end,side,post,route},limit) {
  const a=cam.project(z),b=cam.project(end);
  const edge=z=>side>0?4.26:-4.26-pulloutWidth(route,route.distance+z);
  const x=a.x+edge(z)*a.f,u=b.x+edge(end)*b.f;
  if(Math.min(x,u)>rightEdge+10||Math.max(x,u)<leftEdge-10)return;
  const y=a.y-a.f*.69,v=b.y-b.f*.69;
  const n=Math.ceil(Math.max(Math.abs(x-u),Math.abs(y-v),1));
  const opacity=c.globalAlpha;
  c.globalAlpha=opacity*ease((148-z)/28);
  if(post&&x>=leftEdge-8&&x<=rightEdge+8&&y<limit) {
    const h=Math.min(limit-y,a.f*.7);
    box(c,x-.045*a.f,y,Math.max(1,.1*a.f),h,"#575167");
    box(c,x,y,Math.max(1,.04*a.f),h,"#b5a6aa");
    if(a.f>13){
      for(let j=1;j<=3;j++)box(c,x-.028*a.f,y+(j*.13+.1)*a.f,.07*a.f,.03*a.f,"#363347");
      box(c,x-.08*a.f,y-.075*a.f,.16*a.f,.16*a.f,"#3a2d3c");
      box(c,x-.068*a.f,y-.058*a.f,.132*a.f,.13*a.f,"#f17e3e");
    }
    box(c,x-.04*a.f,y-.02*a.f,Math.max(1,.09*a.f),.055*a.f+1,"#ffdd95");
  }
  for(let i=n;end>z&&i>=0;i--){
    const t=i/n, px=mix(x,u,t);
    if(px<leftEdge-1||px>rightEdge)continue;
    const py=mix(y,v,t),scale=mix(a.f,b.f,t);
    if(py>=limit)continue;
    box(c,px,py,2,Math.min(limit-py,scale*.18+1),"#423e56");
    box(c,px,py,2,Math.min(limit-py,Math.max(1,scale*.105)),"#bda5a0");
    if(scale>19){
      if(limit-py>scale*.16)box(c,px,py+scale*.124,2,max(1,scale*.035),"#8d8488");
      if(i/n<.023)box(c,px,py,2,scale*.17,"#726677");
      if(i/n>.035&&i/n<.046)box(c,px,py+scale*.041,2,max(1,scale*.04),"#4b465d");
    }
    box(c,px,py,2,1,"#ffe1ac");
  }
  c.globalAlpha=opacity;
}

// A three-metre tunnel section can straddle a passing car. Cut solid spans
// at vehicle depths, then draw the far half before the car and the near half
// afterwards. Only the original span owns the entrance or roadside post.
export function depthOrder(items){
  const actor=o=>!!o.car||o.key.startsWith("life");
  const cars=items.filter(actor);
  const count=items.length;
  for(let i=0;i<count;i++){
    const span=items[i];
    if(span.key!=="rail"&&span.key!=="tunnel"&&span.key!=="cable")continue;
    const cuts=cars.filter(car=>car.z>span.z&&car.z<span.end).sort((a,b)=>b.z-a.z);
    for(const car of cuts){
      const far={...span,z:car.z,front:false,post:false};
      if(span.key==="cable"){
        far.hanger=far.tower=false;
        far.m+=car.z-span.z;
      }
      items.push(far);
      span.end=car.z;
    }
  }
  return items.sort((a,b)=>(b.sortZ??b.z)-(a.sortZ??a.z) || Number(actor(a))-Number(actor(b)) ||
    Math.abs(b.offset||0)-Math.abs(a.offset||0));
}

// Do not draw a single long wire over all the houses between its endpoints.
export function addWires(items,poles) {
  for(let i=1;i<poles.length;i++){
    let a=poles[i-1];
    const b=poles[i];
    if(b.z-a.z>33||b.z<=12)continue;
    // The previous pole can already be behind the car while its wires
    // still cross the windscreen. Intersect the straight chord at 12 m,
    // above the frame, before projecting. Keep the original sag phase.
    const cut=max(0,(12-a.z)/(b.z-a.z));
    if(cut>0){
      const d=mix(a.d,b.d,cut);
      a={z:12,offset:mix(centre(a.d)+a.offset,centre(b.d)+b.offset,cut)-centre(d),
        rise:height(d)-mix(height(a.d),height(b.d),cut)};
    }
    for(let j=0;j<8;j++){
      const start=max(j/8,cut),end=(j+1)/8;
      if(end<=start)continue;
      items.push({key:"wire",z:mix(a.z,b.z,(start-cut)/(1-cut)),a,b,start,end,cut});
    }
  }
}
export function wireSpan(c,cam,{a,b,start,end,cut},projectScale) {
  function anchor(p){
    if(!p.anchor){
      const {x,y,f}=cam.project(p.z),u=x+p.offset*f;
      const scale=projectScale(p.z,u,f);
      p.anchor={x:u,y:y+(p.rise||0)*f-8.44*scale,w:scale*3.86,f};
    }
    return p.anchor;
  }
  const p=anchor(a),q=anchor(b);
  if(Math.min(p.x,q.x)>rightEdge+50||Math.max(p.x,q.x)<leftEdge-50)return;
  function point(t,k){
    // Project uniform samples in world space, including the wire's sag.
    const u=(t-cut)*p.f/((1-t)*q.f+(t-cut)*p.f);
    return [mix(p.x+k*p.w,q.x+k*q.w,u),mix(p.y,q.y,u)+4*t*(1-t)*mix(p.f,q.f,u)*.57];
  }
  for(const k of [-.35,0,.35])line(c,...point(start,k),...point(end,k),"#332538");
}

// Draw opaque silhouettes with a distance-dependent colour cast. Reducing
// globalAlpha for solid objects lets the lane markings show through a boot
// lid. Cache small source sprites, never screen-size copies or whole frames.
const tones=new WeakMap();
export function toned(sprite,haze,night) {
  const fog=Math.round(clamp(haze)*12), dark=Math.round(clamp(night)*4);
  if(!fog)return sprite;
  let cache=tones.get(sprite);
  if(!cache)tones.set(sprite,cache=new Map());
  const key=fog+dark*16;
  if(cache.has(key))return cache.get(key);
  const layer=document.createElement("canvas");
  layer.width=sprite.width;layer.height=sprite.height;
  const c=layer.getContext("2d");
  c.drawImage(sprite,0,0);
  c.globalCompositeOperation="source-atop";
  c.globalAlpha=fog/12*.83;
  box(c,0,0,layer.width,layer.height,["#c6c1bd","#c19f9b","#83788b","#584f70","#3b405f"][dark]);
  if(cache.size>=14)cache.delete(cache.keys().next().value);
  cache.set(key,layer);
  return layer;
}
