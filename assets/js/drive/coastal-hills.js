// The low hills on the far side of an inlet sit between the distant sky
// and the waterline. Each bank is fixed to a cross section of the route.
// Changing the light or the season only changes its indexed palette.
import {clamp,ease,hash,seasonWeights,snowAt} from "./road.js";
import {shade,color} from "./sky.js";
import {sheet} from "./sky-art.js";
import {leftEdge,rightEdge} from "./frame.js";

const {round,floor,min,max,sin,cos}=Math;
const art=new Map(),width=1440,height=64,base=59;

function bank(kind,far){
  const id=kind+far;
  if(art.has(id))return art.get(id);
  const tile=sheet(width,height),{rect,pixel}=tile;
  const sand=kind==="desert",wood=kind==="forest",field=kind==="fields";
  const town=kind==="city"||kind==="water";
  const pine=kind==="snow"||kind==="mountain";
  let seed=(far?9285:509)+kind.charCodeAt(0)*377;
  const rnd=n=>floor(hash(++seed)*n);
  const crest=new Int16Array(width);
  // A gently sloping foot joins the grass above the rock shelves. Strips
  // of crops and the bands of darker sand follow the contours.
  for(let x=0;x<width;x++){
    const phase=far?2.5:0;
    const wave=sin(.018*x+phase)+.63*cos(.037*x)+.19*sin(.093*x+phase);
    const rise=(far?18:10)+(far?7:4)*wave+(pine?4:0)-(town?4:0);
    const h=max(0,round((rise+rnd(2))*ease(x/128)));
    const y=crest[x]=base-h;
    const foot=round(1.5*sin(x*.036)+1.6*cos(x*.069)+rnd(2));
    if(!h)continue;
    rect(x,y,1,h+max(1,foot),4);
    const break1=round(h*.34+sin(.042*x)*3);
    const break2=round(h*.66+cos(.028*x)*3);
    const lit=cos(.018*x+phase)+cos(.037*x)>.5;
    rect(x,y,1,min(h,break1),lit?7:5);
    rect(x,y+max(0,break1),1,min(h-break1,break2-break1),lit?5:6);
    if(sand||field){
      rect(x,y+1,1,1,8);
      if(0<break2&&break2<h)pixel(x,y+break2,lit?6:3);
    }
    if(rnd(3)===0)rect(x,y+rnd(h),2+rnd(7),1,4+rnd(4));
    if(rnd(6)===0)rect(x,base+foot,1+rnd(5),1,rnd(2)?3:6);
  }

  function cedar(x,y,h){
    rect(x,y-h,1,h+1,1);
    for(let j=1;j<h-1;j++){
      const w=floor(j*.20)+Number(j%3===0);
      rect(x-w,y-h+j,1+2*w,1,1+rnd(2));
      rect(x,y-h+j,w+1,1,j%3===0?10:3);
      if(rnd(3)===0)pixel(x+w,y-h+j,10);
    }
    pixel(x,y-h,9);
  }
  function crown(x,y,r){
    for(let j=-r;j<r;j++){
      const w=round(Math.sqrt(r*r-j*j))+rnd(2);
      const l=x-w,top=y+j;
      rect(l,top,2*w+1,1,1+rnd(2));
      if(j>=r/2)continue;
      rect(x-round(.55*w)-rnd(2),top,w+1,1,3);
      rect(x,top,w+1,1,j<0?9:3);
      if(rnd(3)===0)rect(x+rnd(w),top,2,1,10);
    }
  }
  function cottage(x,y){
    const w=6+rnd(9),h=3+rnd(4);
    rect(x-2,y,w+3,2,2);
    rect(x,y-h,w,h,11);
    rect(x,y-h,3,h,2);
    for(let j=4;j<w-1;j+=3)rect(x+j,y-h+1,1,h-2,12);
    rect(x-1,y-h-1,w+2,2,1);
    rect(x+1,y-h-3,w-2,2,rnd(3)?13:5);
    rect(x+2,y-h-3,w-2,1,8);
  }
  // Leave occasional open meadows between denser groups of trees.
  for(let a=62;a<width;){
    const count=3+rnd(pine?22:11);
    for(let j=0;j<count;j++){
      const x=a+rnd(51);
      if(x>=width)continue;
      const y=crest[x]+min(6,base-crest[x]);
      if(pine||wood&&rnd(3)===0)cedar(x,y,6+rnd(far?9:15));
      else if(!sand)crown(x,y-3,2+rnd(wood?6:3));
    }
    a+=pine?18+rnd(34):wood?25+rnd(38):58+rnd(134);
  }
  if(!far)for(let x=83;x<width;){
    const y=base-1-rnd(3);
    if(town||field&&rnd(5)===0)cottage(x,y);
    else if(!sand&&rnd(4)===0)cedar(x,y,4+rnd(9));
    else crown(x,y,sand?1+rnd(2):2+rnd(3));
    x+=3+rnd(town?19:sand?37:13);
    if(rnd(7)===0)x+=21+rnd(52);
  }
  if(art.size>=4)art.delete(art.keys().next().value);
  art.set(id,tile);
  return tile;
}

