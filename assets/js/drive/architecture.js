// Street frontages run along the tangent of their lot. The end wall and
// the ridge stay fixed in world space as the driver passes the corner.
import {centre, height, slope, hash, mix, clamp, area, sectorAt, wrap} from "./road.js";
import {leftEdge,rightEdge} from "./frame.js";
import {box} from "./sky.js";
import {toned} from "./layers.js";
import {shrineWalls} from "./shrine.js";
import {warWalls} from "./ruins.js";
import {streetWalls} from "./facade.js";
import {bladeSign,planter} from "./shopfront.js";
import {light} from "./light.js";
import {shops} from "./retail.js";
import {arcadeLot,arcadeWalls,sideLights,entranceLights,unit} from "./arcade.js";
import {onWindshield} from "./wipers.js";
import {sightAt} from "./landmarks.js";
import {grounds,landBuilding} from "./landmark-buildings.js";

const {min,max,round,abs,sign}=Math;
// The four dimensions are frontage, depth, eaves and roof rise, in metres.
const lots={
  house:[8,5.9,4,1.23], shop:[9.6,6,4,0],
  tower:[7.8,8,18,0], shrine:[10,7,4.8,1.94],
  bunker:[7.8,5,4,0], ruin:[7.7,5.8,10.2,0], arcade:arcadeLot
};
export const landmarkDepth=key=>key==="arcade"?arcadeLot[0]:grounds[key]??0;
const variants=new Map();
// A tower is entirely opaque. Tint its two projected planes in place to
// avoid caching a 720-row canvas per weather/distance/illumination level.
const air=["#c6c1bd","#c19f9b","#83788b","#584f70","#3b405f"];

function paint(key,style,night){
  const id=key+style+night;
  if(variants.has(id))return variants.get(id);
  const walls=key==="shrine"?shrineWalls(style,night):
    key==="ruin"||key==="bunker"?warWalls(key,style,night):streetWalls(key,style,night);
  variants.set(id,walls);
  return walls;
}

function reduce(source,squash=false){
  const dest=document.createElement("canvas");
  dest.width=Math.ceil(source.width*.5);
  dest.height=squash?source.height:Math.ceil(source.height*.5);
  dest.getContext("2d").drawImage(source,0,0,dest.width,dest.height);
  return dest;
}

// Prefilter the small versions rather than dropping thin rails and mullions
// whenever a distant wall is sampled between two rows of texels.
function level(texture,height){
  if(texture.face.height<=height*2.15||texture.face.height<=36)return texture;
  if(!texture.small){
    texture.small={face:reduce(texture.face),end:reduce(texture.end)};
  }
  return level(texture.small,height);
}

// A long wall at a glancing angle can lose an entire mullion between
// pixel columns. Narrow only the horizontal axis and retain the eave detail.
const compressed=new WeakMap();
function wallLevel(texture,width){
  while(texture.width>max(32,width*2.6)){
    if(!compressed.has(texture))compressed.set(texture,reduce(texture,true));
    texture=compressed.get(texture);
  }
  return texture;
}

// A perspective texture coordinate is (u/z)/(1/z). The screen-space
// height and base interpolate linearly along a straight projected edge.
function frontage(c,tex,a,b,top,base,skip,side,clip,farBase=base){
  if(round(a.x)===round(b.x))return;
  const lo=max(leftEdge,min(round(a.x),round(b.x)));
  const hi=min(rightEdge,max(round(a.x),round(b.x)));
  for(let x=lo;x<hi;x++){
    const t=clamp((x+.5-a.x)/(b.x-a.x));
    const f=mix(a.f,b.f,t),v=skip+(1-skip)*t*b.f/f;
    const src=min(tex.width-1,Math.floor((side<0?v:1-v)*tex.width));
    const y=mix(a.y,b.y,t);
    const y0=round(y-top*f),y1=round(y-mix(base*a.f,farBase*b.f,t));
    if(y1<=0||y0>clip||y1<=y0)continue;
    c.drawImage(tex,src,0,1,tex.height,x,y0,1,y1-y0);
  }
}

