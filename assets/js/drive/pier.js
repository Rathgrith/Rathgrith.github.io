// Perspective shared by the rides, mill and freight terminal.
import {centre,height,slope,clamp,mix,hash} from "./road.js";
import {lens,carCenter} from "./cabin.js";
import {leftEdge,rightEdge,windscreen} from "./frame.js";
import {light} from "./light.js";
import {box,line,tint,color} from "./sky.js";

const {round,min,max,cos,sin,floor}=Math;
export const deck=1.22;
const silver="#bda9a2",shadow="#3c3652",warm="#ffae4c",cream="#ffdf9d";

export function projectSite(s,cam,item,angle=.81) {
  const d=item.subject.d;
  const cx=lens.x-windscreen+cam.pan;
  const origin=centre(d)+item.offset-centre(s.distance)-s.x+carCenter;
  const tangent=slope(d);
  const bridge=item.subject.region.kind==="bridge";
  // The road grade and the water are separate surfaces. A descending lane
  // may put the road point above the horizon, but can never raise the sea.
  const eye=item.subject.pier?2.92+clamp(height(s.distance)-height(d),-.72,1.63)+(bridge?1.18:0):1.34+height(s.distance)-height(d);
  const co=cos(angle),si=sin(angle);
  function world(x,y,dz) {
    const z=max(1.45,item.z+dz),f=lens.f/z;
    return {x:cx+(origin+x+dz*tangent)*f,y:cam.h+(eye-y)*f,f};
  }
  // Local u follows the shore frontage, v points toward the driver.
  function point(u,y,v) {
    return world(u*co+v*si,y,u*si-v*co);
  }
  // Match the visible ground even when the lane descends past the horizon
  // plane. The bank is clipped by the real verge in drawGround.
  const grade=dz=>min(eye-.12,eye-1.34-height(s.distance)+height(d+dz));
  return {point,world,co,si,bridge,eye,grade,mill:item.subject.key==="waterwheel",
    port:item.subject.key==="harbor",autumn:s.seasonal.autumn,winter:s.frost};
}

// Pixel beams are clipped before rasterising. In particular a nearby support
// can project well beyond the windscreen when passing the end of the pier.
export function beam(c,a,b,col,w=.08) {
  const size=max(1,round((a.f+b.f)*.5*w));
  let lo=0,hi=1;
  const dx=b.x-a.x,dy=b.y-a.y;
  if(dx===0){
    if(a.x<leftEdge-size||a.x>rightEdge+size)return;
  } else {
    const x0=(leftEdge-size-a.x)/dx,x1=(rightEdge+size-a.x)/dx;
    lo=max(lo,min(x0,x1));hi=min(hi,max(x0,x1));
  }
  if(dy===0){
    if(a.y< -size||a.y>270+size)return;
  } else {
    const y0=(-size-a.y)/dy,y1=(270+size-a.y)/dy;
    lo=max(lo,min(y0,y1));hi=min(hi,max(y0,y1));
  }
  if(hi<=lo)return;
  // Thicker girders taper with depth. Cover each in one pass instead of
  // repeatedly stamping large pixel squares down the entire length.
  if(size>=3) {
    const len=Math.hypot(dx,dy);
    if(!len)return;
    const edge=(t,side)=>{
      const r=side*w*mix(a.f,b.f,t)*.5/len;
      return {x:a.x+t*dx+dy*r,y:a.y+t*dy-dx*r};
    };
    panel(c,[edge(lo,-1),edge(hi,-1),edge(hi,1),edge(lo,1)],col);
    return;
  }
  const x=a.x-floor(size/2),y=a.y-floor(size/2);
  if(round(a.y)===round(b.y)){
    box(c,x+dx*(dx<0?hi:lo),y,Math.abs(dx)*(hi-lo)+size,size,col);
    return;
  }
  if(round(a.x)===round(b.x)){
    box(c,x,y+dy*(dy<0?hi:lo),size,Math.abs(dy)*(hi-lo)+size,col);
    return;
  }
  line(c,x+dx*lo,y+dy*lo,x+dx*hi,y+dy*hi,col,size);
}
export function panel(c,points,col) {
  c.fillStyle=col;
  c.beginPath();c.moveTo(round(points[0].x),round(points[0].y));
  for(let i=1;i<points.length;i++)c.lineTo(round(points[i].x),round(points[i].y));
  c.closePath();c.fill();
}

