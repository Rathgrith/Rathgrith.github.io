import {clamp,ease,hash,wrap} from "./road.js";
import {box,line} from "./sky.js";
import {leftEdge,rightEdge} from "./frame.js";
import {light} from "./light.js";
const {round,floor,abs,min,max}=Math;

// The pavement is sampled in metres. Its cracks, patches and tyre marks
// stay put when the player stops, turns the steering wheel or reverses.
function roadTexture(bore=false){
  const tile=document.createElement("canvas");
  tile.width=320;tile.height=768;
  const c=tile.getContext("2d");
  for(const x of [43,114,203,274]){
    for(let i=0;i<6;i++)box(c,x-i*2-2,0,i*4+4,tile.height,"#17152a07");
  }
  for(let i=0;i<4400;i++){
    const x=hash(i*7)*320,y=hash(51*i)*768;
    box(c,x,y,hash(i+8)*1.8+.65,1+hash(i+7)*2,i%3?"#15152f39":"#ffe3c13a");
  }
  for(let i=0;i<32;i++){
    const x=hash(78*i+95)*302,y=hash(71*i+6)*710;
    if(i%5===0){
      const w=8+hash(i)*27,h=16+hash(i+5)*40;
      box(c,x,y,w,h,"#17152d47");box(c,x+1,y+1,w-2,h-2,"#aaa8b124");
    } else {
      let u=x,v=y;
      for(let j=0;j<6;j++){
        const next=u+round((hash(i*31+j)-.55)*11);
        line(c,u,v,next,v+4,"#21183278");
        u=next;v+=4;
      }
    }
  }
  if(bore) {
    // Drainage joints and sealant catch the sodium light. Keep the repair
    // strips broken and slightly offset from the tyre rubber.
    for(let i=0;i<2600;i++){
      const x=hash(78*i)*320,y=hash(i*17)*768;
      const light=abs(abs(x-160)-94)<28;
      box(c,x,y,1+hash(i*31)*2,1+hash(i*37)*3,light?"#ffd6ae38":"#a7a1b727");
    }
    for(let y=0;y<768;y+=384){
      box(c,0,y,320,3,"#101127c7");
      box(c,0,y+3,320,1,"#efb3855b");
      for(let x=0;x<320;x+=8)box(c,x,y+1,2,1,"#b9948b99");
    }
    for(const x of [42,112,201,273]){
      box(c,x-6,0,12,768,"#0d0e2942");
      box(c,x+7,0,2,768,"#fff3d32e");
    }
  }
  return tile;
}
const asphalt=roadTexture(),bore=roadTexture(true);
const pavement=[];
function curb(city){
  const tile=document.createElement("canvas");tile.width=128;tile.height=256;
  const c=tile.getContext("2d");
  box(c,0,0,128,256,"#18142532");
  if(city){
    for(let i=0;i<=8;i++)for(let j=0;j<=5;j++){
      const x=15+24*j,y=32*i-(j%2)*16;
      box(c,x,y,23,31,hash(i+j*18)>.5?"#f4c3ab3b":"#e6e1fe25");
      box(c,x,y,22,1,"#ffddb933");
    }
    box(c,15,0,4,256,"#e98633");
    for(let j=0;j<256;j+=4)box(c,16,j,2,2,"#ffdf8f");
  }
  for(let j=0;j<256;j+=16) {
    box(c,0,j,12,15,"#847882");
    box(c,1,j,6,15,"#514960");
    box(c,7,j,2,15,"#ead1ad");
    box(c,9,j,3,15,"#c6ad9f");
  }
  // Recessed cast-iron grates with a bright lip on the outside.
  box(c,1,110,8,23,"#201f35");box(c,2,110,1,23,"#ffd8a3");
  for(let j=111;j<133;j+=3)box(c,3,j,5,1,"#79768a");
  for(let i=1;i<240;i++)box(c,hash(i+14)*125,hash(i+17)*255,2,1,"#16132745");
  return tile;
}
for(const city of [false,true]){
  const right=curb(city),left=document.createElement("canvas");
  left.width=128;left.height=256;
  const pen=left.getContext("2d");
  pen.translate(128,0);pen.scale(-1,1);pen.drawImage(right,0,0);
  pavement.push([left,right]);
}

export function surface(c,s,at,z,x,y,n,f,edge,right,kind,inside,branch,coast,blend){
  if(z>72)return;
  const k=floor(at*16), fade=ease((72-z)/47);
  const a=round(x-3.55*f),b=round(right);
  c.globalAlpha=fade;
  c.drawImage(inside?bore:asphalt,0,wrap(k,768),320,1,a,y,b-a,n);
  const left=round(edge),extra=a-left;
  if(extra>0){
    const span=max(1,round(extra*320/(7.1*f)));
    c.drawImage(asphalt,160-span,wrap(k,768),span,1,left,y,extra,n);
  }
  if(inside){
    const w=round(.38*f);
    c.drawImage(pavement[0][0],116,wrap(k,256),12,1,a-round(.68*f)-w,y,w,n);
    c.drawImage(pavement[0][1],0,wrap(k,256),12,1,b+round(.68*f),y,w,n);
  }else if(branch===null){
    // Taper the pavement into a rural kerb. Reveal the extra paving
    // stones at their original scale so the drain stays beside the lane.
    const city=blend?.from==="city"?1-blend.t:blend?.to==="city"?blend.t:Number(kind==="city");
    const span=12+round(116*city);
    const path=pavement[Number(span>12)];
    const w=round(f*span/32);
    c.globalAlpha=fade*(.78-.35*s.night);
    if(city||coast||kind==="mountain"||kind==="snow")
      c.drawImage(path[0],128-span,wrap(k,256),span,1,round(edge)-w,y,w,n);
    if(city||kind==="mountain"||kind==="bridge")
      c.drawImage(path[1],0,wrap(k,256),span,1,b,y,w,n);
  }
  c.globalAlpha=1;
}

