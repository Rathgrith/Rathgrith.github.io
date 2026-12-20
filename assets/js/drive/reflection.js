// Build one short stretch of the road behind the car. The three mirrors
// share its depths, but project from different eyes with different lenses.
import { bridgeRail, cableHeight } from "./bridge.js";
import { LENGTH, clamp, area, branchAt, centre, coastWidth, ease, groundBlend, hash, height, incline, mergeArrow, pullout, pulloutWidth, plantingAt, sectorAt, sectorStart,
  slope, tunnel, tunnelShade, warAt, wrap } from "./road.js";
import { box, line, shade, tint, color as blendRGB } from "./sky.js";
import { makeObjects, vehicleLights, vehicleSprite, vehicleWidth } from "./objects.js";
import { vehicleArt, refineTraffic } from "./coachwork.js";
import { isSedan, sedanLength, drawSedan } from "./sedan.js";
import { hasRail, toned } from "./layers.js";

const {round,floor,max,min,abs}=Math;
const sides=[-1,1], close=.35, range=96;
const visibility=z=>z<=range-16?1:ease((range-z)/16);
let standalone;

function palette(s) {
  const color=(...args)=>tint(shade(s,...args),0x242238,.1);
  const snow=shade(s,0xd8e1e8,0xc1a7af,0x4f5165,0x9596a7);
  const surface=(coverage,...args)=>tint(blendRGB(shade(s,...args),snow,s.frost*coverage),0x242238,.1);
  const road=shade(s,0x656b7c,0x65536b,0x2d3048,0x43485f);
  return {
    sky:color(0x70b5db,0xd97986,0x292945,0x82869e),
    haze:color(0xb4e4e8,0xffb984,0x6f4b71,0xabb4c5),
    hills:color(0x567088,0x89516a,0x24243f,0x50526b),
    sea:color(0x4695b1,0x9b6886,0x273050,0x606679),
    frost:tint(snow,0x242238,.1),
    urban:surface(.63,0x666377,0x624860,0x25263e,0x515168),
    sand:surface(1,0xcf9b72,0xbf795c,0x483347,0x745965),
    earth:surface(1,blendRGB(0x5f8261,0xaf7448,s.seasonal.autumn),0x63445a,0x1f2339,0x485160),
    surface:[tint(road,0x242238,.08),tint(road,0x242238,.12)],
    edge:color(0x4b4d67,0x473c53,0x28243a,0x343750),
    stripe:color(0xf3e4d3,0xe8cdb3,0x93849c,0xc4bfcf),
    air:tint(blendRGB(0xd0d7df,0xca965e,s.dust),0x464963,s.night)
  };
}

const soil=(col,kind)=>kind==="snow"?col.frost:kind==="city"?col.urban:kind==="desert"?col.sand:col.earth;

// The far clip plane passes a boundary well after the driver has crossed it.
// Keep this transition in road coordinates, including when backing up.
function skyline(s,col) {
  const d=s.distance-range,radius=52;
  const ix=sectorAt(d-radius),jx=sectorAt(d+radius);
  const before=area(s,ix).kind,after=ix===jx?before:area(s,jx).kind;
  const t=ix===jx?0:ease((d+radius-sectorStart(jx))/(radius*2));
  const ground=kind=>kind==="bridge"?col.sea:soil(col,kind);
  return {city:Number(before==="city")*(1-t)+Number(after==="city")*t,from:ground(before),to:ground(after),t};
}

