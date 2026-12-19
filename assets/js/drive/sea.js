import {area, ease, hash, LENGTH, wrap} from "./road.js";
import {box} from "./sky.js";
import {light} from "./light.js";
import {toned} from "./layers.js";
import {leftEdge} from "./frame.js";

export const isCoast=kind=>kind==="water"||kind==="tropical"||kind==="bridge";
const {round,sin,min,max}=Math;

// The ferry belongs to the sea plane, whose horizon is fixed to the sky.
// Never project it relative to the pavement, including on banked approaches.
export function seaPass(c,s,cam,shapes,limit,piers) {
  if(!isCoast(s.area.kind)||s.inside)return;
  const next=area(s,s.index+1).kind, prev=area(s,s.index-1).kind;
  const head=s.index===0?s.distance+120:s.distance-s.index*LENGTH;
  const tail=(s.index+1)*LENGTH-s.distance;
  const visibility=(isCoast(prev)?1:ease(head/66))*(isCoast(next)?1:ease((tail-112)/109))*
    (1-.8*max(s.fog,s.snow,s.rain))*(1-s.war);
  if(visibility<.01)return;
  const t=s.reducedMotion?0:s.time, h=round(cam.h);
  // limit is the nearest dry pixel in the band below the horizon (a cliff
  // can cover the entire sea). Fade out before any hull pixel touches it.
  const alpha=(x,r)=>visibility*ease((limit-x-r)/36)*ease((x+r-leftEdge)/30);
  c.save();
  const phase=s.distance*.47-cam.pan*.56;
  const bx=round(384-wrap(phase+t*2.6+149,751));
  const y=h+10, w=111, x=bx-55;
  let a=alpha(bx,57);
  for(const pier of piers){
    const p=cam.project(pier.z);
    const gap=Math.abs(p.x+pier.offset*p.f-bx)-pier.width*p.f*.5-56;
    a*=ease(gap/43);
  }
  if(a>.008){
    const boat=toned(shapes.ferry,.18,s.night);
    // Invert small horizontal strips at the waterline and offset the
    // reflection and wake together as the ripples travel past the hull.
    for(let i=0;i<16;i++){
      const u=round(2*sin(i*3+t*3)+.22*i*sin(i+t*2));
      c.globalAlpha=a*(.4-i*.023);
      c.drawImage(boat,0,50-i*3,138,3,x+u,y+i,w,1);
      if(i%3===0)box(c,x+25+u,y+i,16+i,1,"#ffc6a1");
    }
    c.globalAlpha=a;
    c.drawImage(boat,0,0,138,52,x,y-42,w,42);
    for(let i=0;i<22;i++){
      c.globalAlpha=a*(.28+hash(i)*.6);
      box(c,x+wrap(hash(i*57)*132+t*9,132),y+hash(i+7)*2,3+hash(i)*8,1,"#ffefd8");
    }
    if(s.night>.1){
      c.globalAlpha=a*s.night;
      for(let j=0;j<15;j++)box(c,x+18+j*5,y-20,2,2,"#ffce72");
      light(c,bx,y-19,52,12,"#ff8b3a",a*s.night*.6);
    }
  }
  const towerX=round(327-wrap(phase*1.43+193,652)), base=h+16;
  const b=alpha(towerX,52)*ease((Math.abs(towerX-bx)-100)/46);
  if(b>.008&&s.area.name!=="lake"){
    c.globalAlpha=b;
    c.drawImage(toned(shapes.lighthouse,.1,s.night),towerX-23,base-91,46,90);
    for(let i=-50;i<=50;i+=2){
      const n=round((1-Math.abs(i)/50)*(6+hash(i+146)*4));
      box(c,towerX+i,base-n,2,n+1,i<-10?"#644659":"#40334c");
      if(i%6===0)box(c,towerX+i,base+1,5,1,"#efbdad");
    }
    for(let j=1;j<=12;j++){
      const dx=sin(j*12+t*3)*5;
      c.globalAlpha=b*(.28-j*.02);
      box(c,towerX-16+dx,base+2*j,31,1,j<6?"#352e49":"#fb8e70");
    }
    const beam=b*(.26+.72*s.night)*(.68+.32*sin(t*1.7));
    light(c,towerX,base-74,42,33,"#ffc56e",beam);
    light(c,towerX,base-74,79,5,"#ffd495",beam);
  }
  c.restore();
}
