// The driver sees the near door at a steep angle and just the far corner of
// the opposite window. Their lower edges follow longitudinal cabin rails.
import { hash, slope, wrap } from "./road.js";
import { box, line, tint, shade } from "./sky.js";
import { project } from "./cabin.js";

const ink="#0c0c1a", rubber="#1b1929", navy="#29263a", edge="#61516a";
const rim="#ad7c87", vinyl="#342b41";
const round=Math.round;

function trim() {
  const out=document.createElement("canvas");out.width=980;out.height=420;
  const c=out.getContext("2d");
  const poly=(color,...p)=>{
    c.fillStyle=color;c.beginPath();
    for(let i=0;i<p.length;i+=2)c.lineTo(round(p[i]),round(p[i+1]));
    c.closePath();c.fill();
  };
  const strip=(z,a,b,tone)=>poly(tone,...project([.399,a,z]),...project([.399,b,z]),...project([.399,b,.43]),...project([.399,a,.43]));
  // Both A pillars have the same rake and depth in vehicle space. The far
  // one spans more of the image horizontally because the eye is on the right.
  function pillar(side) {
    const point=(top,t)=>{
      const x=-.347+side*((top ? .666 : .703)+t*.051);
      return project([x,(top ? -.23 : .218)+.012*t,(top ? .538 : 1.01)-t*.064]);
    };
    const band=(a,b,color)=>poly(color,...point(1,a),...point(0,a),...point(0,b),...point(1,b));
    band(0,1,ink);
    band(.09,.86,"#875f71");
    band(.15,.85,"#4b3b52");
    band(.22,.61,"#664f64");
    band(.64,.88,"#33293f");
    band(.07,.105,"#e1a282");
  }
  pillar(-1);pillar(1);
  // Passenger quarter light, mirror mount and the top seam of the door.
  // The rails converge on the same point as the lane markings.
  const rail=(a,b,color)=>poly(color,...project([-1.102,a,.97]),...project([-1.102,b,.97]),
    ...project([-1.102,b,.72]),...project([-1.102,a,.72]));
  poly(ink,74,239,91,197,139,224,168,242,82,269);
  poly("#272438",90,234,97,208,128,229,129,239);
  poly(ink,0,269,96,239,85,420,0,420);
  c.save();c.beginPath();c.moveTo(0,206);c.lineTo(130,232);c.lineTo(95,251);c.lineTo(83,286);c.lineTo(82,420);c.lineTo(0,420);c.clip();
  rail(.206,.36,ink);
  rail(.216,.22,"#917482");
  rail(.22,.246,"#41394d");
  rail(.246,.264,"#69526a");
  rail(.264,.272,"#493c52");
  rail(.276,.35,vinyl);
  rail(.295,.303,"#49394c");
  rail(.34,.41,"#2c253b");
  rail(.353,.356,"#6a4855");
  rail(.359,.39,"#442b3c");
  rail(.392,.495,"#211e2d");
  // Small recessed chrome passenger latch and shadow beneath the armrest.
  poly(ink,0,317,59,297,71,298,70,318,0,341);
  poly(edge,0,319,58,300,68,300,64,315,0,337);
  poly(rubber,0,320,59,302,66,302,62,313,0,335);
  line(c,11,321,56,306,"#907587",4);line(c,12,321,56,306,"#ffc4a0",2);
  poly(ink,0,371,67,344,75,360,0,402);
  poly(edge,0,374,64,348,67,352,0,383);
  poly(vinyl,0,386,70,352,73,362,0,397);
  c.restore();
  poly(ink,828,209,881,177,893,224,980,251,980,420,900,420,848,324,819,258);
  poly("#292638",845,211,876,186,882,222);
  poly(vinyl,843,219,917,238,980,257,980,420,945,420,842,301);
  poly("#645267",847,217,980,255,980,266,845,224);
  poly("#251f31",846,224,980,267,980,297,850,259);
  poly(ink,872,259,980,299,980,420,924,420,884,309);
  strip(.858,.217,.235,"#1d182a");
  strip(.86,.225,.231,"#9a7381");
  strip(.857,.232,.277,"#4a3b52");
  strip(.86,.253,.266,"#302739");
  strip(.864,.268,.388,"#31263a");
  // Tweeter at the base of the mirror mount.
  for(let y=-12;y<=12;y++){
    const dx=round(Math.sqrt(148-y*y)*.72);
    box(c,862-dx,232+y,2*dx+1,1,ink);
    if(dx>2)box(c,864-dx,232+y,2*dx-3,1,y%2?"#453848":navy);
  }
  // Arcing door pull, diagonal trim and electric window rocker.
  poly(ink,889,304,980,356,980,388,907,343);
  poly("#564457",894,308,980,359,980,382,909,339);
  poly(rubber,900,316,980,362,980,377,910,337);
  line(c,911,326,975,365,"#82707a",5);
  line(c,911,326,975,365,"#ffdaac",2);
  line(c,904,341,980,385,"#8c5a56",2);
  poly(ink,915,352,980,387,980,420,907,420,896,386);
  poly("#5d4b60",913,358,980,391,980,420,912,420,899,389);
  poly("#2f2839",913,361,980,394,980,420,912,420,901,390);
  for(const [x,y] of [[919,377],[944,389]]){
    poly(ink,x,y,x+24,y+14,x+18,y+30,x-7,y+17);
    line(c,x,y+6,x+14,y+15,edge,5);line(c,x,y+6,x+14,y+15,"#b69991");
  }
  // Very shallow roof liner frames the top without a second UI border.
  poly(ink,0,0,980,0,980,9,783,3,245,2,0,13);
  const shadow=document.createElement("canvas");shadow.width=980;shadow.height=420;
  const mask=shadow.getContext("2d");mask.drawImage(out,0,0);mask.globalCompositeOperation="source-in";
  box(mask,0,0,980,420,"#09091c");
  return {out,shadow};
}
function mirrorShape(c,s,dir){
  c.save();
  if(dir>0){c.translate(989,-50);c.scale(-1.45,1.43);}
  else {c.translate(12,58);c.scale(.96,.96);}
  for(let i=0;i<24;i++)box(c,52+i,174+i,12,4,ink);
  for(let y=0;y<46;y++){
    const a=round(3+Math.max(0,10-y)**2*.13+Math.max(0,y-35)**2*.08);
    const b=round(71-Math.max(0,8-y)**2*.19-Math.max(0,y-38)**2*.12);
    box(c,a,142+y,b-a,1,ink);
    if(y>0&&y<43)box(c,a+2,142+y,b-a-4,1,y<3?"#cca4a0":y<5?"#945e78":y<39?navy:"#49354f");
    if(y>4&&y<41)box(c,a+4,142+y,b-a-8,1,ink);
  }
  reflect(c,s,dir);
  if((s.hazard||s.indicator===dir)&&s.time%1<.55)box(c,16,183,24,2,"#ffb547");
  c.restore();
}

