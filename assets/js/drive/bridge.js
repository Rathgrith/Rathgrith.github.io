// Moonrise Bridge. Towers, hangers, lamps and their seats on the parapet
// all share metre coordinates along the deck. Split the two cables into
// short spans so the traffic and near rail can occlude them independently.
import {LENGTH,area,ease,wrap} from "./road.js";
import {leftEdge,rightEdge} from "./frame.js";
import {box,line} from "./sky.js";
import {light} from "./light.js";
import {beam,panel,wall} from "./pier.js";

const {min,max,floor,round}=Math;
export const bridgeRail=4.94;
const rail=bridgeRail,height=22.7;
const anchorLength=1.52;

export function addBridge(s,items){
  for(const index of [s.index,s.index+1]){
    if(area(s,index).kind!=="bridge")continue;
    const base=index*LENGTH;
    // Seat the first cable in the back of the near abutment and the last
    // in the front of the far one. Each block has a single depth in the
    // queue so splitting a cable around passing cars cannot duplicate it.
    for(const entry of [true,false]){
      const near=base-s.distance+(entry?-anchorLength:LENGTH);
      const z=max(1.95,near),anchorEnd=near+anchorLength;
      if(z>227||anchorEnd<=z)continue;
      items.push({key:"cable",z,end:z,anchorEnd});
    }
    for(let m=max(0,8*floor((s.distance-base)/8));m<LENGTH;m+=8){
      const d=base+m,z=d-s.distance;
      if(z>227)break;
      if(z+8<=1.95)continue;
      const start=max(z,1.95);
      items.push({key:"cable",z:start,end:z+8,m:m+start-z,
        hanger:z>=1.95&&m>0,tower:z>=1.95&&wrap(m-80,160)===0});
    }
  }
}
export function cableHeight(t){
  if(t<80||t>LENGTH-80)return 1.12+(height-1.12)*(max(0,min(t,LENGTH-t))/80)**1.8;
  return 4.38+(height-4.38)*((wrap(t-80,160)-80)/80)**2;
}

function createPylon(dark){
  const tex=document.createElement("canvas");
  tex.width=110;tex.height=1712;
  const p=tex.getContext("2d");
  const ink=dark?"#171531":"#402842",deep=dark?"#472443":"#892e33";
  const light=dark?"#d0674e":"#ffbe76",main=dark?"#923d48":"#d85939";
  const concrete=dark?"#4a4765":"#95858b";
  box(p,21,12,68,1700,ink);box(p,24,14,62,1650,deep);
  box(p,30,15,42,1618,main);box(p,25,12,6,1600,light);
  box(p,61,17,9,1580,deep);box(p,79,12,4,1610,main);
  for(let i=0;i<24;i++){
    const y=36+i*66;
    box(p,21,y,68,5,ink);box(p,23,y+3,64,2,light);
    for(let j=0;j<4;j++)for(const x of [33,50,72]){
      box(p,x,y+7+j*14,4,5,deep);box(p,x,y+7+j*14,3,2,light);
    }
    if(i%6===1){
      box(p,11,y,88,21,ink);box(p,13,y+2,82,10,main);
      box(p,12,y+2,78,3,light);box(p,25,y+12,48,4,deep);
    }
  }
  box(p,12,6,86,47,ink);box(p,16,8,78,31,main);
  box(p,14,10,81,7,light);box(p,33,0,36,8,"#ff5451");
  box(p,5,1530,100,182,ink);box(p,11,1533,88,179,concrete);
  box(p,80,1533,16,179,"#35344d");box(p,12,1533,86,6,"#fed389");
  box(p,22,1557,47,91,ink);
  for(let i=0;i<3;i++){
    const y=1560+i*30;
    for(let j=0;j<16;j++)box(p,24+j*1.36,y+j,19,12,i%2?"#ffbb46":"#ffe49a");
  }
  box(p,11,1685,88,21,"#161831");box(p,21,1689,48,6,"#eca34e");
  return tex;
}
const pillars=[];