// Addresses are the same 8 m lots used by roadside(). Keep the theme and
// order tied to the building's location, including across the next sector.
const shoppingStreets={
  town:[5,1,2,0,2,0,1],
  city:[1,0,2,5,3,1,0],
  shore:[2,4,1,5,4,0,2,1,4]
};
function styleAt(s,key,d,side){
  const row=Math.floor(d/8),block=Math.floor(row/3);
  const zone=sectorAt(d)===s.index?s.area:area(s,sectorAt(d)),town=zone.name==="town";
  const coast=zone.kind==="water"||zone.kind==="tropical";
  const variant=Math.floor(hash(d*13+side)*4);
  if(key==="shop"){
    const set=town?shoppingStreets.town:coast?shoppingStreets.shore:shoppingStreets.city;
    const id=set[wrap(coast?Math.floor(block/3):block+(side===1?3:0),set.length)];
    // Avoid placing a competing ARCADE sign opposite the journal target.
    if(id===3&&zone.name==="city"&&abs(d-sightAt(s,sectorAt(d)).d)<100)return 2;
    return id;
  }
  if(key==="house"){
    if(coast)return 4+wrap(block+Math.floor(block/3),2);
    if(town)return 2+wrap(block+Number(side===-1),2);
  }
  if(key==="tower"&&town)return variant===0?2:4+variant%2;
  return variant;
}

function band(c,near,far,side,off,h,outer,top,col){
  const ax=round(near.x-side*off*near.f),bx=round(far.x-side*off*far.f);
  const ay=round(near.y-h*near.f),by=round(far.y-h*far.f);
  const dx=round(near.x-side*outer*near.f),tx=round(far.x-side*outer*far.f);
  const dy=round(near.y-top*near.f),ty=round(far.y-top*far.f);
  if(min(ax,bx,dx,tx)>rightEdge||max(ax,bx,dx,tx)<leftEdge||max(ay,by,dy,ty)<0)return;
  c.beginPath();
  c.moveTo(ax,ay);c.lineTo(dx,dy);c.lineTo(tx,ty);c.lineTo(bx,by);
  c.closePath();c.fillStyle=col;c.fill();
}

// Overhanging eaves and awnings have real depth. From the driver's low
// eye level the underside is visible, with a separate sunlit front edge.
function canopy(c,a,b,side,h,depth,edge,trim,lip,lighted=false){
  band(c,a,b,side,-.04,h,depth,h-.04,edge);
  band(c,a,b,side,depth,h-.06,depth,h+.16,trim);
  if(a.f>9)band(c,a,b,side,depth,h+.10,depth,h+.16,lip);
  // Fascia brackets sit at equal intervals in world space, not screen space.
  if(a.f>15&&abs(a.x-b.x)>58){
    for(let k=1;k<13;k++){
      const t=k*a.f/((13-k)*b.f+k*a.f),f=mix(a.f,b.f,t);
      const x=mix(a.x,b.x,t)-side*depth*f,y=mix(a.y,b.y,t)-h*f;
      if(y<0||x<leftEdge||x>rightEdge)continue;
      box(c,x,y-.08*f,max(1,.035*f),max(1,.14*f),edge);
      if(lighted)box(c,x,y+.04*f,max(1,.09*f),max(1,.04*f),lip);
    }
  }
  const w=round(depth*a.f),y=round(a.y-h*a.f);
  if(y>0){
    const x=round(a.x)-max(0,side*w);
    box(c,x,y-.15*a.f,w,.21*a.f,trim);
    box(c,x,y-.15*a.f,w,max(1,.05*a.f),lip);
    box(c,x,y+.02*a.f,w,max(1,.05*a.f),edge);
  }
}

function roofKit(c,a,b,side,depth,h,style,dark){
  // Small setback plant room and antenna on alternating roofs.
  if(b.y<(h+.5)*b.f||b.f<4)return;
  const edge=dark?"#26213d":"#42364d",trim=dark?"#42415a":"#8d8592";
  const cap=dark?"#7e6983":"#dcd0be";
  const t=a.f/(a.f+b.f),f=mix(a.f,b.f,t),x=mix(a.x,b.x,t)+side*depth*.24*f,y=mix(a.y,b.y,t)-f*h;
  const w=style===2?1.4:2.7;
  box(c,x-w*f*.5,y-1.58*f,w*f,1.59*f,trim);
  box(c,x-w*f*.5,y-1.58*f,w*f*.25,1.59*f,edge);
  box(c,x-w*f*.5,y-1.61*f,w*f,max(1,.12*f),cap);
  if(style===2){
    box(c,x,y-3*f,1,1.53*f,edge);
    for(let j=0;j<2;j++)box(c,x-.47*f,y-f*(3-.48*j),.94*f,1,edge);
  }else if(f>8){
    for(let j=0;j<4;j++)box(c,x,y-f*(1.28-.19*j),.92*f,1,edge);
  }
}

