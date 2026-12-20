// The front and rear skins only cover the bumpers. The glass is set back
// from the bumpers and meets the door texture at the A and C pillars.
import {clamp,mix,wrap,vehicleWidth} from "./road.js";
import {box,line} from "./sky.js";
import {leftEdge,rightEdge} from "./frame.js";
import {toned} from "./layers.js";
import {sedanSide} from "./sedan-art.js";
import {carFinish} from "./coachwork.js";

const {min,max,round,floor,ceil}=Math;
export const sedanLength=4.42;
export const isSedan=car=>car&&(!car.type||car.type==="car"||car.type==="taxi");
const length=sedanLength, unit=1.39/37, belt=22*unit, roof=37*unit;
const half=vehicleWidth.car*27/62, crown=.648, near=.45;
const ink="#19192e";

// Project a vertical strip of the side elevation. Both sections refer to
// the same longitudinal coordinate. Shearing about the belt tilts the glass
// inwards without stretching the doors or moving a window pillar.
function flank(c,a,b,side,skip,front,sprite,glass,blink){
  const shear=glass?side*(half-crown)/(roof-belt):0;
  const x0=a.x+side*half*a.f-shear*(a.y-belt*a.f);
  const x1=b.x+side*half*b.f-shear*(b.y-belt*b.f);
  if((x1-x0)*side<.5)return;
  const start=max(floor(min(x0,x1)),leftEdge-ceil(max(0,shear*270)));
  const end=min(ceil(max(x0,x1)),rightEdge-floor(min(0,shear*270)));
  if(glass){c.save();c.transform(1,0,shear,1,0,0);}
  for(let x=start;x<end;x++){
    const t=clamp((x+.5-x0)/(x1-x0)),f=mix(a.f,b.f,t);
    const v=mix(skip,1,t*b.f/f),u=front?v:1-v;
    const src=min(sprite.width-1,floor(u*sprite.width));
    const base=mix(a.y,b.y,t),seam=round(base-belt*f);
    if(glass){
      const top=round(base-roof*f);
      if(top<270)c.drawImage(sprite,src,15,1,46,x,top,1,max(1,seam-top+1));
    }else if(seam<270){
      c.drawImage(sprite,src,60,1,66,x,seam,1,max(1,round(base)-seam));
      if(blink&&u>.23&&u<.254)box(c,x,seam+.16*f,1,max(1,.04*f),"#ffba32");
    }
  }
  if(glass)c.restore();
}

function windscreen(c,image,top,foot,body,bright){
  const y0=round(top.y-roof*top.f),y1=round(foot.y-belt*foot.f);
  for(let y=max(0,y0);y<=min(270,y1);y++){
    const t=clamp((y-y0)/max(1,y1-y0));
    const x=mix(top.x,foot.x,t),r=mix(crown*top.f,half*foot.f,t);
    if(x+r<leftEdge||x-r>rightEdge)continue;
    const row=clamp(round(17+39*t),17,56);
    // Stop inside the pillars. Mirror ears from the flat sprite should
    // never appear on the back window or a second time on the front door.
    const inset=round(53-15*t);
    const l=floor(x-r),w=ceil(x+r)-l;
    const f=mix(top.f,foot.f,t),rim=max(1,round(.047*f));
    if(y===y0){box(c,l,y,w,1,ink);continue;}
    box(c,l,y,w,1,t<.075?bright:body);
    if(t>.115&&w>4*rim){
      box(c,l+rim,y,w-rim*2,1,ink);
      c.drawImage(image,inset,row,186-inset*2,1,l+rim*2,y,w-4*rim,1);
    }
  }
}

function mirror(c,p,side,image){
  const w=max(2,round(.219*p.f)),h=max(1,round(.112*p.f));
  const x=round(p.x+side*.91*p.f-w*.5),y=round(p.y-.96*p.f);
  c.drawImage(image,side<0?3:162,42,21,12,x,y,w,h);
}

