// Keep separate drawings of the objects that overlap in a single elevation.
// Their fore/aft offsets are fractions of the full height, in road space.
// The combined elevation is used by small mirrors and cast shadows.
import {ease,hash} from "./road.js";
import {line} from "./sky.js";
import {toned} from "./layers.js";
import {lens} from "./cabin.js";
import {leftEdge,rightEdge,windscreen} from "./frame.js";

const parts=new WeakMap();
const {max,round}=Math;

export function depthPainter(){
  let target,ctx,stack;
  function start(image,depth=0){
    finish();
    target=image;
    stack=[];
    return layer(depth);
  }
  function layer(depth){
    const tile=document.createElement("canvas");
    tile.width=target.width;tile.height=target.height;
    const pen=tile.getContext("2d");
    if(ctx)pen.setTransform(ctx.getTransform());
    stack.push({tile,depth});
    ctx=pen;
    return pen;
  }
  function finish(){
    if(!target)return;
    const c=target.getContext("2d");
    c.clearRect(0,0,target.width,target.height);
    for(const {tile} of stack)c.drawImage(tile,0,0);
    if(stack.length>1)parts.set(target,stack);
    ctx=target=null;
  }
  return {start,layer,finish};
}

// Wheels are vertical circles in the direction of travel. The front and
// rear rims separate gradually as the rider passes the side window.
function bicycle(c,cam,item,height,mist){
  const back=item.key.startsWith("lifeRide"),sign=back?1:-1;
  function point(d,h){
    const z=item.z+d*sign,p=cam.project(z),x=p.x+item.offset*p.f;
    const f=height*lens.f/Math.hypot(z,(x-lens.x+windscreen)/p.f)/1.7;
    return [x,p.y-h*f];
  }
  const ink=mist>.05?"#41455c":"#19192d";
  const w=max(1,round(lens.f*.037/item.z));
  for(const d of [-.48,.51]){
    let prev=point(d,.632);
    for(let i=1;i<=20;i++){
      const a=i*Math.PI/10;
      const next=point(d+.315*Math.sin(a),.316+.315*Math.cos(a));
      line(c,...prev,...next,ink,w);
      if(i%5===0&&item.z<16)line(c,...next,...point(d,.316),"#9c9db3");
      prev=next;
    }
    line(c,...point(d,.316),...point(-.05,.44),ink,w);
    const post=d>0?point(.29,.93):point(-.13,.84);
    line(c,...point(d,.316),...post,ink,w);
    line(c,...post,...point(-.05,.44),"#607ba1",w);
  }
  line(c,...point(-.13,.84),...point(.29,.93),"#8d9ab4",w);
}

// Reproject each tier from its own position. At long range the difference
// shrinks to a fraction of a texel, so use the precomposed image there.
export function drawRelief(c,cam,item,image,height,mist,night){
  const stack=parts.get(image);
  if(!stack)return false;
  const {z,offset}=item;
  const range=height>3?108:height>1?65:42;
  if(z>=range)return false;
  const spread=ease((range-z)/(range*.43));
  const actor=item.key.startsWith("life");
  const seed=actor?0:hash(Math.floor(item.d*3)+round(offset*11));
  const thick=height*spread*(actor?1:.86+.29*seed);
  const bike=item.key.startsWith("lifeRide")||item.key.startsWith("lifeCycle");
  for(const part of stack){
    if(bike&&part===stack[0]){
      bicycle(c,cam,item,height,mist);
      continue;
    }
    const {tile,depth}=part;
    const dist=max(.85,z+depth*thick);
    const {x,y,f}=cam.project(dist),u=x+offset*f;
    const size=height*lens.f/Math.hypot(dist,(u-lens.x+windscreen)/f);
    const h=max(1,round(size)),w=max(1,round(size*tile.width/tile.height));
    if(u+w*.5<leftEdge||u-w*.5>rightEdge||y-h>=270||y<0)continue;
    c.drawImage(toned(tile,mist,night),round(u-w/2),round(y)-h,w,h);
  }
  return true;
}