// This landmark has a projecting fascia and a full-height animated end
// wall. Both use the same lot, camera and depth clipping as nearby shops.
function arcade(c,s,item,image,a,b,skip,fog,night,limit){
  const [length,depth,eave]=arcadeLot;
  const alpha=c.globalAlpha;
  c.save();
  c.beginPath();c.rect(leftEdge,0,rightEdge-leftEdge,limit);c.clip();
  if(a.x<b.x){
    const {face,end:sign}=level(arcadeWalls(),eave*a.f);
    const wall=wallLevel(face,(b.x-a.x)/(1-skip));
    // The long foundation follows the grade. Keep the roof and lightbox
    // level as the entrance disappears behind the near clip plane.
    const d=item.subject.d;
    const grade=height(d+length)-height(d);
    band(c,a,b,-1,0,0,1.4,0,"#15132c66");
    frontage(c,toned(wall,fog,night),a,b,eave,grade*skip,skip,-1,limit,grade);
    const overhang=5*unit,top=82*unit,base=46*unit;
    const extend=p=>({x:p.x+overhang*p.f,y:p.y,f:p.f});
    const p=extend(a),q=extend(b);
    band(c,a,b,-1,0,base,overhang,base,"#211934");
    const fascia=wallLevel(sign,(q.x-p.x)/(1-skip));
    frontage(c,toned(fascia,fog,night),p,q,top,base,skip,-1,limit);
    sideLights(c,s,p,q,skip,fog,night);
  }
  let seen=false;
  if(!skip&&image){
    const u=a.x-depth*.5*a.f,w=round(item.width*a.f),h=round(w*image.height/image.width);
    const x=round(u-w*.5),y=round(a.y)-h;
    if(x+w>=leftEdge&&x<rightEdge&&y<limit){
      c.drawImage(toned(image,fog,night),x,y,w,h);
      entranceLights(c,x,y,w,h,alpha*clamp(1-fog)*night);
      const focus=max(14,y+h*.45);
      seen=!s.inside&&fog<.95&&item.z<155&&w>=39&&focus<limit&&onWindshield(u,focus);
    }
  }
  c.restore();
  return seen;
}