// A vertical plane, left and right bottom corners at unequal depths.
export function wall(c,tex,a,b,h) {
  const lo=max(leftEdge,round(a.x)),hi=min(rightEdge,round(b.x));
  if(hi<=lo||max(a.y,b.y)<0)return;
  for(let x=lo;x<hi;x++){
    const t=clamp((x+.5-a.x)/(b.x-a.x)),f=mix(a.f,b.f,t);
    const u=min(tex.width-1,floor(t*b.f/f*tex.width));
    const y=mix(a.y,b.y,t),top=round(y-h*f);
    if(top<270&&y>0)c.drawImage(tex,u,0,1,tex.height,x,top,1,max(1,round(y)-top));
  }
}
export function prism(c,P,u,y,v,w,h,d,front,side,roof) {
  const a=P(u-w,y,v+d),b=P(u+w,y,v+d);
  const l=P(u-w,y,v-d),r=P(u+w,y,v-d);
  const face=(a,b,material)=>{
    if(b.x<=a.x)return;
    if(typeof material==="string")panel(c,[a,b,{x:b.x,y:b.y-h*b.f},{x:a.x,y:a.y-h*a.f}],material);
    else wall(c,material,a,b,h);
  };
  face(l,a,side);face(b,r,side);face(a,b,front);
  if(roof)panel(c,[P(u-w,y+h,v-d),P(u+w,y+h,v-d),P(u+w,y+h,v+d),P(u-w,y+h,v+d)],roof);
}

// A solid quay runs from the low-water mark to the plaza. Its outer
// corners, dry surface and reflected outline all use the same projection.
function breakwater(c,model,p,time,night,w,d){
  const {point:P,bridge,mill}=model;
  const pad=bridge?5.5:mill?2.9:model.port?2.65:4.6;
  const near=mill?d:d+pad;
  const outline=[[-w-pad,-d-.4],[-w-pad,near-1.8],[-w-.8,near],
    [w+.5,near],[w+1.18,near-.78],[w+1.18,-d-.76],[-w-.6,-d-.76]];
  const top=.82;
  const rim=y=>outline.map(([x,z])=>P(x,y,z));
  const water=rim(0),cap=rim(top);
  const rock=night>.42?"#252442":"#534d63";
  const wet=night>.42?"#14162f":"#33344e";
  const crown=night>.42?"#625673":"#b09787";
  const foam=night>.42?"#877e9c":"#c9eae2";
  panel(c,water,wet);
  panel(c,cap,p.metal);
  if(!model.port){
    const {autumn,winter}=model;
    const moss=tint(color(color(0x58694b,0x9d654c,autumn),0xc9cbd8,winter),0x282339,night*.85);
    const leaf=tint(color(color(0xaaba62,0xe48c50,autumn),0xf4ede0,winter),0x414361,night*.91);
    panel(c,cap,moss);
    // Shrubs sit on the landward side of the rock armour. Their roots
    // move with the island, independently of the animated reflections.
    for(let i=0;i<34;i++){
      const u=-w-.85-hash(i+31)*(pad-1.45);
      const v=mix(near-1.9,-d+.48,i/34);
      const root=P(u,top,v),r=root.f*(.33+hash(i*39)*.71);
      if(root.x+r<leftEdge||root.x-r>rightEdge||root.y>270+r)continue;
      const x=root.x,y=root.y;
      box(c,x-r,y-r*.42,2*r,.54*r,p.deep);
      box(c,x-r*.85,y-r*.78,r*1.72,r*.58,moss);
      box(c,x-r*.56,y-r,r*1.04,r*.64,moss);
      box(c,x-r*.56,y-r,r*.57,max(1,r*.15),leaf);
      box(c,x-r*.85,y-r*.78,r*.28,max(1,r*.13),leaf);
      if(i%4===0)box(c,x+r*.1,y-r*.72,max(1,r*.18),max(1,r*.14),p.edge);
    }
  }
  for(let i=0;i<outline.length;i++){
    const j=(i+1)%outline.length,a=water[i],b=water[j];
    if(b.x<=a.x||b.x<leftEdge-28||a.x>rightEdge+28||min(a.y,b.y)>360)continue;
    const [u,v]=outline[i],[x,z]=outline[j];
    const at=(t,y)=>P(mix(u,x,t),y,mix(v,z,t));
    // A battered stone wall and a dark intertidal line. Small reflections
    // start at the toe, so a passing wave cannot lift the infrastructure.
    panel(c,[cap[i],cap[j],at(1,-.11),at(0,-.11)],rock);
    panel(c,[at(0,.26),at(1,.26),at(1,-.42),at(0,-.42)],"#171833ad");
    beam(c,cap[i],cap[j],crown,.14);
    beam(c,at(0,.48),at(1,.48),p.deep,.064);
    const count=Math.ceil(Math.hypot(x-u,z-v)/.85);
    for(let k=0;k<count;k++){
      const t=k/count,seed=i*241+k*11;
      const q=at(t,0),f=q.f;
      if(q.x<leftEdge-1.5*f||q.x>rightEdge+1.5*f||q.y>304)continue;
      if(f>7){
        beam(c,at(t,.48),at(t,.74),wet,.068);
        beam(c,at(t+.43/count,.22),at(t+.43/count,.48),wet,.051);
      }
      // Leave the millrace open between its two abutments.
      if(mill&&i===2&&mix(u,x,t)<.4)continue;
      const h=.19+.42*hash(seed+5),r=(.31+.4*hash(seed))*f;
      const px=q.x,py=q.y+f*(.04+hash(seed+7)*.17);
      const tip={x:px-r*.12,y:py-f*h},l={x:px-r*.61,y:py-h*f*.82};
      const lo={x:px-r,y:py},hi={x:px+r,y:py};
      panel(c,[lo,l,tip,{x:px+r*.68,y:py-f*h*.64},hi],k%3?wet:p.deep);
      panel(c,[lo,l,tip,{x:px+r*.13,y:py-f*h*.49}],k%2?p.metal:rock);
      if(k%3===1)box(c,l.x,l.y,r*.51,1,crown);
      const phase=sin(time*1.8+seed);
      box(c,px-r,py,r*2,1,phase>.24?foam:wet);
      for(let n=1;n<min(29,1.68*f);n+=2){
        const dx=r*sin(n*3.76+time+seed)*.68;
        box(c,px-r*.56+dx,py+n,r*1.43,1,n===3&&phase<-.1?"#f5ecc576":"#1e1c3c70");
      }
      if(night>.2&&k%5===1)light(c,px,py+f*.44,r*2,f*1.43,"#ffab42",night*.37*c.globalAlpha);
    }
  }
}