// Contacts are broad and feathered on grass, tight under tyres. A flat
// rectangle reads as a board levitating beneath a person or a tree.
const shade=document.createElement("canvas");
shade.width=96;shade.height=32;
{
  const ctx=shade.getContext("2d");
  const raster=ctx.createImageData(96,32);
  for(let y=0;y<32;y++)for(let x=0;x<96;x++){
    const a=(y*96+x)*4,r=Math.hypot((x-47.5)/48,(y-15.5)/16);
    raster.data[a]=15;raster.data[a+1]=13;raster.data[a+2]=38;
    raster.data[a+3]=ease((1-r)*1.55)*230;
  }
  ctx.putImageData(raster,0,0);
}
export function contact(c,x,y,rx,ry,strength){
  c.globalAlpha=clamp(strength);
  c.drawImage(shade,round(x-rx),round(y-ry),max(2,round(2*rx)),max(2,round(2*ry)));
}

const crowns=new Set(["sakura","tree","pine","snowpine","maple","palm"]);
const silhouettes=new WeakMap();
function silhouette(sprite){
  if(silhouettes.has(sprite))return silhouettes.get(sprite);
  const tile=document.createElement("canvas");
  tile.width=min(160,sprite.width);tile.height=min(192,sprite.height);
  const pen=tile.getContext("2d");
  pen.drawImage(sprite,0,0,tile.width,tile.height);
  pen.globalCompositeOperation="source-in";
  box(pen,0,0,tile.width,tile.height,"#1a173a");
  silhouettes.set(sprite,tile);
  return tile;
}

export function roadLighting(c,s,cam,items,clip,shapes,source) {
  const night=clamp(s.night+.46*s.dusk+.21*s.rain)*(1-s.war);
  const sun=source.power*(1-s.shadeTunnel);
  const side=s.hour<12?-1:1;
  for(const obj of items){
    const {z,key,offset}=obj;
    if(!offset||z<3.7||z>100||clip[floor(z)]<cam.h-48)continue;
    const lamp=key==="lamp",shop=key==="shop"||key==="arcade";
    const tree=crowns.has(key),walker=key.startsWith("life");
    if(!lamp&&!shop&&!tree&&!walker&&key!=="house"&&!obj.car)continue;
    const {x,y,f}=cam.project(z);
    if(y>257||y>clip[floor(z)]+2)continue;
    const u=x+offset*f;
    if(u<leftEdge-9*f||u>rightEdge+9*f)continue;
    const sign=Math.sign(offset);
    const exposure=ease((100-z)/54)*ease((257-y)/21)*ease((clip[floor(z)]+2-y)/2)*(obj.opacity??1);
    if(sun>.05&&(tree||walker)&&abs(offset)<15&&shapes[key]&&z>6){
      const length=(tree?5.3:1.3)*obj.scale*f;
      const width=length*(tree?1.21:.46);
      c.save();
      c.translate(round(u),round(y));
      // Slant towards the viewer at low sun. The footprint is foreshortened
      // by the same depth term as a stripe on the road.
      c.transform(1,0,-side*(1.05+s.dusk*1.68),-1,0,0);
      c.globalAlpha=sun*exposure*ease((z-6)/5)*(tree?.31:.54);
      c.drawImage(silhouette(shapes[key]),-width*.5,-length*.29,width,length*.29);
      c.restore();
    }
    if(tree||shop||key==="house"){
      contact(c,u,y,(tree?3:4.3)*f,(tree?.31:.41)*f,exposure*.43);
      c.globalAlpha=1;
    }
    if(obj.car){
      const front=(obj.car.dir??obj.car.v)<0;
      const brake=obj.car.brake&&!front;
      const beam=max(s.night,s.rain,s.fog,s.snow*.75);
      const power=(brake?1:beam)*exposure;
      if(power>.04){
        const color=front?"#ffd899":"#ff3425";
        for(const side of [-1,1]){
          const lx=u+side*f*(key==="bike"?.12:.59);
          light(c,lx,y+f*.14,.85*f,.32*f,color,power*.46);
          if(s.wet>.01){
            light(c,lx,y+.54*f,.43*f,1.13*f,color,power*.66*s.wet);
            light(c,lx,y+.57*f,.1*f,.96*f,front?"#fffed4":"#ff6952",power*.77*s.wet);
          }
        }
      }
      continue;
    }
    if((!lamp&&!shop)||night<.05)continue;
    const pool=u-sign*(lamp?1.7:1.2)*f;
    const tint=shop?(hash(obj.d)>.5?"#ff4992":"#50e3ff"):"#ffb24f";
    light(c,pool,y,4.2*f,.57*f,tint,night*exposure*(shop?.4:.57));
    if(s.wet>.05){
      const len=min(76,f*2.7);
      light(c,pool,y+len*.31,f,len,tint,night*exposure*s.wet*.52);
      for(let k=0;k<len;k+=2) {
        const n=hash(floor(obj.d)+k*47),v=1-k/len;
        const w=max(1,round((.04+n*.62)*f*v));
        c.globalAlpha=clamp(v*exposure*night*s.wet*n*.87);
        box(c,pool-w+f*(n-.5)*.38,y+k,w*2,1,tint);
      }
      c.globalAlpha=1;
    }
  }
  c.globalAlpha=1;
}
