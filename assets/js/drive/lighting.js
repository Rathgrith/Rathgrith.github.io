import {hash, wrap, clamp, ease, mix, groundBlend} from "./road.js";
import {leftEdge,rightEdge,frame,windscreen} from "./frame.js";
import {lens,carCenter} from "./cabin.js";

const {abs, floor, min, max, round}=Math;
const woods=new Set(["forest","mountain","snow"]);
const lampPeriod={city:24,bridge:24,fields:32,water:32,tropical:32,desert:32};

// In metres, shared by the road, passenger fascia and steering wheel.
// A small lead places the light across the bonnet before it hits the seats.
const density=kind=>woods.has(kind)?1:kind==="desert"||kind==="bridge"?0:kind==="city"?.25:.37;
const between=(kind,blend,value)=>blend?mix(value(blend.from),value(blend.to),blend.t):value(kind);
export function roadLight(s,at=s.distance,kind=s.area.kind,blend=groundBlend(s,at)) {
  const street=between(kind,blend,k=>{
    const period=lampPeriod[k];
    const start=period===32?16:0;
    return period?ease(1-abs(wrap(at-start+period/2,period)-period/2)/9.5):0;
  });
  const i=floor(at/8),dx=at/8-i;
  const crown=mix(hash(973*i+91),hash(973*(i+1)+91),ease(dx));
  const canopy=between(kind,blend,density)*(.43+.57*crown)*(.75+.25*Math.cos(dx*Math.PI*2));
  return {canopy,street};
}


// A single light map keeps the beam edges feathered in eye space. The left
// lamp reaches further along the shoulder on a left-driving road.
function beams(){
  const tex=document.createElement("canvas");
  tex.width=320;tex.height=96;
  const pen=tex.getContext("2d"),raster=pen.createImageData(320,96);
  for(let j=0;j<96;j++)for(let i=0;i<320;i++){
    const x=(i-160)/80, z=j/96;
    const cone=(k,reach)=>ease((reach-z)/.58)*(.22+.78*ease(1-abs(x-k*(.06+.68/(.9+z*6)))/.86))*
      ease((1.6-abs(x-k*.34))/.86);
    const a=4*(320*j+i),l=cone(-1,1)+cone(1,.82);
    raster.data[a]=255;raster.data[a+1]=222+16*z;raster.data[a+2]=153+49*z;
    raster.data[a+3]=min(255,149*l);
  }
  pen.putImageData(raster,0,0);
  return tex;
}
const headlamps=beams();
const treeCover=document.createElement("canvas");
treeCover.width=384;treeCover.height=512;
{
  // Cache dappled gaps in the canopy. The same crowns continue from the
  // shoulder onto the lane. No screen-space noise while the car is parked.
  const mask=treeCover.getContext("2d");
  const pixels=mask.createImageData(384,512);
  const wave=new Float32Array(512);
  for(let i=0;i<512;i++)wave[i]=Math.sin(i*Math.PI/256);
  for(let y=0;y<512;y++)for(let x=0;x<384;x++){
    const u=round(y+.62*x+wave[(x*5+y*3)&511]*8);
    let v=wave[(u*4)&511]*.68+wave[(y*8-2*x)&511]*.46+wave[(u*17-x*6)&511]*.31;
    v+=wave[(u*35+x*9)&511]*.25+hash(x*229+floor(y/2)*453)*.51;
    const a=(384*y+x)*4;
    pixels.data[a]=25;pixels.data[a+1]=20;pixels.data[a+2]=58;
    pixels.data[a+3]=48+round(195*ease((v+.64)/1.24));
  }
  mask.putImageData(pixels,0,0);
}