function reflect(c,s,dir) {
  const horizon=162;
  const dark=s.inside?1:s.night;
  const bend=(slope(s.distance)-slope(s.distance-35))*dir;
  const cx=round(46+dir*s.steer*4-bend*14);
  const xAt=(x,t)=>cx-dir*(x-s.x-dir*.86)*13*t+bend*20*t*(1-t);
  const color=(day,dusk,night,rain)=>tint(shade(s,day,dusk,night,rain),0x121225,s.inside?.72:0);
  const sky=color(0x86c7db,0xdf8f80,0x343056,0x82869e);
  const hills=color(0x567088,0x89516a,0x24243f,0x50526b);
  const coast=!s.inside&&(s.area.kind==="bridge"||dir<0&&["water","tropical"].includes(s.area.kind));
  const dirt=coast?color(0x4695b1,0x9b6886,0x273050,0x606679):
    s.frost>.45?color(0xd8e1e8,0xc1a7af,0x4f5165,0x9596a7):
    color(0x5f8261,0x63445a,0x1f2339,0x485160);
  const surface=color(0x697285,0x665266,0x3f3d57,0x505068);
  c.save();
  // Stepped corners prevent antialiasing around the mirror glass.
  c.beginPath();
  c.rect(9,154,56,20); c.rect(11,151,53,26); c.rect(14,149,47,30);
  c.rect(17,148,40,32); c.clip();
  box(c,8,148,59,15,sky);
  box(c,8,153,59,9,color(0xb4e4e8,0xffb984,0x6f4b71,0xabb4c5));
  if(s.inside) {
    for(let x=11;x<62;x+=8)box(c,x,155,3,1,"#ffe1ad");
  } else {
    for(let i=0;i<19;i++) {
      const x=wrap(i*4+Math.floor(s.distance*.04+dir*s.steer*3),76);
      const h=2+round(hash(i+dir*31)*6);
      box(c,x,162-h,4,h,hills);
      if(s.area.kind==="city" && dark>.4)box(c,x+1,163-h,1,1,"#ffc295");
    }
  }
  box(c,8,horizon,59,20,dirt);
  if(coast) for(let i=0;i<24;i++) {
    const x=(i*31+round(s.time*1.2))%53+9;
    box(c,x,162+hash(i)*17,1+hash(i*2)*4,1,dark>.4?"#717292":"#d5a69e");
  }
  for(let i=0;i<19;i++) {
    const t=i/17;
    const edgeX=xAt(3.4*dir,t);
    box(c,edgeX,horizon+i,Math.max(0,67-edgeX),1,surface);
    box(c,edgeX+1,horizon+i,1+t,1,"#d6bb9a");
    if(wrap(s.distance-58/(2+i)+60,8)<4) box(c,xAt(0,t),horizon+i,1+t,1,"#eecc8b");
  }
  if(coast||s.area.kind==="mountain") {
    const end=xAt(dir*4,1);
    line(c,cx,horizon,end,170,ink,2);
    line(c,cx,horizon-1,end,169,"#c4a5a2");
  }
  // Verge reflectors move toward the vanishing point as we pass them.
  for(let i=0;i<6;i++) {
    const behind=wrap(s.distance+i*8,48), t=4/(3+behind);
    const x=xAt(dir*4,t), y=horizon+17*t;
    box(c,x,y-9*t,1+t,9*t,ink);
    box(c,x,y-10*t,1+t,1+t,"#ffcf87");
  }
  // The mirrors are laterally offset viewpoints of the actual traffic list.
  for(const car of s.traffic||[]) {
    const z=s.distance-car.d;
    if(z<1 || z>68)continue;
    const t=4/(3+z), x=xAt(car.x,t), y=horizon+17*t;
    const r=Math.max(2,round(10*t)), tall=car.type==="van"||car.type==="convoy";
    const h=round(r*(tall?1.65:1.18));
    const body=car.type==="taxi"?"#e3a455":car.type==="convoy"?"#76764d":"#c2b7b9";
    box(c,x-r,y-h,2*r+1,h,ink);
    box(c,x-r+1,y-h,2*r-1,h-1,body);
    box(c,x-r+1,y-h+1,2*r-1,h*.4,"#413955");
    for(const d of [-1,1]) {
      const lamp=car.v<0?"#ff654a":"#fff5ae";
      box(c,x+d*(r-1),y-2,1+t,1+t,lamp);
      if(s.wet>.2)box(c,x+d*(r-1),y+1,1,5*t,car.v<0?"#955758":"#ae967e");
    }
  }
  // A sliver of the player's door, edge catches, glass glare and water beads.
  line(c,61,157,52,179,ink,8);
  line(c,61,157,52,179,edge,5);
  line(c,62,157,53,179,rim);
  line(c,62,161,55,170,rubber,6);
  line(c,45,148,29,179,"#fff8df1f",3);
  line(c,51,148,35,179,"#fff8df24");
  if(s.fog>0||s.dust>0){
    c.globalAlpha=Math.max(s.fog,s.dust)*.52;
    box(c,8,148,59,33,s.fog>s.dust?"#b8b6c6":"#cd9366");
    c.globalAlpha=1;
  }
  if(s.rain>0&&!s.inside) for(let i=0;i<28*s.rain;i++) {
    const x=11+hash(23*i+dir)*51,y=148+(hash(i*9+31)*32+s.time*(1+i%5)*.6)%32;
    box(c,x,y,2,2,"#29274966");
    box(c,x,y,1,1,"#fff6daab");
  }
  c.restore();
}