export function building(c,s,cam,item,fog,night,limit,image) {
  const {key,z,scale}=item,side=sign(item.offset);
  if(Object.hasOwn(grounds,key))return landBuilding(c,s,cam,item,fog,night,limit,image,frontage,wallLevel);
  const [length,depth,heightAtEave,rise]=lots[key];
  const landmark=key==="arcade",start=landmark?item.subject.d:item.d,finish=z+length;
  // Landmark addresses refer to the centre of the entrance, while regular
  // building offsets already specify the near corner beside the pavement.
  const offset=item.offset-(landmark?side*depth*.5:0);
  if(finish<=1.95)return;
  const front=max(1.95,z),skip=(front-z)/length;
  const base=height(landmark?start:start+length*.5), tangent=slope(start+length*.5);
  const foot=at=>{
    const p=cam.project(at), d=s.distance+at;
    const dx=centre(start)+offset+(at-z)*tangent-centre(d);
    const grade=height(d)-base;
    return {x:p.x+dx*p.f,y:p.y+grade*p.f,f:p.f,grade};
  };
  const a=foot(front),b=foot(finish),outer=a.x+side*depth*a.f;
  const house=key==="house",tower=key==="tower",shop=key==="shop";
  const reach=side*(shop ? 1.54 : house||tower||landmark ? .75 : 0);
  const near=a.x-reach*a.f,far=b.x-reach*b.f;
  if(min(near,far,outer)>rightEdge||max(near,far,outer)<leftEdge)return;
  if(landmark)return arcade(c,s,item,image,a,b,skip,fog,night,limit);
  const style=styleAt(s,key,start,side);
  // Switch the lights on progressively as dusk moves down the street.
  const threshold=shop ? .19+style*.027 : house||tower ? .3+style*.033 : .36;
  const dark=night>threshold;
  const textures=paint(key,style,dark);
  const inn=tower&&style>=4;
  const eave=inn?(style===4?7.9:10.2)+scale*1.4:tower&&style===2?14*scale:heightAtEave*scale;
  const ridge=eave+rise*scale;
  const bottom=-.16;
  const {face,end}=level(textures,(eave-bottom)*a.f);
  const alpha=c.globalAlpha;
  const haze=tower?round(clamp(fog)*12)*.83/12:0;
  const veil=air[round(clamp(night)*4)];
  c.save();
  c.beginPath();c.rect(leftEdge,0,rightEdge-leftEdge,limit);c.clip();
  const close=a.f>5&&fog<.65;
  const edge=dark?"#18162c":"#362b42",tile=dark?"#45415b":"#5c6080",lip=dark?"#9085a1":"#d6c6b4";
  // The roof and windows stay level. Set the sill into the high end
  // of the lot and expose a stone plinth down to the lower pavement.
  const ground=p=>({x:p.x,y:p.y-p.grade*p.f,f:p.f});
  const toe=ground(a),heel=ground(b);
  const low=max(bottom,a.grade-.025),farLow=max(bottom,b.grade-.025);
  if(close&&(house||shop||tower)){
    const shade=tower?2.85:house?1.32:1.1;
    band(c,toe,heel,side,-.12,0,shade,0,"#1a183337");
    band(c,toe,heel,side,-.12,0,.56,0,"#11112e44");
    if(tower&&!inn)roofKit(c,a,b,side,depth,eave,style,dark);
  }
  if((a.x-b.x)*side>0){
    const wall=wallLevel(face,abs(a.x-b.x)/(1-skip));
    if(a.grade<bottom||b.grade<bottom){
      c.fillStyle=edge;c.beginPath();
      c.moveTo(round(a.x),round(a.y-low*a.f)-1);
      c.lineTo(round(b.x),round(b.y-farLow*b.f)-1);
      c.lineTo(round(b.x),round(heel.y)+1);
      c.lineTo(round(a.x),round(toe.y)+1);c.fill();
    }
    frontage(c,tower?wall:toned(wall,fog,night),a,b,eave,low,skip,side,limit,farLow);
    if(haze){
      c.globalAlpha=alpha*haze;
      band(c,a,b,side,0,eave,0,bottom,veil);
      c.globalAlpha=alpha;
    }
    if(rise){
      band(c,a,b,side,-depth*.5,ridge,.19,eave,tile);
      if(close)canopy(c,a,b,side,eave,.33,edge,tile,lip);
    }
    if(close){
      if(house||inn){
        const h=house?eave*.5:eave/(style===4?3:4);
        const trim=house&&style>=4?(dark?"#243255":"#42728d"):tile;
        canopy(c,a,b,side,h,.67,edge,trim,lip);
      }else if(shop){
        const brand=shops[style];
        canopy(c,a,b,side,2.64,style===1?.52:.95,edge,brand.trim,dark?brand.light:lip,dark);
        if(night>.1){
          const u=mix(a.x,b.x,.5),y=mix(a.y,b.y,.5),f=(a.f+b.f)*.5;
          light(c,u,y-1.62*f,abs(a.x-b.x)*.75,1.88*f,brand.light,alpha*night*.38);
          light(c,u,y-3.35*f,abs(a.x-b.x)*.84,1.2*f,brand.lamp,alpha*night*.51);
        }
      }
    }
  }
  if(skip===0){
    const x=round(min(a.x,outer)),w=abs(round(a.x)-round(outer));
    const y=round(a.y-ridge*a.f),h=round(a.y-low*a.f)-y;
    if(w>0&&h>0&&x<rightEdge&&x+w>leftEdge){
      if(a.grade<bottom)box(c,x,y+h,w,round(toe.y)-y-h+1,tile);
      c.drawImage(tower?end:toned(end,fog,night),x,y,w,h);
      if(haze){
        c.globalAlpha=alpha*haze;
        box(c,x,y,w,h,veil);
        c.globalAlpha=alpha;
      }
    }
    if(shop||house){
      if(shop)bladeSign(c,a,side,style,night,fog,scale);
      if(fog<.4)planter(c,toe,side,start,night,shop?style:undefined);
    }
    if(shop&&night>.1) {
      const power=alpha*night*clamp(1-fog);
      const brand=shops[style];
      light(c,x+w*.48,y+h*.18,w*.84,w*.39,brand.lamp,power*.73);
      light(c,x+w*.48,y+h*.6,w*.68,w*.5,brand.light,power*.42);
      if(close){
        for(const t of [.08,.92])light(c,x+w*t,y+h*.25,w*.35,w*.22,brand.lamp,power*.62);
      }
    }else if(close&&night>.1&&(inn||house&&style>=2&&style<4)){
      // Warm pools around the shoji and paper lantern, distinct from the
      // much cooler skyline. Keep the lantern fixed to the end-wall sprite.
      const power=alpha*night*clamp(1-fog);
      light(c,x+w*.49,y+h-1.2*a.f,w*.64,2.1*a.f,"#ff792a",power*.28);
      if(house||style===4)light(c,x+w*.11,y+h-1.06*a.f,a.f*1.25,a.f*1.43,"#ff4a19",power*.72);
    }
  }
  c.restore();
}
export const isBuilding=key=>Object.hasOwn(lots,key)||Object.hasOwn(grounds,key);
