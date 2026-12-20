// Sunset Wheel. The wheel stands on an independent concrete pier. Its axle,
// trusses, cabin hinges and foundations use the same metre projection. Only
// the feet of the pilings are at sea level, never the boarding platform.
import {clamp,mix} from "./road.js";
import {deck,projectSite,foundation,beam,panel,prism} from "./pier.js";
import {leftEdge,rightEdge} from "./frame.js";
import {onWindshield} from "./wipers.js";
import {toned} from "./layers.js";
import {light} from "./light.js";
import {box,tint} from "./sky.js";

const {round,min,max,cos,sin,PI,floor}=Math;
const TAU=2*PI,count=18;
const hub=12.48,radius=8.83;
const halfWidth=8.25,halfDepth=4.65;
const ink="#1b203a",shadow="#3c3652",steel="#79708a",silver="#bda9a2";
const cream="#ffdf9d",white="#fff9cf",scarlet="#d3423c",rust="#923244";
const warm="#ffae4c",mint="#88ffe0";
const paint=[scarlet,"#248a91","#f18936","#b44078","#478cb1","#e74c48"];
const lamps=["#ff7851","#74ffe3","#ffe980","#ff91bb","#a3dbff","#ffc062"];

function texture(w,h,paint) {
  const canvas=document.createElement("canvas");
  canvas.width=w;canvas.height=h;
  const c=canvas.getContext("2d");
  paint((x,y,w,h,col)=>box(c,x,y,w,h,col));
  return canvas;
}

function gondola(i,side,night) {
  return texture(52,54,b=>{
    const body=paint[i],trim=lamps[i];
    b(0,6,52,41,ink);b(4,2,44,50,ink);b(9,0,34,54,ink);
    b(2,7,48,37,body);b(6,4,40,45,body);
    b(4,6,44,3,trim);b(8,5,31,1,cream);
    b(3,11,46,24,ink);
    if(side) {
      b(7,13,38,19,night?"#ffaf52":"#568aa4");
      b(8,14,36,4,night?cream:"#9dcacf");
      b(25,12,3,23,ink);b(5,40,42,3,shadow);
      b(20,36,12,4,steel);
      b(0,5,52,45,"#19173844");
    } else {
      for(const x of [6,28]){
        b(x,14,18,18,night?"#ffcc70":"#789cae");
        b(x,14,18,8,night?"#fff3ae":"#bde7e9");
        b(x,14,18,2,white);
        for(let j=0;j<8;j++)b(x+3+j,23-j,4,1,"#fff8de99");
      }
      b(24,35,4,14,shadow);
      b(16,37,6,3,cream);b(30,37,6,3,cream);
      b(7,42,38,2,trim);b(10,47,32,3,shadow);
      if(i%3) {
        b(12,22,5,6,shadow);b(9,27,11,5,shadow);
        if(i%2)b(31,26,9,6,shadow);
      }
    }
  });
}

// The street-facing kiosk has a striped awning, two illuminated ticket
// hatches and a wooden counter. Its return wall faces the approaching car.
function kiosk(side,night) {
  const w=side?90:220;
  return texture(w,110,b=>{
    b(0,0,w,110,ink);b(3,5,w-6,100,side?shadow:"#3b5170");
    for(let x=4;x<w-6;x+=8)b(x,25,2,76,side?"#494561":"#556785");
    b(1,1,w-2,21,rust);
    for(let x=2;x<w-6;x+=13){
      b(x,4,7,16,scarlet);b(x+7,4,6,16,cream);
      b(x,19,8,4,ink);b(x+1,19,6,2,white);
    }
    b(2,1,w-4,4,warm);b(0,24,w,5,shadow);b(0,25,w,2,ink);
    for(const x of side?[15]:[13,80,147]){
      const glass=night?"#ffbc54":"#abd2d5";
      b(x,35,59,43,ink);b(x+3,38,53,35,glass);
      b(x+4,39,51,8,night?white:"#fff2b9");
      b(x+25,37,4,38,shadow);b(x+1,51,56,3,shadow);
      b(x+5,61,11,10,side?ink:rust);b(x+6,63,9,2,cream);
      b(x+37,66,12,7,shadow);b(x+40,59,7,8,ink);
      b(x-3,75,65,7,ink);b(x-3,75,65,3,warm);
    }
    b(2,97,w-4,5,steel);b(3,98,w-6,1,silver);
    if(side){
      b(4,27,w-8,67,"#22162e40");
      b(29,84,32,10,cream);b(32,87,22,4,rust);
    } else {
      b(48,2,124,27,ink);b(50,4,120,23,rust);b(53,6,114,19,scarlet);
      const mark=[[31,4,4,4,4,4,4],[31,4,4,4,4,4,31],[15,16,16,16,16,16,15],
        [17,18,20,24,20,18,17],[31,16,16,30,16,16,31],[31,4,4,4,4,4,4],[15,16,16,14,1,1,30]];
      mark.forEach((letter,k)=>letter.forEach((row,j)=>{
        for(let p=0;p<5;p++)if(row&(16>>p))b(63+k*14+p*2,9+2*j,2,2,white);
      }));
      for(let x=7;x<w-4;x+=10)b(x,30,4,2,night?white:cream);
    }
  });
}
const textures=[];
function materials(night) {
  return textures[+night]??={
    booths:[kiosk(false,night),kiosk(true,night)],
    cabins:paint.map((_,i)=>[gondola(i,false,night),gondola(i,true,night)])
  };
}