export function rearScene(s,shapes) {
  // The game passes its current atlas. Standalone cabin tests have no
  // forward view to supply it, so initialise a local atlas only then.
  shapes??=standalone??=refineTraffic(makeObjects());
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
    const item={car,key,dark,z,width:vehicleWidth[type]};
    if(isSedan(car)&&shapes[key].width===186){
      // Project from the opposite end. Until the whole car is behind us
      // the mirrors can see the flank without seeing the near bumper.
      const dx=(car.dx||0),v=car.v||0;
      item.sedan={z:z-sedanLength,car:{...car,dir:-(car.dir??v),v:-v,
        x:car.x+sedanLength*clamp(dx/(v||1),-.135,.135)}};
      item.z=max(1.8,item.sedan.z);
    }
    cars.push(item);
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
    if(near.z===d-(m+1)){
      if(inside&&!tunnel(m+1))gate=near;
      if(!inside&&tunnel(m+1))mouth=near;
    }
    const vehicle=next>=0&&cars[next].z===near.z;
    while(next>=0&&cars[next].z===near.z) {
      const item=cars[next--];
      item.p=near;
      const haze=.045+.33*item.dark+near.z*.0027+near.mist*.82;
      const image=vehicleArt(shapes,item.key,item.car);
      item.sprite=item.sedan?image:toned(image,haze,item.dark);
      item.haze=haze;
    }
    // The nearest stretch sits below the glass. Keep its posts and portal
    // edges, but avoid generating dozens of invisible asphalt scanlines.
    const z=min(d-m,near.z<1.6?1.6:near.z+near.z*near.z*.006,next<0?range:cars[next].z);
    if(!inside)outside+=z-near.z;
    const far=point(z,outside),at=d-(near.z+z)/2;
    const kind=sectorAt(m)===s.index?s.area.kind:area(s,sectorAt(m)).kind;
    const coast=kind==="water"||kind==="tropical";
    const branch=branchAt(s,at);
    const post=far.z===d-m;
    const site=post&&!inside&&m%8===0?{season:plantingAt(s,m),branch:branchAt(s,m)}:null;
    const ground=soil(col,kind);
    const rail=side=>!(side<0&&s.checkpoint&&abs(m-s.checkpoint.d)<12)&&hasRail(kind,side)&&(branch===null||branch*side<0||branch*side>=8);
    const rails=inside?0:Number(rail(-1))+2*Number(rail(1));
    // Both cut ends need a post even when the tunnel, fork or change of
    // shoulder lies between two regular four-metre supports.
    const closer=spans[spans.length-1];
    const nearPost=closer?rails&~closer.rails:0;
    const farPost=post&&m%4===0?rails:0;
    if(closer)closer.farPost|=closer.rails&~rails;
    const wall=inside&&(vehicle||near===gate||near.z===close||
      (wrap(m,3)===2&&near.z===d-(m+1)));
    if(kind==="bridge"&&!inside){
      near.cable=cableHeight(wrap(d-near.z,LENGTH));
      far.cable=cableHeight(wrap(d-far.z,LENGTH));
    }
    spans.push({m,near,far,inside,kind,coast,ground,branch,rails,nearPost,farPost,wall,site,post,
      mark:floor(m/5)&1});
    if(post)m--;
    near=far;
  }
  return {spans:spans.reverse(),gate,mouth,cars,palette:col,skyline:skyline(s,col),shapes,heading,point};
}

