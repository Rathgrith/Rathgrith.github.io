import {area, ease, hash, isCoast, sectorStart, wrap} from "./road.js";
import {ferryView,lighthouseView} from "./maritime.js";
import {box,shade,tint,color} from "./sky.js";
import {light} from "./light.js";
import {toned} from "./layers.js";
import {leftEdge,rightEdge} from "./frame.js";

export {isCoast};
const {round,sin,min,max,floor}=Math;

function ferry(c,s,shape,bx,y,t,a,bearing) {
  const x=bx-55,w=111;
  const boat=toned(ferryView(shape,bearing,s.night>.26),.14,s.night);
  // Reflected hull and warm portholes shear at different wavelengths.
  for(let i=0;i<29;i++){
    const u=round(2*sin(i*3+t*2)+.31*i*sin(i+t*1.3));
    c.globalAlpha=a*(.51-i*.017);
    c.drawImage(boat,0,50-round(i*1.73),138,2,x+u,y+i,w,1);
    if(i%3===0)box(c,x+25+u,y+i,16+i,1,"#ffc6a1");
    if(s.night>.24&&i>5) {
      c.globalAlpha=a*s.night*(.46-i*.015);
      for(let j=0;j<4;j++)box(c,x+21+u+j*21,y+i,4+i*.26,1,"#ffb246");
    }
  }
  c.globalAlpha=a;
  c.drawImage(boat,0,0,138,52,x,y-42,w,42);
  const glow=a*(s.night+.15*s.dusk);
  if(glow>.02)light(c,bx,y-20,52,12,"#ff842f",glow*.66);
  for(let i=0;i<31;i++){
    const p=wrap(hash(i*57)*153+t*9,153);
    c.globalAlpha=a*(.32+hash(i)*.62)*(1-ease((p-97)/56));
    box(c,x+p-2,y+hash(i+7)*(p*.045+1.2),3+hash(i)*8,1,i%4?"#ffefd8":"#bfeaff");
  }
}

function lighthouse(c,s,shape,x,base,t,a,bearing) {
  const tower=toned(lighthouseView(shape,bearing),.09,s.night);
  for(let i=1;i<=42;i++){
    const dx=round(sin(i*2.4+t*2)*min(9,.57*i)+sin(i*16+t)*3);
    c.globalAlpha=a*(.42-i*.009);
    if(i<7)box(c,x-41+dx,base+i,82,1,"#28294b");
    else c.drawImage(tower,0,88-2*i,46,2,x-23+dx,base+i,46,1);
    if(i>21&&i%3)box(c,x-8+dx,base+i,14,1,"#ffcd6c");
  }
  c.globalAlpha=a;
  c.drawImage(tower,x-23,base-91);
  // An uneven breakwater and two rows of wave crests at its foot.
  for(let i=-48;i<=48;i++){
    const n=round((1-Math.abs(i)/50)*(9+sin(i*.43)*3+hash(i+146)*3));
    box(c,x+i,base-n,1,n+1,i<-10?"#675066":"#40334c");
    box(c,x+i,base-n,1,i%3?1:2,i<0?"#e59166":"#916075");
    if(hash(i+868)>.6)box(c,x+i,base-n*.55,1,n*.61,"#302c46");
    if(i%4===0) {
      c.globalAlpha=a*(.49+.43*sin(i+2.3*t));
      box(c,x+i,base+1,3+hash(i)*5,1,"#ffefd6");
      c.globalAlpha=a;
    }
  }
  const beam=a*(.34+.66*s.night)*(.65+.35*sin(t*1.7));
  const dir=sin(t*.83);
  if(s.night>.12&&Math.abs(dir)>.22) {
    const reach=dir*164;
    for(let j=1;j<=44;j++){
      c.globalAlpha=beam*s.night*(1-j/45)*.14;
      box(c,x+j*reach/44,base-76-j*.135,reach/44,3+j*.31,"#ffe7a7");
    }
  }
  c.globalAlpha=a;
  light(c,x,base-74,42,33,"#ffc56e",beam);
  light(c,x,base-74,79,5,"#ffd495",beam);
  box(c,x-5,base-77,10,4,"#fff8c6");
}

// The ferry stays on the sea plane, independent of the banked roadway.
// The lighthouse is closer to shore, so it always hides any hull behind it.
export function seaPass(c,s,cam,shapes,limit) {
  if(!isCoast(s.area.kind)||s.shadeTunnel>=1)return;
  const next=area(s,s.index+1).kind,prev=area(s,s.index-1).kind;
  const head=s.distance-sectorStart(s.index);
  const tail=sectorStart(s.index+1)-s.distance;
  const visibility=(isCoast(prev)?1:ease(head/66))*(isCoast(next)?1:ease((tail-232)/99))*
    (1-.8*max(s.fog,s.snow,s.rain))*(1-s.war)*(1-s.shadeTunnel);
  if(visibility<.01)return;
  const t=s.reducedMotion?0:s.time,h=round(cam.h);
  // On a wide bend the restart point of the offshore loop can be in
  // open water. Both ends of the loop must be invisible before wrapping.
  const alpha=(x,r,start)=>visibility*ease((limit-x-r)/36)*ease((x+r-leftEdge)/30)*ease((start-x)/52);
  const phase=s.distance*.47-cam.pan*.56;
  const bx=round(384-wrap(phase+t*2.6+149,751));
  const towerX=round(327-wrap(phase*1.43+193,652));
  const a=alpha(bx,57,384),b=alpha(towerX,52,327);
  c.save();
  if(a>.008)ferry(c,s,shapes.ferry,bx,h+10,t,a,(bx-70-cam.pan*.56)/330);
  if(b>.008&&s.area.name!=="lake")lighthouse(c,s,shapes.lighthouse,towerX,h+16,t,b,(towerX-63-cam.pan*.8)/307);
  c.restore();
}

