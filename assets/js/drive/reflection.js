// Build one short stretch of the road behind the car. The three mirrors
// share its depths, but project from different eyes with different lenses.
import { area, branchAt, centre, ease, hash, height, incline, pulloutWidth, seasonAt, sectorAt,
  slope, tunnel, tunnelShade, warAt, wrap } from "./road.js";
import { box, line, shade, tint, color as blendRGB } from "./sky.js";
import { makeObjects, vehicleLights, vehicleSprite, vehicleWidth } from "./objects.js";
import { hasRail, toned } from "./layers.js";

const {round,floor,max,min,abs}=Math;
const sides=[-1,1], close=1.6, range=96;
let standalone;

function palette(s) {
  const color=(...args)=>tint(shade(s,...args),0x242238,.1);
  const road=shade(s,0x656b7c,0x65536b,0x2d3048,0x43485f);
  return {
    sky:color(0x70b5db,0xd97986,0x292945,0x82869e),
    haze:color(0xb4e4e8,0xffb984,0x6f4b71,0xabb4c5),
    hills:color(0x567088,0x89516a,0x24243f,0x50526b),
    sea:color(0x4695b1,0x9b6886,0x273050,0x606679),
    frost:color(0xd8e1e8,0xc1a7af,0x4f5165,0x9596a7),
    urban:color(0x666377,0x624860,0x25263e,0x515168),
    sand:color(0xcf9b72,0xbf795c,0x483347,0x745965),
    earth:color(s.season==="autumn"?0xaf7448:0x5f8261,0x63445a,0x1f2339,0x485160),
    surface:[tint(road,0x242238,.08),tint(road,0x242238,.12)],
    edge:color(0x4b4d67,0x473c53,0x28243a,0x343750),
    stripe:color(0xf3e4d3,0xe8cdb3,0x93849c,0xc4bfcf),
    air:tint(blendRGB(0xd0d7df,0xca965e,s.dust),0x464963,s.night)
  };
}

export function rearScene(s,shapes) {
  // The game passes its current atlas. Standalone cabin tests have no
  // forward view to supply it, so initialise a local atlas only then.
  shapes??=standalone??=makeObjects();
  const d=s.distance, eye=centre(d)+s.x, elevation=height(d)+1.16;
  const heading=slope(d)+s.yaw*.55, tilt=incline(d)*.63;
  const air=.043*s.fog+.03*s.dust+.012*s.snow+.005*s.rain;
  function point(z,outside) {
    const mist=air?1-Math.exp(-outside*air):0;
    return {z,bay:pulloutWidth(s,d-z),x:heading+(centre(d-z)-eye)/z,y:(elevation-height(d-z))/z-tilt,mist};
  }
  const cars=[];
  for(const car of s.traffic||[]) {
    const z=d-car.d;
    if(z<1.8||z>=range)continue;
    const type=car.type||"car", key=vehicleSprite(type,-(car.dir??car.v));
    const dark=max(tunnelShade(car.d),s.night);
    cars.push({car,key,dark,z,width:vehicleWidth[type]});
  }
  cars.sort((a,b)=>b.z-a.z||b.car.x-a.car.x);

  // Snap road samples to metre boundaries, portals and the exact depth of
  // every vehicle. A three-metre wall or rail must never straddle a car.
  const spans=[],col=palette(s);
  let outside=0, near=point(close,0), next=cars.length-1, gate, mouth;
  // Walk the integer grid directly, even after a long drive. Recomputing
  // the next boundary by subtracting near.z can repeat a rounded metre.
  let m=Math.ceil(d-close)-1;
  while(near.z<range) {
    const inside=tunnel(m);
    if(!gate&&inside&&!tunnel(m+1))gate=near;
    if(!mouth&&!inside&&tunnel(m+1))mouth=near;
    const vehicle=next>=0&&cars[next].z===near.z;
    while(next>=0&&cars[next].z===near.z) {
      const item=cars[next--];
      item.p=near;
      const haze=.045+.33*item.dark+near.z*.0027+near.mist*.82;
      item.sprite=toned(shapes[item.key],haze,item.dark);
    }
    const z=min(d-m,near.z+near.z*near.z*.006,next<0?range:cars[next].z);
    if(!inside)outside+=z-near.z;
    const far=point(z,outside),at=d-(near.z+z)/2;
    const kind=sectorAt(m)===s.index?s.area.kind:area(s,sectorAt(m)).kind;
    const coast=kind==="water"||kind==="tropical";
    const branch=branchAt(s,at);
    const frosty=kind==="snow"||s.frost>.12+hash(m*41)*.8||seasonAt(s,m)==="winter";
    const ground=frosty?col.frost:kind==="city"?col.urban:kind==="desert"?col.sand:col.earth;
    const rail=side=>!(side<0&&s.checkpoint&&abs(m-s.checkpoint.d)<12)&&hasRail(kind,side)&&(branch===null||branch*side<0||branch*side>=8);
    const rails=inside?0:Number(rail(-1))+2*Number(rail(1));
    const wall=inside&&(vehicle||near===gate||near.z===close||
      (wrap(m,3)===2&&near.z===d-(m+1)));
    spans.push({m,near,far,inside,kind,coast,ground,branch,rails,wall,frosty,
      mark:floor(m/5)&1,post:far.z===d-m});
    if(far.z===d-m)m--;
    near=far;
  }
  return {spans:spans.reverse(),gate,mouth,cars,palette:col,shapes,heading};
}

