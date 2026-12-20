// Two waterfront landmarks. Coordinates here are metres on the same planes
// used for the observation wheel, including the bank and the sea surface.
import {beam,deck,foundation,panel,prism,projectSite} from "./pier.js";
import {box,tint} from "./sky.js";
import {hash,mix,wrap} from "./road.js";
import {onWindshield} from "./wipers.js";
import {leftEdge,rightEdge} from "./frame.js";
import {toned} from "./layers.js";
import {light} from "./light.js";

const {min,max,sin,cos,PI}=Math;
const ink="#24233b",blue="#45516a",slate="#66758a",wood="#663937";
const amber="#ffbe56",white="#ffefbd",cream="#f9d08e",cedar="#b05d39";
const containers=[
  ["#90393b","#d95339","#ff9570"],["#186173","#318a97","#76c6b9"],
  ["#984c29","#e39738","#ffda86"],["#344266","#566692","#90aac7"]
];

function texture(w,h,paint) {
  const image=document.createElement("canvas");
  image.width=w;image.height=h;
  const c=image.getContext("2d");
  paint((x,y,l,h,col)=>box(c,x,y,l,h,col));
  return image;
}

function cargo(index,end) {
  const w=end?76:184;
  return texture(w,76,b=>{
    const [dark,col,shine]=containers[index];
    b(0,0,w,76,ink);b(2,2,w-4,70,col);
    for(let x=5;x<w-6;x+=9){
      b(x,6,4,62,dark);b(x+4,6,2,62,shine);
      b(x+1,5,3,3,col);b(x,66,4,2,col);
      b(x,68,4,1,shine);
    }
    b(1,1,w-2,3,shine);b(0,70,w,3,dark);
    for(const x of [1,w-9])for(const y of [1,66]){
      b(x,y,8,7,dark);b(x,y,7,1,cream);b(x+2,y+2,4,3,ink);
    }
    if(end){
      for(const x of [10,28,37,47,64]){
        b(x-1,5,4,65,ink);b(x,6,2,62,slate);b(x,6,1,57,cream);
        for(const y of [11,37,62])b(x-2,y,6,3,blue);
      }
      b(0,0,w,76,"#11183251");b(44,26,17,13,white);b(46,29,13,2,ink);
    }else{
      b(113,10,58,22,dark);b(115,12,54,17,white);
      for(let j=0;j<12;j++)b(118+4*j,15,2,3+hash(j)*6,dark);
      b(118,25,23,1,ink);b(148,25,16,1,ink);
      b(12,57,16,8,cream);b(16,60,9,2,ink);
      for(let j=1;j<85;j++)b(6+hash(j*41)*166,53+hash(129*j)*15,1,2+hash(j)*2,"#49213180");
    }
  });
}

function millWall(end,dark) {
  const w=end?216:432;
  return texture(w,220,b=>{
    b(0,0,w,220,ink);b(4,5,w-8,108,"#ddb580");
    for(let j=0;j<540;j++)b(hash(j)*w,18+hash(j*7)*89,1+hash(j*31)*6,1,"#81514452");
    for(let x=3;x<w-4;x+=10){
      b(x,106,9,105,wood);b(x+1,112,2,93,cedar);
      for(let j=1;j<6;j++)b(x+hash(x*j)*8,117+hash(j*67+x)*58,1,3+hash(j*89+x)*32,"#d5966366");
    }
    for(let x=0;x<w;x+=72){
      b(x,0,9,213,wood);b(x+1,1,2,205,cedar);
      for(const y of [34,80,138,184])b(x+2,y,3,3,ink);
      for(const y of [38,131]){
        if(y===131&&!end&&x<230)continue;
        const lit=dark||hash(x+y)>.47;
        b(x+14,y-4,51,62,wood);b(x+17,y,45,53,ink);
        b(x+20,y+3,39,47,lit?"#ef8945":"#457e90");
        b(x+20,y+4,39,29,lit?"#fcbd60":"#86abb5");
        b(x+20,y+8,39,11,lit?white:"#cbe4d7");
        for(let dx=24;dx<59;dx+=8)b(x+dx,y,2,51,wood);
        for(let dy=12;dy<=43;dy+=14)b(x+18,y+dy,43,3,wood);
        b(x+11,y+55,57,5,ink);b(x+11,y+55,57,1,cream);
      }
    }
    for(const y of [12,25,101,112,206]){
      b(0,y,w,10,ink);b(2,y+1,w-4,6,wood);b(1,y+2,w-2,1,cedar);
    }
    b(0,0,w,26,"#1a183a66");b(0,105,w,30,"#1a183a55");
    if(!end) {
      b(252,119,82,96,ink);b(258,127,70,82,cedar);
      for(let x=259;x<326;x+=6)b(x,127,3,77,wood);
      for(let j=0;j<3;j++){
        const x=256+j*24;
        b(x,126,22,35,"#26425c");b(x,127,22,3,"#4c9b9c");
        b(x+8,138,6,10,cream);b(x+6,140,10,4,white);
      }
      b(292,158,3,49,ink);b(246,209,94,7,slate);
    }
    if(end||dark)b(0,0,w,220,dark?"#140d3752":"#27204145");
  });
}