// A rise may hide the last dry scanline. Extend the visible bank to the
// water plane, clipped against the actual verge and bridge deck. The top
// has to meet the same crest that clipped the trees, walls and turbine feet.
export function headland(c,s,cam,z,limit,bottom,edge,kind,site){
  if(z<2||z>=236)return;
  const {x,y,f}=cam.project(z);
  const top=max(bottom,min(round(y),limit)-1);
  if(top>=270)return;
  const sand=kind==="desert",town=kind==="city",exit=site==="bridge";
  const reach=site==="portal"?28:sand||kind==="fields"?92:46;
  const slope=site==="portal"?8:19;
  const left=exit?edge:max(leftEdge,round(x-(reach+slope)*f));
  const right=exit?rightEdge:min(rightEdge,edge);
  if(left>=right)return;
  const level=min(277,max(round(cam.h+2.6*f),top+round(1.4*f)));
  const haze=ease(z/245)*.52;
  const air=shade(s,0x9bbec6,0xcb9d9a,0x463555,0x70798a);
  const face=color(shade(s,sand?0xa5533b:0x5a535d,0x774555,0x2d2746,0x434858),air,haze);
  const base=tint(face,0x14203b,.5),dark=tint(face,0x201c31,.28);
  const stone=tint(face,0xd18e67,.23),lit=tint(face,0xffdcad,.46);
  const fall=color(0x677d49,0xb56639,s.seasonal.autumn);
  const earth=color(shade(s,sand?0xe3ad63:town?0x877c83:fall,0x9d704e,0x36314c,0x535e55),air,haze);
  const grass=color(earth,0xdce5ed,s.frost);
  const crown=tint(grass,0xffed94,.23),moss=tint(grass,0x242a39,.15),ivy=tint(grass,0x1b2737,.54);
  const foam=tint(shade(s,0xd2ede5,0xf3b68e,0x8aa2ca,0xa3b7c2),face,.23);
  const t=s.reducedMotion?0:s.time;
  c.globalAlpha=ease((236-z)/34);
  // Cut the promontory into irregular shelves. Sample fixed world columns
  // so individual cracks, grass clumps and the foot of the cliff stay put.
  const scale=f*.4;
  for(let i=floor((left-x)/scale);i*scale+x<right;i++){
    const u=max(left,round(x+i*scale)),w=min(right,round(x+(i+1)*scale))-u;
    if(w<1)continue;
    const at=i*.4,fade=exit?0:ease((-at-reach)/slope);
    const fold=sin(at*.29)+.62*sin(at*.71)+.31*sin(at*1.81);
    const noise=hash(i+563),split=hash(floor(i/4)+81);
    const h=town?.08:.93+.38*fold+.28*noise;
    const ridge=round(top-h*f*(1-fade)+fade*(level-top));
    const toe=min(275,round(level+f*(.35*fold+.48*noise-.28*fade)));
    if(toe<ridge)continue;
    const span=toe-ridge+1;
    const turf=min(span,max(1,round((town?.1:.17+.13*split)*span+.36*f*noise)));
    const cut=ridge+turf;
    const toeH=max(1,round(.44*f+.08*span));
    box(c,u,ridge,w,span,base);
    box(c,u,ridge,w,turf,noise>.27?moss:ivy);
    box(c,u,ridge,w,max(1,round(.19*turf)),crown);
    if(turf>2&&noise<.6)box(c,u,cut-2,w,2,ivy);
    const exposed=toe-toeH-cut;
    if(exposed>0){
      const block=split<.31?dark:split>.68?stone:lit;
      box(c,u,cut,w,exposed,noise<.15?dark:block);
      box(c,u,cut,w,max(1,exposed*(.13+.34*noise)),noise<.37?base:dark);
      if(exposed>5){
        const ledge=round(exposed*(.56+.11*fold));
        box(c,u,cut+ledge,w,1,noise>.4?lit:stone);
        box(c,u,cut+ledge+1,w,round(exposed*.18),dark);
      }
    }
    const wave=sin(i*2.3+t*1.6);
    box(c,u,toe,w,1,wave>.3?foam:base);
    box(c,u,toe+1,w,1,"#18183284");
    if(wave<-.4)box(c,u,toe+3,w+1,1,"#eee3c573");
  }
  c.globalAlpha=1;
}