function vehicle(c,s,m,p,item,limit) {
  const {car,key,sprite,dark,width,z}=item;
  const u=p.x+p.f*car.x;
  const w=max(2,round(m.focus*width/Math.hypot(z,(u-m.vp)/p.f)));
  const h=max(2,round(w*sprite.height/sprite.width));
  const left=round(u-w*.5),base=round(p.y),top=base-h;
  if(left+w<m.x||left>m.x+m.w||top>=limit)return;
  const hidden=limit<base;
  if(hidden){c.save();c.beginPath();c.rect(m.x,m.y,m.w,limit-m.y);c.clip();}
  box(c,left+1,base-1,max(1,w-2),max(1,h*.08),"#100d22ad");
  c.drawImage(sprite,left,top,w,h);
  // The near road has already been drawn, leaving room for wet-road glints.
  // An overtaken vehicle shows headlights. Oncoming traffic shows its rear.
  const tail=(car.dir??car.v)<0, mist=item.p.mist;
  const blink=s.time%1<.55?(car.indicator||0)*(tail?-1:1):0;
  const beam=max(dark,s.rain,s.fog,s.snow*.75);
  const wet=hidden||tunnel(car.d)?0:max(s.rain,s.snow*.36);
  for(const [sx,sy] of vehicleLights[key]) {
    const side=Math.sign(sx-.5);
    const signal=blink&&(side===0||side===blink),stop=tail&&car.brake;
    const power=(signal||stop?1:beam)*(1-mist*.72);
    const bulb=max(1,round(w*.13));
    if(power<.05)continue;
    const lx=round(left+sx*w)+(side?0:blink*bulb),ly=round(top+sy*h);
    const glow=signal?"#ffac37":tail?"#ff4331":"#ffe5a0";
    const lamp=signal?"#ffe079":tail?(stop?"#ffac77":"#ff6046"):"#fff6ba";
    if(power>.1) {
      c.globalAlpha=.13*power;
      box(c,lx-bulb*1.4,ly-bulb,bulb*3+1,bulb*2+1,glow);
      c.globalAlpha=.34*power;
      box(c,lx-bulb,ly-bulb*.5,2*bulb+1,bulb+1,glow);
      if(wet>.1)for(let i=0;i<5;i++) {
        const r=bulb*(.4+.67*hash(i+floor(car.d*3)));
        c.globalAlpha=(5-i)*.095*wet*power;
        box(c,lx-r,base+i*.12*p.f,2*r,max(1,.09*p.f),glow);
      }
    }
    c.globalAlpha=1-.58*mist;
    box(c,lx-floor(bulb/2),ly,bulb,max(1,round(bulb*.54)),lamp);
    c.globalAlpha=1;
  }
  if(hidden)c.restore();
}