function palette(s,kind,at){
  const w=seasonWeights(s,at),snow=snowAt(s,at,w.winter);
  const sand=kind==="desert",field=kind==="fields";
  const gold=field?0xdbb75c:0x9bac58;
  const turf=color(color(sand?0xe3985c:gold,0xc37645,w.autumn),0xe1edf7,snow);
  const leaf=color(color(0x568555,0xc66732,w.autumn),0x6482a1,snow);
  const flush=color(color(0xb2bb64,0xe49f85,w.spring),0xd3e9ff,snow);
  const ink=0x172d40;
  const shades=[ink,color(ink,leaf,.48),leaf,...[.49,.68,.85].map(t=>color(ink,turf,t)),
    turf,color(turf,0xffe6a3,.48),color(leaf,flush,.49),flush,0xd3b79c,0x6c8188,0x97493d];
  const air=shade(s,0x8cb8d4,0xe7907a,0x374268,0x82929c);
  const light=shades.map((n,i)=>shade(s,n,color(n,0xcd6051,.36),color(0x151937,n,.13),color(n,0x444b68,.54)));
  light[11]=color(light[11],0xffcb7e,s.night*(1-s.war));
  return {air,light};
}

export function coastalHills(c,s,cam,boundary,kind,side=-1,groundY=cam.h){
  // Stagger generation of the two banks before they become visible.
  if(boundary>=278){
    if(boundary<290)bank(kind,boundary>=284);
    return;
  }
  const strength=ease((278-boundary)/94)*ease((boundary+100)/80);
  if(!strength)return;
  const {air,light}=palette(s,kind,round(s.distance+boundary));
  const haze=max(s.fog,s.snow*.72,s.rain*.69,s.dust*.75);
  c.save();
  c.imageSmoothingEnabled=false;
  for(const far of [true,false]){
    const p=cam.project(boundary+(far?370:211));
    const scale=clamp(p.f/(far?1.25:1.85),.76,1.62);
    const x=round(p.x+side*14*p.f);
    if(side<0?x<=leftEdge:x>=rightEdge)continue;
    const foot=min(groundY,cam.h+55);
    const y=round(foot-(far?clamp((foot-cam.h)*.46,4,11):0));
    const mist=clamp((far?.37:.11)+haze*.44+.16*boundary/290);
    const sprite=bank(kind,far).render(light.map(n=>color(n,air,mist)));
    c.save();c.translate(x,y);c.scale(side,1);
    c.globalAlpha*=strength*(1-.52*haze);
    c.drawImage(sprite,0,-round(base*scale),round(width*scale),round(height*scale));
    c.restore();
  }
  c.restore();
}