// The traffic-facing panel and the cable socket share a concrete casting.
// One texel is one centimetre. The socket centre is 112 cm above the deck.
function anchorageTexture(dark,side){
  const image=document.createElement("canvas");
  const w=image.width=side?152:108;
  image.height=153;
  const p=image.getContext("2d");
  const ink=dark?"#14142d":"#352a3e",shade=dark?"#2e2946":"#604d61";
  const concrete=dark?"#5a5268":"#a49189",rim=dark?"#81758d":"#dac4ab";
  const red=dark?"#9d3841":"#d8523b",gold=dark?"#ef953e":"#ffb94e";
  const rect=(x,y,n,h,col)=>box(p,x,y,n,h,col);
  rect(0,0,w,153,ink);rect(3,3,w-6,141,concrete);
  rect(3,3,5,140,rim);rect(w-11,3,8,140,shade);
  for(let i=1;i<84;i++)rect(8+i*59%(w-22),15+i*41%119,2+i%4,1,i%3?"#30203849":"#ffeec352");
  for(const y of [3,67,134]){
    rect(0,y,w,7,shade);rect(1,y,w-2,2,rim);
    rect(0,y+7,w,2,ink);
  }
  rect(0,142,w,7,shade);rect(3,142,w-5,2,concrete);
  const bolt=(x,y)=>{
    rect(x-3,y-3,7,7,ink);rect(x-2,y-2,4,4,rim);rect(x-2,y+1,4,1,shade);
  };
  rect(10,11,w-20,54,ink);rect(12,12,w-24,49,red);
  rect(13,13,w-26,3,gold);rect(12,56,w-24,5,shade);
  for(const x of [18,w-19])for(const y of [20,51])bolt(x,y);
  if(side){
    for(let x=33;x<127;x+=19){
      rect(x,16,9,42,shade);rect(x,16,3,39,rim);
    }
  }else{
    for(const [r,col] of [[23,ink],[20,rim],[17,shade],[13,ink],[9,red],[5,gold]]){
      for(let j=-r;j<=r;j++){
        const dx=round(Math.sqrt(r*r-j*j));
        rect(54-dx,35+j,2*dx+1,1,col);
      }
    }
  }
  rect(11,82,w-22,45,shade);rect(13,84,w-26,40,ink);
  for(let x=16;x<w-16;x++)for(let y=86;y<122;y++){
    if((x+y)%32<15)rect(x,y,1,1,gold);
  }
  for(const x of [17,w-18])for(const y of [88,119])bolt(x,y);
  if(side)rect(0,0,w,153,"#1f18354a");
  return image;
}
const anchorTiles=[];
function anchorage(c,cam,item,night,lit,fade){
  const dark=night>.48;
  const [face,side]=anchorTiles[+dark]??=[anchorageTexture(dark,false),anchorageTexture(dark,true)];
  const a=cam.project(item.z),b=cam.project(item.anchorEnd);
  for(const sign of [-1,1]){
    const foot=(p,x,h=-.06)=>({x:p.x+(sign*rail+x)*p.f,y:p.y-h*p.f,f:p.f});
    const l=foot(a,-.54),r=foot(a,.54),u=foot(b,-.54),v=foot(b,.54);
    if(max(r.x,v.x)<leftEdge||min(l.x,u.x)>rightEdge)continue;
    const lo=sign<0?-.56:-.82,hi=sign<0?.82:.56;
    panel(c,[foot(a,lo),foot(a,hi),foot(b,hi,0),foot(b,lo,0)],"#17132c99");
    const cap=p=>({x:p.x,y:p.y-1.53*p.f});
    if(cap(l).y>cam.h)panel(c,[cap(l),cap(r),cap(v),cap(u)],dark?"#65506b":"#d3b29d");
    wall(c,side,u,l,1.53);
    wall(c,side,r,v,1.53);
    const y=round(cap(l).y);
    c.drawImage(face,round(l.x),y,max(1,round(r.x)-round(l.x)),max(1,round(l.y)-y));
    beam(c,foot(a,-.56,.046),foot(a,.56,.046),dark?"#37304a":"#534755",.11);
    beam(c,foot(a,-.56,.104),foot(a,.56,.104),dark?"#87728b":"#dab69b",.027);
    if(lit>.08){
      const x=l.x+a.f*.2;
      box(c,x,y+.05*a.f,max(1,a.f*.68),max(1,a.f*.04),"#ffe5a6");
      light(c,x+.34*a.f,y+.07*a.f,a.f*.9,a.f*.42,"#ffa84a",lit*fade*.58);
    }
  }
}

// Short steel sleeves follow the same projected centreline as the cable.
// Limit each part to this depth interval if traffic has split the strand.
function sleeve(c,cam,item,side,night){
  const {z,m,end}=item,far=m+end-z;
  const start=m<1;
  const collar=(near,back,width,mat)=>{
    const a=max(m,start?near:LENGTH-back),b=min(far,start?back:LENGTH-near);
    if(a>=b)return;
    const point=t=>{
      const p=cam.project(z+t-m);
      return {x:p.x+side*rail*p.f,y:p.y-cableHeight(t)*p.f,f:p.f};
    };
    beam(c,point(a),point(b),mat,width);
  };
  collar(0,.86,.32,"#282239");
  collar(.03,.81,.23,night>.48?"#796686":"#b89982");
  for(const t of [.14,.63]){
    collar(t,t+.13,.35,"#392c43");
    collar(t,t+.052,.33,night>.48?"#b98566":"#ffce86");
  }
}