export function foundation(c,model,palette,time,night,w,d,bank) {
  const {point:P,world,co,si,bridge,grade}=model;
  const {deep,metal,edge,bulb}=palette;
  breakwater(c,model,palette,time,night,w,d);
  // Fan the quay into a broad paved bank. Only its landward edge follows
  // the grade of the road. The bridge crosses above a separate rocky spit.
  const start=w*co+d*si-2.4,stop=bridge?11.8:bank,dz=w*si-d*co+.23;
  const q=(x,y,z=0)=>{
    const t=clamp((x-start)/(stop-start));
    return world(x,y+(bridge?0:t*(grade(dz+z)-deck)),dz+z);
  };
  const front=-6.2,back=6.7;
  if(!bridge){
    // The low shoulder can project below the waterline on a descent. Fan
    // the ramp into the approach, keeping the waterline at the outer toe.
    const first=model.mill?1.4:-1.2;
    const a=world(first,.78,front),b=world(first,.78,back);
    const approach=q(stop,.86,front-8),exit=q(stop,.86,back+7);
    const toe=world(first,-.06,front);
    panel(c,[a,b,exit,q(stop,.86,0),approach],metal);
    panel(c,[a,approach,q(stop,-.13,front-8),toe],deep);
    beam(c,a,approach,silver,.16);
  }
  panel(c,[q(start,.86,front),q(stop,.86,front),q(stop,.86,back),q(start,.86,back)],metal);
  panel(c,[q(start,.86,front),q(stop,.86,front),q(stop,-.13,front),q(start,-.13,front)],deep);
  beam(c,q(start,.86,front),q(stop,.86,front),silver,.18);
  for(let x=start;x<stop;x+=1.4){
    beam(c,q(x,.83,front),q(x,-.06,front),metal,.18);
  }
  panel(c,[q(start,deck,-1.65),q(stop,deck,-1.65),q(stop,deck,1.65),q(start,deck,1.65)],silver);
  panel(c,[q(start,.68,-1.65),q(stop,.68,-1.65),q(stop,deck,-1.65),q(start,deck,-1.65)],deep);
  for(const side of [-1.6,1.6]){
    beam(c,q(start,deck,side),q(stop,deck,side),edge,.09);
    beam(c,q(start,2.09,side),q(stop,2.09,side),metal,.083);
    for(let x=start;x<=stop;x+=1.2)beam(c,q(x,deck,side),q(x,2.12,side),deep,.073);
  }
  if(bridge){
    beam(c,q(stop,0,-1.6),q(stop,2.6,-1.6),deep,.27);
    beam(c,q(stop,2.24,-1.6),q(stop,2.56,-1.6),warm,.3);
  }
  prism(c,P,0,.74,0,w,.48,d,metal,deep,metal);
  for(const [u1,v1,u2,v2] of [[-w,-d,-w,d],[-w,d,w,d],[w,d,w,-d]]) {
    const a=P(u1,deck,v1),b=P(u2,deck,v2);
    if(a.x>=b.x)continue;
    beam(c,a,b,edge,.09);
    beam(c,P(u1,.86,v1),P(u2,.86,v2),deep,.14);
    const count=u1===u2?10:19;
    for(let j=0;j<count;j++) {
      const u=mix(u1,u2,j/count),v=mix(v1,v2,j/count);
      beam(c,P(u,.75,v),P(u,deck,v),deep,.068);
      if(j%3===0)bulb(P(u,1.06,v),warm,.057);
    }
  }
  // Horizontal seams follow the plane of the timber landing.
  for(let j=-4;j<=4;j++)beam(c,P(-w,deck,j*d/4.6),P(w,deck,j*d/4.6),shadow,.04);
  const v=d-.56;
  for(const x of [.85-w,w-.85]) {
    const a=P(x,deck,v),b=P(x,3.73,v);
    beam(c,a,b,deep,.17);beam(c,a,b,metal,.06);
    beam(c,P(x,3.24,v),b,cream,.25);bulb(b,warm,.12);
  }
}