function tunnelWalls(c,a,b,metre) {
  // Keep the lower orange stripe and overhead lamps separate at a distance.
  function panel(col,x,y,u,v) {
    c.beginPath();
    c.moveTo(round(x),round(a.y-y*a.f)); c.lineTo(round(x),round(a.y-v*a.f));
    c.lineTo(round(u),round(b.y-v*b.f)); c.lineTo(round(u),round(b.y-y*b.f));
    c.closePath();c.fillStyle=col;c.fill();
  }
  const top=round(a.y-a.f*5.6),end=round(b.y-b.f*5.6);
  c.fillStyle="#211e30";c.beginPath();
  c.moveTo(round(a.x-a.f*4.72),top);c.lineTo(round(a.x+a.f*4.72),top);
  c.lineTo(round(b.x+b.f*4.72),end+1);c.lineTo(round(b.x-b.f*4.72),end+1);
  c.closePath();c.fill();
  for(const side of sides) {
    const x=a.x+side*4.72*a.f,u=b.x+side*4.72*b.f;
    panel("#373348",x,0,u,5.6);
    panel("#594958",x,.08,u,1.7);
    panel("#c5744d",x,1.08,u,1.08+max(.16,.9/a.f));
    if(wrap(metre,12)<3){
      panel("#ef935634",x,4,u,5.35);
      panel("#ffd37e",x,4.4,u,4.4+max(.4,1/a.f));
    }
  }
}

function roadside(c,s,m,scene,span,a,b) {
  const {kind,coast,post,m:metre,branch,rails,frosty}=span;
  for(const side of sides) {
    const nearOffset=side<0?-span.near.bay:0, farOffset=side<0?-span.far.bay:0;
    const x=a.x+(4.26*side+nearOffset)*a.f,u=b.x+(4.26*side+farOffset)*b.f;
    if(min(x,u)>m.x+m.w+8||max(x,u)<m.x-8)continue;
    if(post&&metre%8===0) {
      const i=metre/8, lamp=kind==="bridge"||kind==="city"||coast&&side<0;
      const offset=side*(lamp?5.2:7.2+hash(i)*1.65)+farOffset;
      if((!lamp||wrap(i,3)===0)&&(branch===null||abs(branch-offset)>(lamp?3.8:7))){
        const season=seasonAt(s,metre),war=warAt(s,metre)>hash(i+5);
        const key=lamp?"lamp":war?"ruin":frosty?"snowpine":kind==="tropical"?"palm":
          kind==="desert"?"cactus":season==="spring"?"sakura":season==="autumn"?"maple":"tree";
        const x0=b.x+offset*b.f,image=scene.shapes[key];
        const scale=m.focus/Math.hypot(span.far.z,(x0-m.vp)/b.f);
        const h=max(2,round((lamp?6.7:4.6+hash(metre)*2.5)*scale));
        const w=max(1,round(h*image.width/image.height));
        if(x0+w/2>=m.x&&x0-w/2<=m.x+m.w) {
          const haze=.06+span.far.z*.004+s.night*.26+span.far.mist*.81;
          const sprite=toned(image,haze,s.night);
          const left=round(x0-w/2),top=round(b.y)-h;
          if(lamp&&side>0){
            c.save();c.translate(left+w,top);c.scale(-1,1);c.drawImage(sprite,0,0,w,h);c.restore();
          }else c.drawImage(sprite,left,top,w,h);
          if(lamp&&!war&&s.night>.25){
            const lx=x0-side*w*.33,ly=top+h*.11;
            c.globalAlpha=s.night*(1-.67*span.far.mist);
            box(c,lx-2,ly-1,5,3,"#ffbf6238");box(c,lx-1,ly,2,1,"#ffda8e");c.globalAlpha=1;
          }
        }
      }
    }
    if(rails&(side<0?1:2)){
      const y=a.y-.69*a.f,v=b.y-.69*b.f;
      if(post&&metre%4===0)box(c,u,v,1,max(1,b.f*.7),"#4b4359");
      c.globalAlpha=1-span.near.mist*.78;
      line(c,x,y,u,v,"#a18e96",max(1,round(a.f*.14)));
      if(a.f>5)line(c,x,y,u,v,s.night>.5?"#ac8883":"#e4c1a3");
      c.globalAlpha=1;
    }
  }
}