function supports(c,P,v,p) {
  const sign=Math.sign(v),apex=P(0,hub,v);
  for(const side of [-1,1]){
    const w=side*4.61,foot=P(w,deck,v+sign*.81);
    const rib=(t,x,z=.27)=>P(w*(1-t)+x,mix(deck,hub,t),v+sign*.81*(1-t)+z);
    // Two flanges and a darker return face catch light independently.
    beam(c,foot,apex,p.deep,.66);
    for(const k of [-.34,.34])panel(c,[rib(0,k),rib(1,k),rib(1,k,-.27),rib(0,k,-.27)],p.deep);
    const stripe=(a,b,col)=>panel(c,[rib(0,a),rib(0,b),rib(1,b),rib(1,a)],col);
    stripe(-.34,.34,p.red);
    stripe(-.27,-.19,p.edge);
    stripe(.19,.34,rust);
    for(let j=0;j<7;j++) {
      const t=(j+.52)/7;
      beam(c,rib(t,-.37),rib(t,.37),p.deep,.13);
      if(foot.f>10){
        beam(c,rib(t+.007,-.34),rib(t+.007,.34),p.metal,.057);
        for(const x of [-.24,.24]){
          const q=rib(t,x);
          box(c,q.x,q.y,max(1,q.f*.058),max(1,q.f*.05),silver);
        }
      }
    }
    prism(c,P,w,deck,v+sign*.81,.68,.59,.61,p.deep,p.metal,p.edge);
  }
  beam(c,P(-2.15,7.34,v+sign*.36),P(2.15,7.34,v+sign*.36),p.deep,.25);
  beam(c,P(-2.15,7.45,v+sign*.36),P(2.15,7.45,v+sign*.36),p.red,.14);
}
function wheel(c,P,model,p,time,art,mist,night) {
  const half=1.16;
  const phase=time*TAU/72;
  const pins=[];
  for(let i=0;i<count;i++){
    const a=phase+TAU*i/count,x=sin(a),y=cos(a);
    const locate=(r,v)=>P(x*r,hub+y*r,v);
    pins.push({i,x,y,locate,hinge:locate(radius,0)});
  }
  const axle=P(0,hub,0);
  const near=axle.f>5;
  function truss(v,front){
    const center=P(0,hub,v);
    const rim=front?p.red:p.deep;
    for(let i=0;i<count;i++){
      const a=pins[i].locate,b=pins[(i+1)%count].locate;
      const out=a(radius,v),next=b(radius,v);
      const inner=a(radius-1.19,v),after=b(radius-1.19,v);
      beam(c,center,inner,front?p.metal:p.deep,.054);
      if(front&&near)beam(c,a(1.35,v),after,p.edge,.032);
      beam(c,inner,after,rim,.133);
      if(front) {
        beam(c,inner,next,p.metal,.071);
        if(near)beam(c,out,after,p.deep,.056);
      }
      beam(c,out,next,p.deep,.23);
      if(front) {
        beam(c,out,next,p.red,.15);
        const lit=night>.35&&(i+floor(time*1.3))%6<2;
        beam(c,a(radius-.18,v),b(radius-.18,v),lit?mint:p.edge,.047);
        beam(c,a(4.55,v),b(4.55,v),lit?warm:p.red,.064);
        p.bulb(inner,i%2?mint:cream,.076);
        p.bulb(out,lamps[i%6],.111);
        if(near)p.bulb(a(4.55,v),cream,.057);
      }
    }
  }
  supports(c,P,-2.04,p);
  truss(-half,false);
  for(const {locate} of pins){
    beam(c,locate(radius,-half),locate(radius,half),p.metal,.18);
    if(near)beam(c,locate(radius-1.19,-half),locate(radius-1.19,half),p.deep,.076);
  }
  // The hangers rotate around the axle. The floor and windows stay upright
  // on their pivots. Draw the far gondolas first when looking along the rim.
  for(const {i,x,y,hinge,locate} of [...pins].sort((a,b)=>a.hinge.f-b.hinge.f)){
    const u=x*radius,v=hub+y*radius;
    if(hinge.y+hinge.f*2<0||hinge.x+hinge.f*2<leftEdge||hinge.x-hinge.f*2>rightEdge)continue;
    const tint=i%art.cabins.length;
    const [face,side]=art.cabins[tint];
    beam(c,locate(radius,0),P(u,v-.51,0),p.deep,.136);
    const bottom=v-1.78;
    if(bottom>model.eye) {
      const corners=[[-.62,-.86],[.62,-.86],[.62,.86],[-.62,.86]];
      panel(c,corners.map(([x,z])=>P(u+x,bottom+.06,z)),p.deep);
    }
    prism(c,P,u,bottom,0,.705,1.45,.95,toned(face,mist,night),toned(side,mist,night),
      v-.33<model.eye?paint[tint]:null);
    if(night>.05) {
      const mid=P(u,v-.94,.96);
      light(c,mid.x,mid.y,mid.f*.96,mid.f*.8,"#ffae3d",night*.57*c.globalAlpha);
    }
  }
  truss(half,true);
  beam(c,P(0,hub,-2.2),P(0,hub,2.35),p.deep,1.43);
  supports(c,P,2.04,p);
  const center=P(0,hub,2.37);
  for(const [r,col] of [[1.45,p.deep],[1.29,p.red],[1.1,warm],[.99,p.deep],[.74,p.metal]]) {
    const points=pins.map(n=>n.locate(r,2.37));
    panel(c,points,col);
  }
  for(let i=0;i<count;i++)p.bulb(pins[i].locate(1.16,2.37),cream,.08);
  for(let j=0;j<3;j++)beam(c,pins[j*3].locate(.6,2.38),pins[j*3+9].locate(.6,2.38),white,.112);
  light(c,center.x,center.y,center.f*1.7,center.f*1.6,"#ffe568",night*.68*c.globalAlpha);
}