function vehicle(c,s,m,p,item,limit,cam) {
  const {car,key,sprite,dark,width,z}=item;
  const base=round(p.y),hidden=limit<base;
  let w,h,left,top;
  if(hidden){c.save();c.beginPath();c.rect(m.x,m.y,m.w,limit-m.y);c.clip();}
  if(item.sedan){
    c.save();c.translate(m.x,m.y);
    const face=drawSedan(c,s,cam,item.sedan,sprite,item.haze,dark);
    c.restore();
    if(!face){if(hidden)c.restore();return;}
    w=face.w;h=face.h;left=face.x+m.x;top=face.y+m.y;
  }else{
    const u=p.x+p.f*car.x;
    w=max(2,round(m.focus*width/Math.hypot(z,(u-m.vp)/p.f)));
    h=max(2,round(w*sprite.height/sprite.width));
    left=round(u-w*.5);top=base-h;
    if(left+w<m.x||left>m.x+m.w||top>=limit){if(hidden)c.restore();return;}
    box(c,left+1,base-1,max(1,w-2),max(1,h*.08),"#100d22ad");
    c.drawImage(sprite,left,top,w,h);
  }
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

// Keep the same tower positions and sag as the full-size bridge. Draw
// each reflected segment at its own depth, before the parapet and cars.
function mirrorBridge(c,s,m,span,a,b){
  const hanger=span.post&&span.m%8===0;
  const tower=hanger&&wrap(span.m-80,160)===0;
  const y=a.y-span.near.cable*a.f,v=b.y-span.far.cable*b.f;
  const ink=s.night>.47?"#402741":"#823f42";
  const foot=span.post&&span.m%LENGTH===0?b:
    (span.m+1)%LENGTH===0&&span.near.z===s.distance-(span.m+1)?a:null;
  const margin=foot?foot.f*.54:tower?b.f*.625:1;
  if(tower){
    for(const level of [8,17.3,21.35]){
      const top=b.y-b.f*level;
      if(top<m.y-1)continue;
      box(c,b.x-bridgeRail*b.f,top,bridgeRail*2*b.f,max(1,b.f*.65),ink);
      box(c,b.x-bridgeRail*b.f,top,bridgeRail*2*b.f,1,"#ed9d70");
    }
  }
  for(const side of sides){
    const x=a.x+bridgeRail*side*a.f,u=b.x+bridgeRail*side*b.f;
    if(min(x,u)>m.x+m.w+margin||max(x,u)<m.x-margin)continue;
    if(max(y,v)>=m.y-1)line(c,x,y,u,v,ink);
    if(foot){
      const left=foot.x+(bridgeRail*side-.54)*foot.f,top=foot.y-1.53*foot.f;
      const width=max(1,1.08*foot.f);
      box(c,left,top,width,max(1,round(foot.y)-round(top)),"#645261");
      box(c,left,top,width,1,"#e2a670");
      continue;
    }
    if(!hanger)continue;
    const width=tower?max(2,b.f*1.25):1;
    const height=max(1,round(b.y)-round(v));
    box(c,u-width*.5,v,width,height,ink);
    if(tower)box(c,u-width*.5,v,1,height,"#d17060");
    if(s.night>.3&&s.war<.5)box(c,u,v,1,1,"#ffdea1");
  }
}

function roadside(c,s,m,scene,span,a,b) {
  const {kind,coast,m:metre,rails,site}=span;
  const weight=visibility(span.far.z);
  if(!weight)return;
  c.globalAlpha=weight;
  if(kind==="bridge")mirrorBridge(c,s,m,span,a,b);
  for(const side of sides) {
    const nearOffset=side<0?-span.near.bay:0, farOffset=side<0?-span.far.bay:0;
    const x=a.x+(4.26*side+nearOffset)*a.f,u=b.x+(4.26*side+farOffset)*b.f;
    if(site) {
      const i=metre/8, bridge=kind==="bridge",city=kind==="city";
      const lamp=bridge||city||coast&&side<0;
      const {branch,season}=site;
      const offset=side*(lamp?(bridge?4.46:city?5.7:4.96):7.2+hash(i)*1.65)+farOffset;
      if((!lamp||(bridge||city?wrap(i,3)===0:abs(i)>2&&wrap(i,4)===2))&&(branch===null||abs(branch-offset)>(lamp?3.8:7))){
        const war=warAt(s,metre)>hash(i+5);
        const key=lamp?"lamp":war?"ruin":season==="winter"?"snowpine":kind==="tropical"?"palm":
          kind==="desert"?"cactus":season==="spring"?"sakura":season==="autumn"?"maple":"tree";
        const x0=b.x+offset*b.f,image=scene.shapes[key];
        const scale=m.focus/Math.hypot(span.far.z,(x0-m.vp)/b.f);
        const h=max(2,round((lamp?6.7:4.6+hash(metre)*2.5)*scale));
        const w=max(1,round(h*image.width/image.height));
        if(x0+w/2>=m.x&&x0-w/2<=m.x+m.w) {
          const haze=.06+span.far.z*.004+s.night*.26+span.far.mist*.81;
          const sprite=toned(image,haze,s.night);
          const left=round(x0-w/2),top=round(b.y)-h;
          if(w>=5)box(c,x0-w*.16,top+h-1,w*.32,1,"#15183170");
          // Nearest-neighbour reduction can lose a narrow post or trunk
          // entirely. Preserve a pixel of support down to the same ground
          // sample used for the sprite, even on the smaller door glass.
          if(w<18&&key!=="ruin"){
            const base=left+floor(w/2),root=top+h-1;
            const stem=lamp?top+round(h*.16):top+round(h*(key==="palm"?.26:.57));
            const tip=key==="palm"?base-round(w*.1):base;
            const ink=lamp?scene.palette.edge:"#493849";
            line(c,base,root,tip,stem,ink);
            if(lamp)line(c,tip,stem,x0-side*w*.33,top+h*.11,ink);
          }
          if(lamp&&side>0){
            c.save();c.translate(left+w,top);c.scale(-1,1);c.drawImage(sprite,0,0,w,h);c.restore();
          }else c.drawImage(sprite,left,top,w,h);
          if(lamp&&!war&&s.night>.25){
            const lx=x0-side*w*.33,ly=top+h*.11;
            c.globalAlpha=weight*s.night*(1-.67*span.far.mist);
            box(c,lx-2,ly-1,5,3,"#ffbf6238");box(c,lx-1,ly,2,1,"#ffda8e");c.globalAlpha=weight;
          }
        }
      }
    }
    if(min(x,u)>m.x+m.w+8||max(x,u)<m.x-8)continue;
    const mask=side<0?1:2;
    if(rails&mask){
      const y=a.y-.69*a.f,v=b.y-.69*b.f;
      if(span.nearPost&mask)box(c,x,y,1,max(1,round(a.y)-round(y)),"#4b4359");
      if(span.farPost&mask)box(c,u,v,1,max(1,round(b.y)-round(v)),"#4b4359");
      c.globalAlpha=weight*(1-span.near.mist*.78);
      line(c,x,y,u,v,"#a18e96",max(1,round(a.f*.14)));
      if(a.f>5)line(c,x,y,u,v,s.night>.5?"#ac8883":"#e4c1a3");
      c.globalAlpha=weight;
    }
  }
  c.globalAlpha=1;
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
    const at=s.distance-(near.z+far.z)*.5;
    if(!inside){
      if(coast||kind==="bridge")box(c,m.x,top,m.w,height,col.sea);
      if(kind==="bridge")strip(-5.53,5.53,col.edge);
      else {
        const shore=coast?max(m.x,round(mid-coastWidth(s,at,bay,s.checkpoint)*f)):m.x;
        const width=max(0,m.x+m.w-shore),blend=groundBlend(s,at);
        box(c,shore,top,width,height,ground);
        if(blend){
          const from=kind===blend.from,other=soil(col,from?blend.to:blend.from);
          if(other!==ground){
            c.globalAlpha=from?blend.t:1-blend.t;
            box(c,shore,top,width,height,other);
            c.globalAlpha=1;
          }
        }
      }
    }
    if(branch!==null) {
      c.globalAlpha=1-ease((abs(branch)-27)/16);
      strip(branch-2.7,branch+2.7,col.edge);
      strip(branch-2.52,branch+2.52,col.surface[mark]);
      for(const side of sides)strip(branch+side*2.3-.055,branch+side*2.3+.055,col.stripe);
      c.globalAlpha=1;
    }
    const exposure=inside&&gate?visibility(near.z):1;
    c.globalAlpha=exposure;
    if(inside)strip(-4.8,4.8,"#282636");
    strip(-4.29-bay,4.29,inside?"#353146":col.edge);
    if(bay>0) {
      strip(-3.55-bay,-3.55,col.surface[1-mark]);
      if(bay>.16&&bay<2.45&&wrap(at,3)<.65)strip(-3.39-bay,-3.55,col.edge);
    }
    strip(-3.55,3.55,inside?"#282538":col.surface[mark]);
    if(inside){
      c.globalAlpha=.29*exposure*ease(1-abs(wrap(at+4.5,12)-6)/5.6);
      strip(-3.5,3.5,"#ff9348");
      c.globalAlpha=exposure;
    }else if(s.frost>.02){
      c.globalAlpha=.54*s.frost;
      for(const side of sides){
        strip(.19*side-.18,.19*side+.18,col.frost);
        strip(1.8*side-.45,1.8*side+.45,col.frost);
        strip(3.13*side-.25,3.13*side+.25,col.frost);
      }
      if(bay>0){
        strip(-3.55-bay,-3.55-min(bay*.73,2.83),col.frost);
        if(bay>1.35)strip(-3.55-min(bay,2.25),-4.9,col.frost);
      }
      c.globalAlpha=1;
    }
    // The through lane becomes dashed at a turnout. The outer stripe
    // follows its tapers, just like the edge of the asphalt and guardrail.
    if(bay>.1){
      if(s.wet>.1&&f>2&&bay>1.72){
        c.globalAlpha=s.wet*.14;
        strip(-3.55-min(bay,2.84),-5.27,col.haze);
        c.globalAlpha=1;
      }
      strip(-3.51-bay,-3.39-bay,col.stripe);
      const arrow=near.z<58&&mergeArrow(pullout(s,at));
      if(arrow)strip(arrow.left,arrow.right,col.stripe);
    }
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
      c.globalAlpha=near.mist*exposure;box(c,m.x,top,m.w,height,col.air);
    }
    c.globalAlpha=1;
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
  const {city,from,to,t}=scene.skyline;
  box(c,x,y,w,h,col.sky);
  for(let i=0;i<5;i++){
    c.globalAlpha=.16+i*.2;
    box(c,x,horizon-h*(.45-i*.09),w,h*.09+1,col.haze);
  }
  c.globalAlpha=1;
  // Two adjacent hillside columns share one building. Keeping a single
  // scrolling grid means changing the skyline never re-seeds the view.
  const step=3;
  const pan=floor(s.distance*.04+heading*focus);
  for(let i=-1;i<=w/step;i++) {
    const at=i-floor(pan/step);
    const u=x+i*step+wrap(pan,step);
    const hill=.072+.036*Math.sin(at*.54)+.04*hash(at);
    const rise=hill+city*(.055+hash(floor(at/2))*.145-hill);
    const top=horizon-round(h*rise);
    box(c,u,top,step,horizon-top+1,col.hills);
    if(city&&s.night&&at%2===0){
      c.globalAlpha=city*s.night;
      box(c,u+1,top+1,1,1,"#ffc295");c.globalAlpha=1;
    }
  }
  box(c,x,horizon,w,h,from);
  if(t&&from!==to){c.globalAlpha=t;box(c,x,horizon,w,h,to);}
  c.globalAlpha=spans[0].far.mist;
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
  // At full steering lock on the shoulder an exterior eye must stay
  // inside the guardrail and bore, or it sees the wall from behind.
  const eye=clamp(s.x+dir*.96,-4-pulloutWidth(s,s.distance),4)-s.x;
  const project=p=>({x:vp+focus*(p.x-eye/p.z),y:horizon+focus*p.y,f:focus/p.z});
  const cam={left:0,right:w,project(z){
    const p=project(scene.point(z,0));
    p.x-=x;p.y-=y;
    return p;
  }};
  points[0]=project(spans[0].far);
  for(let i=0;i<spans.length;i++)points[i+1]=project(spans[i].near);
  backdrop(c,s,m,scene);

  // The far ends of the bore fade into darkness over the final dozen
  // metres. Clipping the interior to its opening keeps it behind the hill.
  let opening;
  if(gate){
    const p=project(gate),l=round(p.x-4.72*p.f),t=round(p.y-5.6*p.f);
    const rw=round(p.x+4.72*p.f)-l,rh=round(p.y)-t;
    c.globalAlpha=visibility(gate.z);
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
    c.globalAlpha=mouth?1-visibility(mouth.z):gate?visibility(gate.z):1;
    box(c,x,y,w,h,"#201d30");c.globalAlpha=1;
  }
  if(gate)c.restore();
  road(c,s,m,spans,col,points,limits,gate,opening);
  let wall, car=0;
  for(let i=0;i<spans.length;i++){
    const span=spans[i],{near,far,inside}=span;
    const a=points[i+1],b=points[i];
    if(inside)wall??=b;
    // A nearer crest can hide the roots, parapet or bottom of the portal.
    // Use the same scanline limit as traffic, also for the grouped wall ribs.
    if(span.wall||!inside&&(span.rails||span.kind==="bridge"||span.site)){
      const hidden=limits[i]<y+h&&round(max(a.y,(wall||b).y))>limits[i];
      if(hidden){c.save();c.beginPath();c.rect(x,y,w,limits[i]-y);c.clip();}
      if(inside){
        c.globalAlpha=gate?visibility(near.z):1;
        tunnelWalls(c,a,wall,span.m);
        c.globalAlpha=1;
        wall=null;
      }else roadside(c,s,m,scene,span,a,b);
      if(hidden)c.restore();
    }
    if(!inside)for(const depth of [19,3])if(near.z<=depth&&far.z>depth)particles(c,s,m,depth);
    if(near===gate){
      const mist=near.mist*visibility(near.z);
      if(mist>.01){
        c.globalAlpha=mist;
        box(c,x,y,w,h,col.air);
      }
      c.restore();
    }
    while(car<cars.length&&cars[car].z===near.z)vehicle(c,s,m,a,cars[car++],limits[i],cam);
  }
  target.drawImage(c.canvas,x,y);
}