// Near rises own the asphalt. Remember their skyline for each reflected
// object, then paint walls, vehicles, lamp reflections and spray back to front.
function road(c,s,m,spans,col,points,limits,gate,opening) {
  let bottom=m.y+m.h;
  for(let i=spans.length-1;i>=0;i--) {
    const {kind,coast,inside,mark,branch,ground,near,far}=spans[i];
    const a=points[i+1],b=points[i];
    // The clip remains active as we reverse direction to paint objects.
    if(near===gate){c.save();c.clip(opening);}
    bottom=min(bottom,round(a.y));
    limits[i]=bottom;
    const top=round(b.y),height=bottom-top;
    if(height<=0)continue;
    bottom=top;
    const f=(a.f+b.f)/2,mid=(a.x+b.x)/2,bay=(near.bay+far.bay)*.5;
    const strip=(l,r,color)=>box(c,round(mid+l*f),top,max(1,round(mid+r*f)-round(mid+l*f)),height,color);
    if(!inside) {
      box(c,m.x,top,m.w,height,kind==="bridge"||coast?col.sea:ground);
      if(coast) {
        const shore=mid-(5.51+bay)*f;
        box(c,shore,top,max(0,m.x+m.w-shore),height,ground);
      }
    }
    if(branch!==null) {
      c.globalAlpha=1-ease((abs(branch)-27)/16);
      strip(branch-2.7,branch+2.7,col.edge);
      strip(branch-2.52,branch+2.52,col.surface[mark]);
      for(const side of sides)strip(branch+side*2.3-.055,branch+side*2.3+.055,col.stripe);
      c.globalAlpha=1;
    }
    if(inside)strip(-4.8,4.8,"#282636");
    strip(-4.29-bay,4.29,inside?"#353146":col.edge);
    const at=s.distance-(near.z+far.z)*.5;
    if(bay>0) {
      strip(-3.55-bay,-3.55,col.surface[1-mark]);
      if(bay>.16&&bay<2.45&&wrap(at,3)<.65)strip(-3.39-bay,-3.55,col.edge);
    }
    strip(-3.55,3.55,inside?"#282538":col.surface[mark]);
    // The through lane becomes dashed at a turnout. The outer stripe
    // follows its tapers, just like the edge of the asphalt and guardrail.
    if(bay>.1)strip(-3.51-bay,-3.39-bay,col.stripe);
    for(const side of sides) {
      if(side<0&&bay>0?wrap(at,4)<1.6:mark||branch===null||branch*side<=0||branch*side>6.1)
        strip(3.45*side-.06,3.45*side+.06,inside?"#b89e95":col.stripe);
      if(!inside&&s.wet>.1&&f>2) {
        c.globalAlpha=s.wet*.14;
        strip(2.28*side-.56,2.28*side+.56,col.haze);
        c.globalAlpha=1;
      }
    }
    if(inside||kind==="bridge"||kind==="mountain")strip(-.07,.07,inside?"#cf8557":"#f4cb87");
    else if(mark)strip(-.07,.07,col.stripe);
    if(near.mist>.01){
      c.globalAlpha=near.mist;box(c,m.x,top,m.w,height,col.air);c.globalAlpha=1;
    }
  }
}

function particles(c,s,m,depth) {
  if(s.snow>.001)layer(true);
  if(s.rain>.001)layer(false);
  function layer(snow){
    const count=m.w*(snow?s.snow*.21:s.rain*.12);
    if(count<1)return;
    const t=s.reducedMotion?0:s.time;
    const seed=depth*113+(snow?51:0);
    for(let i=0;i<count;i++) {
      const drift=hash(i*34+seed),near=depth<5;
      const x=m.x+wrap(hash(i*169+seed)*m.w+(drift-.3)*t*6,m.w);
      const y=m.y+wrap(hash(i*723+seed)*m.h+t*(snow?6:54)*(drift+.64)*(near?1.8:1),m.h);
      box(c,x,y,1,snow?1:near?3:2,snow?(near?"#fffae9b3":"#f7fbff77"):"#c5d6f85d");
    }
  }
}