// Walk the exact visible spans recorded during terrain rendering. Near a
// crest or a tunnel portal the row below the horizon may belong to a
// completely different surface. Never infer its depth from its screen Y.
export function groundLight(c,s,spans,sun){
  const daylight=(1-s.night)*(1-.86*max(s.snow,s.rain,s.fog,s.dust));
  const dir=s.hour<12?1:-1;
  const center=lens.x-windscreen;
  // Auto lights warm up at the mouth of the tunnel. Keep the switch
  // and dashboard indicator discrete while the patch of light grows.
  const beam=s.lightMode===0?max(s.shadeTunnel,ease((s.night-.10)/.12),ease((s.rain-.5)/.2)):Number(s.lights);
  const cover=k=>Number(woods.has(k)||k==="city"||k==="tropical");
  for(const {x,f,y,n,z,at,kind,inside,a,b,bank,blend} of spans){
    if(z>78)continue;
    if(!inside&&daylight>.02){
      const weight=between(kind,blend,cover);
      if(weight>0){
        const {canopy}=roadLight(s,at,kind,blend);
        const l=max(leftEdge,bank,round(x-12*f)),r=min(rightEdge,round(x+12*f));
        if(r>l){
          const u=192+16*(l-x)/f;
          c.globalAlpha=clamp(weight*daylight*ease((71-z)/48)*(.17+canopy*.43)*(1-s.frost*.4));
          const row=wrap(floor(at*16),512);
          c.drawImage(treeCover,u,dir>0?row:511-row,16*(r-l)/f,1,l,y,r-l,n);
        }
      }
      if(s.dusk>.2&&sun&&sun.power>0){
        // Glints break into short horizontal lines in the rough aggregate.
        const glint=s.dusk*sun.power*ease((64-z)/36)*(.5+hash(floor(at*20))*.75);
        const u=round(sun.sunX+(hash(floor(at*15))-.5)*f*.41);
        const w=round(f*(.41+hash(floor(at*32))*1.61));
        const l=max(a,u-w),r=min(b,u+w);
        c.globalAlpha=glint*.26;
        if(r>l){c.fillStyle="#ffd293";c.fillRect(l,y,r-l,n);}
      }
    }
    if(beam>0){
      const rx=round((1.31+z*.069)*2*f);
      const u=round(center+(carCenter-s.yaw*z*.25)*f);
      const l=max(a,u-rx),r=min(b,u+rx);
      if(l<r){
        c.globalAlpha=beam*(inside?.62:.28+.37*s.night)*(1-s.frost*.4);
        c.drawImage(headlamps,160*(l-u+rx)/rx,min(95,round(z*1.3)),160*(r-l)/rx,1,l,y,r-l,n);
      }
    }
  }
  c.globalAlpha=1;
}

// The wet road receives only light from objects above it. Draw them to a
// transparent layer once, sample their inverted image through broken water,
// then composite the original layer on top to keep tyres and kerbs crisp.
let image;
export function reflectedLayer(){
  if(!image){
    const sheet=document.createElement("canvas");
    sheet.width=frame.width;sheet.height=272;
    image=sheet.getContext("2d");image.imageSmoothingEnabled=false;
    image.translate(-leftEdge,0);
  }
  image.clearRect(leftEdge,0,frame.width,272);
  return image;
}

export function finishReflections(c,s,cam,spans,ink,wet){
  c.save();
  c.globalCompositeOperation="lighter";
  for(const {x,f,y,n,z,at,inside,a,b,kind,blend} of spans){
    if(inside||z>70||y<1||y>260)continue;
    const key=floor(at*16);
    const water=hash(37*key);
    const rim=between(kind,blend,k=>k==="city"?4.98:.24);
    const l=max(leftEdge,round(a-rim*f)),r=min(rightEdge,round(b+rim*f));
    if(r<=l)continue;
    // Reflect about the local tangent of the road. Near-object reflections
    // have less vertical reach than the much taller buildings and lampposts.
    const horizon=cam.project(min(94,3.8*z)).y;
    const offset=round((hash(179*key)-.5)*min(13,.17*f));
    const v=round(horizon-(y-horizon)*.94+5*(water-.5));
    if(v<0||v>260)continue;
    const sheen=wet*ease((70-z)/48)*(.31+.64*s.night+.1*s.dusk);
    c.globalAlpha=clamp(sheen*(.22+.55*water));
    c.drawImage(ink.canvas,l-leftEdge,v,r-l,2,l+offset,y,r-l,n);
    if(water>.52){
      const u=x+f*(hash(floor(at*3)+18)-.5)*5.9;
      const w=f*(.43+water*.94);
      const x0=round(max(l,u-w)),x1=round(min(r,u+w));
      if(x1>x0){
        c.globalAlpha=clamp(sheen*.53);
        c.drawImage(ink.canvas,x0-leftEdge,v+2,x1-x0,2,x0-offset,y,x1-x0,n);
      }
    }
  }
  c.restore();
  c.drawImage(ink.canvas,leftEdge,0);
}