export function drawFerris(c,s,cam,item,mist,night,fade=1) {
  if(fade<=.01||item.z< -11)return null;
  const model=projectSite(s,cam,item,item.subject.region.kind==="bridge"?.73:.81),P=model.point;
  const center=P(0,hub,0),far=P(halfWidth,deck,halfDepth);
  if(center.x<leftEdge&&far.x<leftEdge-25&&item.z<0)return null;
  const time=s.reducedMotion?0:s.time;
  const dark=night>.45;
  const art=materials(dark);
  const haze=clamp(mist*.82);
  const sky=dark?0x4b4d72:0xc6b8ac;
  const tone=(day,dim)=>tint(dark?dim:day,sky,haze);
  const palette={
    deep:tone(0x382d48,0x1a1636),red:tone(0xe74a3d,0xb24054),
    edge:tone(0xffdf99,0xffb758),metal:tone(0x83758c,0x524d76),
    bulb(point,color,r) {
      if(point.y<0||point.x<leftEdge||point.x>rightEdge)return;
      const n=max(night>.45&&r>.09&&point.f>4.5?2:1,round(point.f*r*2));
      box(c,point.x-n*.5,point.y-n*.5,n,n,color);
      if(night>.1&&r>.07)light(c,point.x,point.y,n*3,n*3,color,night*.61*fade);
    }
  };
  c.save();
  c.globalAlpha=fade;c.imageSmoothingEnabled=false;
  foundation(c,model,palette,time,night,halfWidth,halfDepth,14.9);
  wheel(c,P,model,palette,time,art,mist,night);
  const [face,end]=art.booths;
  prism(c,P,-1.75,deck,3.28,2.36,2.23,.94,toned(face,mist,night),toned(end,mist,night),
    model.eye>3.45?rust:null);
  // Open queue rail alongside the ticket office.
  for(const side of [-1,1]){
    const a=side<0?-8:-.56,b=side<0?-4.25:7.9;
    for(const h of [1.67,2.16])beam(c,P(a,h,4.6),P(b,h,4.6),palette.edge,.074);
    for(let u=a;u<=b;u+=.82)beam(c,P(u,deck,4.6),P(u,2.22,4.6),palette.deep,.094);
  }
  c.restore();
  if(s.inside||mist>=.95||item.z<=1.95||item.z>=155)return null;
  return onWindshield(center.x,max(14,center.y))?item.subject:null;
}