function backdrop(c,s,m,scene) {
  const {palette:col,heading,spans}=scene;
  const {x,y,w,h,horizon,focus}=m;
  const distant=spans[0],city=distant.kind==="city";
  box(c,x,y,w,h,col.sky);
  box(c,x,horizon-h*.24,w,h*.25,col.haze);
  const step=city?6:3;
  const pan=floor(s.distance*.04+heading*focus);
  for(let i=-1;i<=w/step;i++) {
    const at=i-floor(pan/step);
    const u=x+i*step+wrap(pan,step);
    const rise=city?.055+hash(at)*.145:.072+.036*Math.sin(at*.54)+.04*hash(at);
    const top=horizon-round(h*rise);
    box(c,u,top,step,horizon-top+1,col.hills);
    if(city&&s.night>.4)box(c,u+1,top+1,1,1,"#ffc295");
  }
  box(c,x,horizon,w,h,distant.kind==="bridge"?col.sea:distant.ground);
  c.globalAlpha=distant.far.mist;
  box(c,x,y,w,h,col.air);c.globalAlpha=1;
}

// Draw at the glass's native pixel resolution. Only the finished bitmap
// needs the curved clip and scaling of the housing on the main canvas.
export function reflect(target,s,m,scene) {
  if(!m.buffer) {
    const canvas=document.createElement("canvas");
    canvas.width=m.w;canvas.height=m.h;
    m.buffer=canvas.getContext("2d");
    m.buffer.imageSmoothingEnabled=false;
    m.buffer.translate(-m.x,-m.y);
    m.points=[];m.limits=[];
  }
  const c=m.buffer;
  const {x,y,w,h,horizon,dir,focus,vp,points,limits}=m;
  const {spans,gate,mouth,palette:col,cars}=scene;
  const project=p=>({x:vp+focus*(p.x-dir*.96/p.z),y:horizon+focus*p.y,f:focus/p.z});
  points[0]=project(spans[0].far);
  for(let i=0;i<spans.length;i++)points[i+1]=project(spans[i].near);
  backdrop(c,s,m,scene);

  // The far ends of the bore fade into darkness over the final dozen
  // metres. Clipping the interior to its opening keeps it behind the hill.
  let opening;
  if(gate){
    const p=project(gate),l=round(p.x-4.72*p.f),t=round(p.y-5.6*p.f);
    const rw=round(p.x+4.72*p.f)-l,rh=round(p.y)-t;
    c.globalAlpha=1-ease((gate.z-range+16)/16);
    box(c,l-2*p.f,t-2*p.f,rw+4*p.f,rh+2*p.f,"#675c72");
    box(c,l-2*p.f,t-2*p.f,rw+4*p.f,1.7*p.f,"#8b7883");
    box(c,l-p.f*.4,t-p.f*.45,rw+p.f*.8,max(1,p.f*.45),"#46394d");
    for(const u of [l-p.f,l+rw+p.f*.35]) {
      box(c,u,t,p.f*.65,rh,"#514658");box(c,u,t,p.f*.11,rh,"#a79387");
    }
    c.globalAlpha=1;
    opening=new Path2D(); opening.rect(l,t,rw,rh);
    c.save();c.clip(opening);
  }
  if(spans[0].inside||mouth){
    c.globalAlpha=mouth?ease((mouth.z-range+16)/16):1;
    box(c,x,y,w,h,"#201d30");c.globalAlpha=1;
  }
  if(gate)c.restore();
  road(c,s,m,spans,col,points,limits,gate,opening);
  let wall, car=0;
  for(let i=0;i<spans.length;i++){
    const span=spans[i],{near,far,inside}=span;
    const a=points[i+1],b=points[i];
    if(inside) {
      wall??=b;
      if(span.wall) {
        tunnelWalls(c,a,wall,span.m);
        wall=null;
      }
    } else {
      roadside(c,s,m,scene,span,a,b);
      for(const depth of [19,3])if(near.z<=depth&&far.z>depth)particles(c,s,m,depth);
    }
    if(near===gate){
      const mist=max(near.mist,ease((gate.z-range+16)/16));
      if(mist>.01){
        c.globalAlpha=mist;
        box(c,x,y,w,h,near.mist>.05?col.air:col.hills);
      }
      c.restore();
    }
    while(car<cars.length&&cars[car].z===near.z)vehicle(c,s,m,a,cars[car++],limits[i]);
  }
  target.drawImage(c.canvas,x,y);
}