// z measures the leading visible end of the car. Clip individual panels
// against the eye rather than removing the entire car at a fixed distance.
export function drawSedan(c,s,cam,item,image,mist,night){
  const {car,z}=item;
  if(z+length<=near)return;
  const front=(car.dir??car.v)<0,taxi=car.type==="taxi";
  const yaw=clamp((car.dx||0)/(car.v||1),-.135,.135);
  function point(d){
    const {x,y,f}=cam.project(z+d);
    return {x:x+(car.x+yaw*d)*f,y,f};
  }
  const skip=max(0,near-z),a=point(skip),b=point(length);
  if(min(a.x-a.f,b.x-b.f)>(cam.right??rightEdge)||max(a.x+a.f,b.x+b.f)<(cam.left??leftEdge))return;
  const side=a.x>b.x?-1:1;
  const finish=taxi?null:carFinish(car);
  const body=finish?.body??(taxi?"#ef9a37":"#c7bdd0");
  const bright=finish?.light??(taxi?"#ffd798":"#efe4dd");
  const face=toned(image,mist,night);
  const at=x=>(front?x:142-x)*length/142;
  const phase=s.reducedMotion?0:floor(wrap(car.d*2.6,3));
  const texture=toned(sedanSide(taxi?"taxi":"car",phase,car),mist,night);
  function slab(p,q,height,width,color){
    const y=p.y-height*p.f,v=q.y-height*q.f;
    c.fillStyle=color;c.beginPath();
    c.moveTo(p.x-p.f*width,y);c.lineTo(q.x-q.f*width,v);
    c.lineTo(q.x+q.f*width,v);c.lineTo(p.x+p.f*width,y);
    c.closePath();c.fill();
  }
  const shadowStart=point(max(skip,.44));
  slab(shadowStart,b,0,.88,"#13152c84");
  slab(shadowStart,b,.042,.79,"#13152ca6");
  slab(a,b,.184,half,ink);
  for(const axle of [26,116]){
    if(at(axle)<skip)continue;
    const p=point(max(skip,at(axle)-.13));
    for(const sign of [-1,1]){
      const x=p.x+(half-.11)*sign*p.f;
      const base=round(p.y);
      box(c,x-.11*p.f,base-round(.35*p.f),.22*p.f,.35*p.f,ink);
      if(p.f>45)box(c,x-.065*p.f,base-round(.28*p.f),.018*p.f,.26*p.f,"#302c43");
    }
  }
  const wing=at(37)>=skip?point(at(37)):null;
  if(wing)mirror(c,wing,-side,face);
  slab(a,b,belt,half,body);
  for(const k of [-1,1])line(c,a.x+k*.69*a.f,a.y-belt*a.f,b.x+k*.69*b.f,b.y-belt*b.f,bright);
  const blink=s.time%1<.55&&car.indicator===(front?-side:side);
  flank(c,a,b,side,skip/length,front,texture,false,blink);
  flank(c,a,b,side,skip/length,front,texture,true,false);
  const sill=at(front?33:115),peak=at(front?50:98);
  if(sill>=skip)windscreen(c,face,point(peak),point(sill),body,bright);
  if(taxi&&at(74)>=skip){
    const p=point(at(74)),w=max(2,round(.43*p.f)),h=max(1,round(.15*p.f));
    c.drawImage(face,72,3,42,12,round(p.x-w/2),round(p.y-roof*p.f)-h,w,h);
  }
  if(wing)mirror(c,wing,side,face);
  if(skip>0||a.x-half*a.f>rightEdge||a.x+half*a.f<leftEdge)return;
  const left=floor(a.x-half*a.f),width=ceil(a.x+half*a.f)-left;
  const y=round(a.y-belt*a.f);
  // Exclude the old baked-in tyres and ground shadow. Both axles are now
  // set back from the bumper, under the wheel arches on the side panel.
  c.drawImage(face,12,front?63:59,162,front?46:49,left,y,width,max(1,round(16.3*unit*a.f)));
  if(finish?.style==="sport"&&!front){
    const lip=max(1,round(.043*a.f));
    box(c,left,y-lip,width,lip,ink);
    box(c,left+1,y-lip,width-2,1,bright);
  }
  const w=vehicleWidth.car*a.f,h=42*unit*a.f;
  return {x:a.x-w/2,y:a.y-h,w,h};
}