let art;
function materials() {
  if(art)return art;
  art={
    cargo:containers.map((_,i)=>[cargo(i,false),cargo(i,true)]),
    mill:[false,true].map(n=>[millWall(false,n),millWall(true,n)]),
    sign:texture(82,66,b=>{
      b(0,0,82,66,ink);b(3,2,76,59,"#c03a31");b(3,3,76,4,"#f67e4b");
      b(6,9,3,47,wood);b(73,9,3,47,wood);b(24,11,37,9,white);
      for(let i=0;i<7;i++)b(51-i*4,20+i*5,10,6,white);
      for(let x=12;x<70;x+=6)b(x,57,3,2,cream);
    })
  };
  return art;
}

function harbor(c,model,p,t) {
  const P=model.point;
  foundation(c,model,p,t,p.night,12,4.95,22.6);
  const boxAt=(u,y,v,i)=>{
    const [face,end]=materials().cargo[i];
    prism(c,P,u,y,v,2.62,2.12,1.06,p.texture(face),p.texture(end),model.eye>y+2.12?containers[i][1]:null);
  };
  // The hanging container and its spreader remain parallel to the platform.
  const load=-5.8+.73*sin(t*.22),bottom=5.45+.85*sin(t*.43);
  const boom=12.72;
  function gantry(v) {
    for(const k of [-1,1]){
      const x=k<0?-1.8:7.63,top=k<0?1.56:5.42;
      const a=P(x,deck,v),b=P(top,boom,v);
      beam(c,a,b,p.deep,1.09);beam(c,a,b,p.red,.82);
      beam(c,P(x-.23,deck,v),P(top-.23,boom,v),p.edge,.13);
      for(const y of [3.1,7.35,11.55]){
        const u=mix(x,top,(y-deck)/(boom-deck));
        beam(c,P(u-.41,y,v),P(u+.41,y,v),p.deep,.11);
      }
      prism(c,P,x,deck,v,.93,1,.65,p.deep,p.metal,p.red);
      const mast=P(top,18.6,v);
      beam(c,b,mast,p.deep,.82);beam(c,b,mast,p.red,.63);
      beam(c,P(top,16.47,v),P(top,17.51,v),p.edge,.61);
      beam(c,mast,P(k*11.84,boom+1.58,v),p.deep,.097);
      beam(c,mast,P(k*6.32,boom+1.58,v),p.metal,.086);
      p.bulb(mast,sin(t*2)>.5?white:"#ff5835",.14);
    }
    beam(c,P(1.56,18.24,v),P(5.42,18.24,v),p.red,.5);
    beam(c,P(.23,7.52,v),P(6.48,7.52,v),p.deep,.65);
    beam(c,P(.23,7.59,v),P(6.48,7.59,v),p.red,.47);
    beam(c,P(.23,7.68,v),P(5.48,boom,v),p.red,.36);
    for(let u=-12;u<12;u+=1.5){
      const apex=P(u+.75,boom+1.55,v);
      beam(c,P(u,boom,v),apex,p.red,.17);
      beam(c,apex,P(u+1.5,boom,v),p.deep,.14);
    }
    beam(c,P(-12,boom+1.55,v),P(12,boom+1.55,v),p.red,.28);
    beam(c,P(-12,boom,v),P(12,boom,v),p.deep,.84);
    beam(c,P(-12,boom+.09,v),P(12,boom+.09,v),p.red,.58);
    beam(c,P(-12,boom+.31,v),P(12,boom+.31,v),p.edge,.091);
  }
  for(let i=0;i<4;i++)boxAt(-8.59+i*5.24,deck,-3.4,i);
  gantry(-2.07);
  for(const x of [-11.83,-5,1.56,5.42,11.83]){
    beam(c,P(x,boom,-2.07),P(x,boom,2.07),p.deep,.55);
    if(x>0&&x<6)beam(c,P(x,18.16,-2.07),P(x,18.16,2.07),p.red,.44);
  }
  boxAt(2.87,deck,-.6,1);boxAt(2.87,deck+2.12,-.6,2);
  prism(c,P,load,boom-.98,0,2.12,.68,1.27,p.metal,p.deep,p.red);
  for(const v of [-.9,.9])for(const k of [-1,1]){
    const u=load+k*1.62;
    beam(c,P(u,boom-.88,v),P(u,bottom+2.27,v),p.deep,.087);
    beam(c,P(u+k*.3,boom-.88,v),P(u+k*.3,bottom+2.27,v),p.metal,.067);
  }
  boxAt(load,bottom,0,0);
  prism(c,P,load,bottom+2.12,0,2.73,.38,1.1,p.deep,p.metal);
  for(let j=-2.5;j<2.45;j+=.5)beam(c,P(load+j,bottom+2.13,1.1),P(load+j+.29,bottom+2.5,1.1),amber,.18);
  gantry(2.07);
  // The service ladder and catwalk stand clear of the moving trolley.
  for(const x of [3.99,4.68])beam(c,P(x,7.52,2.5),P(x,12.35,2.5),p.deep,.093);
  for(let i=0;i<13;i++){
    const y=7.7+i*.36;
    beam(c,P(3.96,y,2.5),P(4.71,y,2.5),p.edge,.069);
  }
  for(const x of [-11.8,11.8])p.bulb(P(x,boom,2.07),amber,.1);
  prism(c,P,10,11.81,1.51,1.8,2.89,1.04,p.texture(materials().sign),p.red);
  for(const h of [11.59,12.19])beam(c,P(7.92,h,2.8),P(11.99,h,2.8),p.edge,.089);
  for(let x=8;x<12;x+=.62)beam(c,P(x,11.59,2.8),P(x,12.19,2.8),p.deep,.08);
  prism(c,P,.22,10.35,2.43,1.32,1.88,.77,p.edge,p.metal);
  prism(c,P,.22,11,2.45,1.25,.86,.82,p.night>.45?amber:"#77bcc6",blue);
  for(let j=-.76;j<1.4;j+=.53)beam(c,P(j,11,3.3),P(j,11.86,3.3),p.deep,.075);
  p.bulb(P(.22,10.47,3.18),white,.096);
  boxAt(-8.76,deck,3.62,1);boxAt(3.26,deck,3.62,3);boxAt(8.54,deck,3.62,0);
  boxAt(8.54,deck+2.12,3.62,2);
  for(const x of [-3.76,-.22]){
    prism(c,P,x,deck,4.57,.21,.44,.22,p.deep,p.metal);
    prism(c,P,x,deck+.4,4.57,.33,.14,.29,p.edge,p.red);
  }
}