function tower(c,p,night,fade){
  const {x,y,f}=p;
  const color=night>.49?"#90445a":"#cf573f";
  const ink=night>.49?"#241c3b":"#562d45";
  const rim=night>.49?"#ec865c":"#ffba78";
  const w=rail*f;
  if(x-w>rightEdge||x+w<leftEdge)return;
  const top=y-22.94*f;
  if(y-7.6*f>0) {
    for(const level of [8,17.3,21.35]){
      const v=y-level*f;
      if(v<0)continue;
      box(c,x-w,v,w*2,max(2,.75*f),ink);
      box(c,x-w,v,w*2,max(1,.47*f),color);
      box(c,x-w,v,w*2,max(1,.08*f),rim);
      if(f>8)for(let j=-5;j<6;j++){
        box(c,x+j*f*.84,v,.09*f+1,.65*f,ink);
        box(c,x+j*f*.84+1,v,1,.46*f,rim);
      }
    }
    for(const side of [-1,1]){
      const u=x+w*side;
      for(const [a,b,k] of [[8.02,17.1,1],[17.4,21.28,0]]){
        line(c,u,y-a*f,x-k*w*side,y-b*f,ink,max(1,round(f*.38)));
        line(c,u,y-a*f,x-k*w*side,y-b*f,color,max(1,round(f*.23)));
        line(c,u,y-a*f,x-k*w*side,y-b*f,rim,max(1,round(f*.06)));
      }
    }
    if(night>.1){
      for(let i=-4;i<=4;i++){
        const u=x+i*f,v=y-7.43*f;
        box(c,u,v,max(1,f*.12),max(1,f*.14),"#fff3bf");
        light(c,u,v,f*.84,f*.48,"#ff7036",fade*night*.73);
      }
    }
  }
  const tile=pillars[+(night>.49)]??=createPylon(night>.49);
  for(const side of [-1,1]){
    const u=x+w*side;
    if(u+f<leftEdge||u-f>rightEdge)continue;
    c.drawImage(tile,round(u-.76*f),round(top),round(1.52*f),round(y-top+f*.12));
    if(top>0){
      light(c,u,top,.92*f,.66*f,"#ff3429",night*fade);
      box(c,u-.09*f,top-.06*f,max(1,f*.22),max(1,f*.13),"#ff976e");
    }
    if(night>.05&&f>4)light(c,u,y-f*1.92,1.22*f,2.65*f,"#ff6727",night*.4*fade);
  }
}

export function bridgeSpan(c,s,cam,item,limit,fade,night){
  const {z,end,m,hanger}=item;
  const lit=night*(1-s.war);
  c.save();
  c.beginPath();c.rect(leftEdge,0,rightEdge-leftEdge,limit);c.clip();
  c.globalAlpha=fade;
  if(item.anchorEnd){
    anchorage(c,cam,item,night,lit,fade);
    c.restore();
    return;
  }
  const p=cam.project(z),q=cam.project(end);
  const y=p.y-p.f*cableHeight(m),v=q.y-q.f*cableHeight(m+end-z);
  const ink=night>.48?"#171631":"#51344c",edge=night>.48?"#9e707d":"#f39d6c";
  for(const side of [-1,1]){
    const x=p.x+side*rail*p.f,u=q.x+side*rail*q.f;
    if(max(x,u)<leftEdge-6||min(x,u)>rightEdge+6)continue;
    if(max(y,v)>-4){
      // Each end has its own gauge in screen pixels. The projected bands
      // meet at the hanger rather than stepping at eight-metre intervals.
      const length=Math.hypot(u-x,v-y)||1;
      const dx=(v-y)/length,dy=(x-u)/length;
      const a=max(1,p.f*.085),b=max(.94,q.f*.085);
      function strand(k,l,color){
        c.beginPath();
        c.moveTo(x+k*a*dx,y+k*a*dy);c.lineTo(u+k*b*dx,v+k*b*dy);
        c.lineTo(u+l*b*dx,v+l*b*dy);c.lineTo(x+l*a*dx,y+l*a*dy);
        c.closePath();c.fillStyle=color;c.fill();
      }
      strand(-1,1,ink);strand(-.76,.27,edge);
      if(m<.86||m+end-z>LENGTH-.86)sleeve(c,cam,item,side,night);
      if(lit>.14){
        const power=lit*fade*ease((210-z)/91);
        if(hanger){
          box(c,x,y,max(1,p.f*.11),max(1,p.f*.11),"#fff1bd");
          light(c,x,y,p.f*.88,p.f*.95,"#ff9f55",power*.73);
        }
      }
    }
    if(hanger&&!item.tower){
      const bottom=p.y-p.f*.28,top=max(y,0),f=p.f;
      if(bottom<=top)continue;
      box(c,x-f*.04,top,max(1,f*.086),bottom-top,ink);
      if(f>18)box(c,x-.02*f,top,max(1,f*.022),bottom-top,edge);
      box(c,x-.12*f,bottom-.54*f,.24*f,.88*f,ink);
      box(c,x-.09*f,bottom-.5*f,.13*f,.79*f,edge);
      if(lit>.08&&m%16===0){
        box(c,x-.052*f,bottom-.53*f,max(1,.1*f),max(1,.21*f),"#9ffaff");
        light(c,x,bottom-.42*f,.71*f,.9*f,"#00b9ed",fade*lit*.6);
      }
    }
  }
  if(item.tower)tower(c,p,night,fade);
  c.restore();
}
