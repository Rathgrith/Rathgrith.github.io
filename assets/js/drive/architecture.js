// Street frontages run along the tangent of their lot. The end wall and
// the ridge stay fixed in world space as the driver passes the corner.
import {centre, height, slope, hash, mix, clamp} from "./road.js";
import {leftEdge,rightEdge} from "./frame.js";
import {line} from "./sky.js";
import {toned} from "./layers.js";
import {shrineWalls} from "./shrine.js";
import {warWalls} from "./ruins.js";
import {streetWalls} from "./facade.js";
import {bladeSign,planter} from "./shopfront.js";
import {light} from "./light.js";

const {min,max,round,abs,sign}=Math;
// The four dimensions are frontage, depth, eaves and roof rise, in metres.
const lots={
  house:[8,5.9,4,1.23], shop:[9.6,6,4,0],
  tower:[7.8,8,18,0], shrine:[10,7,4.8,1.94],
  bunker:[7.8,5,4,0], ruin:[7.7,5.8,10.2,0]
};
const variants=new Map();
const neon=["#ff9360","#64ceff","#40ffca","#ff66be"];

function paint(key,style,night){
  const id=key+style+night;
  if(variants.has(id))return variants.get(id);
  const walls=key==="shrine"?shrineWalls(style,night):
    key==="ruin"||key==="bunker"?warWalls(key,style,night):streetWalls(key,style,night);
  variants.set(id,walls);
  return walls;
}

// Prefilter the small versions rather than dropping thin rails and mullions
// whenever a distant wall is sampled between two rows of texels.
function level(texture,height){
  if(texture.face.height<=height*2.15||texture.face.height<=36)return texture;
  if(!texture.small){
    function reduce(source){
      const dest=document.createElement("canvas");
      dest.width=Math.ceil(source.width*.5);dest.height=Math.ceil(source.height*.5);
      dest.getContext("2d").drawImage(source,0,0,dest.width,dest.height);
      return dest;
    }
    texture.small={face:reduce(texture.face),end:reduce(texture.end)};
  }
  return level(texture.small,height);
}

// A perspective texture coordinate is (u/z)/(1/z). The screen-space
// height and base interpolate linearly along a straight projected edge.
function frontage(c,tex,a,b,top,base,skip,side,clip){
  if(round(a.x)===round(b.x))return;
  const lo=max(leftEdge,min(round(a.x),round(b.x)));
  const hi=min(rightEdge,max(round(a.x),round(b.x)));
  for(let x=lo;x<hi;x++){
    const t=clamp((x+.5-a.x)/(b.x-a.x));
    const f=mix(a.f,b.f,t),v=skip+(1-skip)*t*b.f/f;
    const src=min(tex.width-1,Math.floor((side<0?v:1-v)*tex.width));
    const y=mix(a.y,b.y,t);
    const y0=round(y-top*f),y1=round(y-base*f);
    if(y1<=0||y0>clip||y1<=y0)continue;
    c.drawImage(tex,src,0,1,tex.height,x,y0,1,y1-y0);
  }
}

export function building(c,s,cam,item,fog,night,limit) {
  const {key,z,offset,scale}=item,side=sign(offset);
  const [length,depth,heightAtEave,rise]=lots[key];
  const start=item.d,finish=z+length;
  if(finish<=1.95)return;
  const front=max(1.95,z),skip=(front-z)/length;
  const base=height(start+length*.5), tangent=slope(start+length*.5);
  const foot=at=>{
    const p=cam.project(at), d=s.distance+at;
    const dx=centre(start)+offset+(at-z)*tangent-centre(d);
    return {x:p.x+dx*p.f,y:p.y+(height(d)-base)*p.f,f:p.f};
  };
  const a=foot(front),b=foot(finish),outer=a.x+side*depth*a.f;
  if(min(a.x,b.x,outer)>rightEdge||max(a.x,b.x,outer)<leftEdge)return;
  const style=Math.floor(hash(start*13+side)*4);
  const dark=night>.36;
  const textures=paint(key,style,dark);
  const eave=heightAtEave*scale, ridge=eave+rise*scale;
  const bottom=-.16;
  const {face,end}=level(textures,(eave-bottom)*a.f);
  const alpha=c.globalAlpha;
  c.save();
  c.beginPath();c.rect(leftEdge,0,rightEdge-leftEdge,limit);c.clip();
  if((a.x-b.x)*side>0){
    frontage(c,toned(face,fog,night),a,b,eave,bottom,skip,side,limit);
    if(rise){
      // Project both roof edges, including the overhang on the street side.
      const roof=dark?"#272444":"#3c4265",tile=dark?"#4d4261":"#797796";
      const gable=round(rise*20),m=rise/gable;
      for(let k=0;k<=gable;k++){
        const t=k/gable,off=side*mix(-.19,depth*.5,t),h=mix(eave,ridge,t);
        const x=a.x+off*a.f,u=b.x+off*b.f,y=a.y-h*a.f,v=b.y-h*b.f;
        if(y>=-4||v>=-4)line(c,x,y,u,v,k%4===0?tile:roof,Math.max(1,round(m*a.f)+1));
      }
    }
  }
  if(skip===0){
    const x=round(min(a.x,outer)),w=abs(round(a.x)-round(outer));
    const y=round(a.y-ridge*a.f),h=round(a.y-bottom*a.f)-y;
    if(w>0&&h>0)c.drawImage(toned(end,fog,night),x,y,w,h);
    if(key==="shop"||key==="house"){
      if(key==="shop")bladeSign(c,a,side,style,night,fog,scale);
      if(fog<.4)planter(c,a,side,start,night);
    }
    if(key==="shop"&&night>.1) {
      const power=alpha*night*clamp(1-fog);
      light(c,x+w*.48,y+h*.18,w*.95,w*.43,neon[style],power*.82);
      light(c,x+w*.48,y+h*.58,w*.62,w*.47,"#ffb75b",power*.49);
    }
  }
  c.restore();
}
export const isBuilding=key=>Object.hasOwn(lots,key);