let base;
export function drawSides(c,s){
  base??=trim();c.save();
  c.beginPath();c.moveTo(980,0);c.lineTo(837,224);c.lineTo(980,268);c.closePath();
  c.save();c.clip();
  const y=round(275*s.windowOpen);
  box(c,835,y,150,275,"#38284429");
  line(c,831,y-8,980,y+11,"#fcd4ac85",2);
  c.globalAlpha=.115;
  line(c,993,y-2,883,y+269,"#fff3ec18",6);
  line(c,974,y-2,865,y+269,"#fff3ec11",11);
  c.restore();
  c.save();c.beginPath();c.moveTo(0,128);c.lineTo(142,230);c.lineTo(0,265);c.clip();
  box(c,0,128,149,140,"#38284425");line(c,0,250,82,162,"#ffefca13",5);c.restore();
  c.drawImage(base.out,0,0);c.globalAlpha=s.inside?.5:s.night*.38;
  c.drawImage(base.shadow,0,0);c.globalAlpha=1;
  mirrorShape(c,s,-1);mirrorShape(c,s,1);
  const py=s.locked?283:272;
  box(c,947,py,9,296-py,ink);box(c,948,py,6,4,rim);
  if(!s.locked)box(c,947,py+6,8,3,"#b13b42");
  if(s.windowOpen)line(c,924,390,928,392,"#78ddbd",2);
  c.restore();
}