function mill(c,model,p,time,lake) {
  const P=model.point,base=lake?deck:.49;
  const roof=base+5.85,peak=roof+2.65;
  if(lake)foundation(c,model,p,time,p.night,7.38,3.21,14.86);
  else prism(c,P,0,-.13,0,6.37,.62,3.43,p.metal,p.deep,slate);
  const [face,end]=materials().mill[+(p.night>.42)];
  prism(c,P,0,base,-.44,5.84,5.85,2.86,p.texture(face),p.texture(end));
  // A timber gable, overhanging clay tile courses and an exposed ridge cap.
  for(const x of [-5.94,5.94]){
    panel(c,[P(x,roof,-3.36),P(x,roof,2.58),P(x,peak,-.44)],p.wood);
    for(let j=-4;j<=4;j++)beam(c,P(x,roof,j*.62-.44),P(x,peak-.53*Math.abs(j),j*.62-.44),p.deep,.126);
    beam(c,P(x,roof+.22,-3.31),P(x,roof+.22,2.55),p.edge,.14);
  }
  for(const side of [-1,1]){
    const T=(x,t)=>P(x,peak-t*2.83,-.44+side*t*3.57);
    panel(c,[T(-6.37,0),T(6.37,0),T(6.37,1),T(-6.37,1)],p.metal);
    for(let x=-6.35;x<=6.36;x+=.41){
      beam(c,T(x,0),T(x,1),p.deep,.155);
      beam(c,T(x+.05,0),T(x+.05,1),slate,.054);
    }
    for(let j=1;j<=10;j++)beam(c,T(-6.38,j/10),T(6.38,j/10),p.deep,j===10?.36:.051);
    for(const x of [-6.38,6.38])beam(c,T(x,0),T(x,1),p.wood,.26);
    beam(c,T(-6.44,1),T(6.44,1),p.wood,.19);
  }
  beam(c,P(-6.55,peak,-.44),P(6.55,peak,-.44),p.deep,.43);
  beam(c,P(-6.55,peak+.18,-.44),P(6.55,peak+.18,-.44),p.metal,.095);
  prism(c,P,0,base+2.8,2.48,6.13,.24,.51,p.deep,p.wood);
  for(const x of [1.01,3.49,5.34]){
    const L=P(x,base+2.12,2.89);
    const lamp=y=>P(x,base+y,2.89);
    beam(c,lamp(2.88),lamp(1.64),p.deep,.09);
    beam(c,lamp(2.47),lamp(1.74),p.deep,.35);
    beam(c,lamp(2.42),lamp(1.8),p.red,.48);
    for(const y of [1.88,2.08,2.29])beam(c,P(x-.24,base+y,2.89),P(x+.24,base+y,2.89),cedar,.037);
    p.bulb(L,amber,.132);
  }
  if(p.night>.08)for(let i=-2;i<=2;i++){
    const q=P(i*1.94+.97,base+4.18,2.42);
    if(q.x>leftEdge&&q.x<rightEdge)light(c,q.x,q.y,q.f*1.35,q.f*1.51,amber,p.night*.52*c.globalAlpha);
  }
  // A sluice below the moving paddles. Inland mills sit on a stone race
  // instead of borrowing a horizon or standing above an imaginary sea.
  const water=lake?0:.26,hub=water+2.44;
  if(lake){
    // Return walls at either end of the open channel and a bearing plinth
    // below the outer axle. The paddle tips still dip into the lake.
    for(const x of [-6.78,.71])prism(c,P,x,-.14,4.23,.45,.95,1.07,p.metal,p.deep,slate);
    prism(c,P,-2.37,-.16,5.29,1.47,.51,.24,p.deep,p.metal,slate);
  }else{
    prism(c,P,-2.45,-.2,4.39,4.56,.44,1.14,p.metal,p.deep,"#40627a");
    for(let j=0;j<26;j++){
      const u=wrap(hash(j*97)*7.8+time*.79,7.8)-7;
      const z=3.47+1.84*hash(j+398);
      beam(c,P(u,water,z),P(u+.14+hash(j)*.44,water,z),j%3?slate:cream,.05);
    }
  }
  // A timber sluice feeds the left side. Short ribbons travel down the
  // discharge while the individual buckets lift spray on the opposite side.
  const lip=water+3.31;
  for(const x of [-6.08,-5.26]) {
    beam(c,P(x,water,4.74),P(x,lip,4.74),p.deep,.24);
    beam(c,P(x-.054,water,4.74),P(x-.054,lip,4.74),p.wood,.09);
  }
  prism(c,P,-5.66,lip-.38,4.12,.83,.41,.66,p.wood,p.deep,blue);
  beam(c,P(-6.5,lip,4.8),P(-4.8,lip,4.8),p.edge,.077);
  for(let j=0;j<10;j++) {
    const flow=k=>P(-4.9+.69*k,lip-1.78*k*k,3.63+.111*j);
    const f=wrap(time*1.8+hash(j),.99);
    beam(c,flow(0),flow(.47),j%3?"#59839b":slate,.15);
    beam(c,flow(.47),flow(1),j%3?"#93c4ca":blue,.1);
    beam(c,flow(f),flow(min(1,f+.24)),j%2?"#a2dada":white,.069);
  }
  const disc=(i,r,v)=>{
    const a=2*PI*(i/16-time/23);
    return P(-2.37+sin(a)*r,hub+cos(a)*r,v);
  };
  function rim(v,n) {
    for(let i=0;i<16;i++){
      const a=disc(i,2.35,v),b=disc(i+1,2.35,v),root=P(-2.37,hub,v);
      beam(c,root,a,p.deep,.24);
      beam(c,root,a,n?p.wood:wood,.131);
      beam(c,a,b,p.deep,.39);beam(c,a,b,p.wood,.25);
      beam(c,disc(i,1.75,v),disc(i+1,1.75,v),p.wood,.18);
      if(n){
        beam(c,disc(i,2.45,v),disc(i+1,2.45,v),p.edge,.058);
        beam(c,disc(i,.54,v),disc(i+1,.54,v),p.edge,.13);
        const bolt=disc(i,1.74,v);
        box(c,bolt.x-1,bolt.y-1,2,2,p.deep);
      }
    }
  }
  beam(c,P(-2.37,hub,2.43),P(-2.37,hub,4.96),p.deep,.89);
  rim(3.46,false);
  for(let i=0;i<16;i++){
    panel(c,[disc(i,2.03,3.46),disc(i,2.61,3.46),disc(i,2.61,4.88),disc(i,2.03,4.88)],p.wood);
    beam(c,disc(i,2.61,3.46),disc(i,2.61,4.88),p.deep,.16);
    beam(c,disc(i,2.56,3.46),disc(i,2.56,4.88),p.edge,.068);
  }
  rim(4.88,true);
  const support=P(-2.37,hub,5.1);
  for(const x of [-3.36,-1.38]){
    const foot=P(x,water,5.21);
    beam(c,foot,support,p.deep,.32);beam(c,foot,support,p.wood,.17);
  }
  for(let i=0;i<16;i++)beam(c,disc(i,.29,5.18),disc(i+1,.29,5.18),p.deep,.32);
  for(let j=0;j<47;j++){
    const t=wrap(hash(j)*14+time*1.41,1);
    const x=-2.28+hash(71*j)*2.46;
    const q=P(x,water+.78*t*(1-t)*(1+hash(j)),3.39+hash(13*j)*1.66);
    box(c,q.x,q.y,max(1,q.f*.075),max(1,q.f*.064),j%2?white:"#78c6d2");
  }
}