// An amber cone forms around each luminaire as droplets scatter the light.
// The raster is shared by every light and is composited at the lamp's own
// depth, behind people, passing vehicles, signs and the dashboard.
let shaft;
export function lampBeam(c,s,x,top,bottom,f,strength){
  if(strength<.01||top>260||top>=bottom||f<3)return;
  if(!shaft){
    shaft=document.createElement("canvas");
    shaft.width=96;shaft.height=132;
    const pen=shaft.getContext("2d"),g=pen.createImageData(96,132);
    for(let j=0;j<132;j++)for(let i=0;i<96;i++){
      const t=j/132,w=5+t*45,r=abs(i-48)/w;
      const a=4*(96*j+i);
      g.data[a]=255;g.data[a+1]=192;g.data[a+2]=103+62*t;
      g.data[a+3]=(174-116*t)*ease((1-r)*1.52)*(.86+.14*hash(i+j*96));
    }
    pen.putImageData(g,0,0);
  }
  const beam=clamp(.14+s.fog*.61+s.rain*.36+s.snow*.31+s.dust*.37);
  c.globalCompositeOperation="lighter";
  c.globalAlpha=clamp(beam*strength);
  c.drawImage(shaft,round(x-2.33*f),round(top),max(1,round(4.66*f)),round(bottom-top));
  c.globalCompositeOperation="source-over";
}

// Light filtering through the tree cover. Stable in world space when the
// car stops. A moving car passes successive patches of shade, not a flashing
// full-screen tint. Tunnels and heavy weather close the shaft completely.
let rays;
export function sunshafts(c,s,cam,sun) {
  const cover=between(s.area.kind,groundBlend(s,s.distance),k=>Number(woods.has(k)));
  if(!cover||sun.power<.05||s.shadeTunnel>.98)return;
  if(!rays){
    rays=document.createElement("canvas");rays.width=560;rays.height=128;
    const pen=rays.getContext("2d"),g=pen.createImageData(560,128);
    for(let j=0;j<128;j++)for(let i=0;i<560;i++){
      const r=i-175-j*.59;
      const k=4*(560*j+i);
      const power=(ease(1-abs(r)/119)*.22+ease(1-abs(r-39)/31)*.31+
        ease(1-abs(r+29)/9)*.36+ease(1-abs(r+7)/17)*.48+ease(1-abs(r-82)/14)*.21);
      g.data[k]=255;g.data[k+1]=215;g.data[k+2]=142;
      g.data[k+3]=round(168*power*ease(1-j/128));
    }
    pen.putImageData(g,0,0);
  }
  const level=(1-s.shadeTunnel)*sun.power*(.48+s.dusk*.51)*cover;
  const shadow=s.reducedMotion?.55:roadLight(s).canopy;
  c.save();
  c.globalCompositeOperation="lighter";
  c.globalAlpha=level*(.66-shadow*.39);
  if(s.hour<12){c.translate(2*sun.sunX,0);c.scale(-1,1);}
  c.drawImage(rays,round(sun.sunX)-350,0,1120,256);
  c.restore();
}