export function drawWaterfront(c,s,cam,item,mist,night,fade,clip=270) {
  if(item.z< -12||fade<=.01)return null;
  const {subject}=item,port=subject.key==="harbor";
  // Starboard Pier extends farther out across the channel. Its outgoing
  // container doors face the passing lane.
  const angle=subject.region.name==="port" ? .56 : port ? .88 : .91;
  const model=projectSite(s,cam,item,angle);
  const target=model.point(0,port?9:4.2,0);
  if(item.z<0&&target.x<leftEdge)return null;
  const t=s.reducedMotion?0:s.time,dark=night>.42;
  const color=(day,low)=>tint(dark?low:day,dark?0x4b4d72:0xc6b8ac,min(1,mist*.82));
  const p={
    night,texture:img=>toned(img,mist,night),
    deep:color(0x34263d,0x191531),red:color(0xe54e2f,0xae3c38),
    wood:color(0xb97248,0x814533),metal:color(0x666584,0x3e405c),
    edge:color(0xffce87,0xed9453),
    bulb(q,col,r){
      if(q.x<leftEdge||q.x>rightEdge||q.y<0||q.y>270)return;
      const d=max(1,q.f*r*2);
      box(c,q.x-d*.5,q.y-d*.5,d,d,col);
      light(c,q.x,q.y,d*4,d*4,col,night*fade*.69);
    }
  };
  c.save();
  c.globalAlpha=fade;c.imageSmoothingEnabled=false;
  if(!subject.pier){c.beginPath();c.rect(leftEdge,0,rightEdge-leftEdge,clip);c.clip();}
  if(port)harbor(c,model,p,t);else mill(c,model,p,t,subject.pier);
  c.restore();
  if(s.inside||mist>=.95||item.z<=1.95||item.z>=155)return null;
  return onWindshield(target.x,max(14,target.y))?subject:null;
}
