import { frame as viewport } from "./frame.js";
// The driver sees the near door at a steep angle and just the far corner of
// the opposite window. Their lower edges follow longitudinal cabin rails.
import { centre, hash, slope, wrap } from "./road.js";
import { box, line, tint, shade } from "./sky.js";
import { project } from "./cabin.js";

const ink="#0c0c1a", rubber="#1b1929", navy="#29263a", edge="#61516a";
const rim="#ad7c87", vinyl="#342b41";
const round=Math.round;

function trim() {
  const out=document.createElement("canvas");out.width=viewport.width;out.height=viewport.height;
  const c=out.getContext("2d");
  c.translate(viewport.inset,0);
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
    ...project([-1.102,b,.69]),...project([-1.102,a,.69]));
  poly(ink,74,239,91,197,139,224,168,242,82,269);
  poly("#272438",90,234,97,208,128,229,129,239);
  poly(ink,-35,276,96,239,118,450,-35,450);
  poly("#100f1b",67,253,143,231,158,450,65,450);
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
  poly(ink,-21,324,59,297,71,298,70,318,-18,348);
  poly(edge,-17,325,58,300,68,300,64,315,-15,342);
  poly(rubber,-14,325,59,302,66,302,62,313,-13,340);
  line(c,11,321,56,306,"#907587",4);line(c,12,321,56,306,"#ffc4a0",2);
  poly(ink,-35,385,67,344,75,360,-35,421);
  poly(edge,-35,388,64,348,67,352,-35,399);
  poly(vinyl,-35,402,70,352,73,362,-35,414);
  poly(ink,828,209,881,177,893,224,1015,262,1015,450,893,450,848,324,819,258);
  poly("#292638",845,211,876,186,882,222);
  poly(vinyl,843,219,917,238,1015,267,1015,450,944,450,842,301);
  poly("#645267",847,217,1015,265,1015,277,845,224);
  poly("#251f31",846,224,1015,278,1015,310,850,259);
  poly(ink,872,259,1015,312,1015,450,921,450,884,309);
  strip(.858,.217,.235,"#1d182a");
  strip(.86,.225,.231,"#9a7381");
  strip(.857,.232,.277,"#4a3b52");
  strip(.86,.253,.266,"#302739");
  strip(.864,.268,.388,"#31263a");
  poly("#292236",840,248,864,260,889,302,927,450,839,450);
  poly("#49394e",851,262,867,269,881,306,858,291);
  poly("#181525",855,345,904,404,963,450,851,450);
  // Tweeter at the base of the mirror mount.
  for(let y=-12;y<=12;y++){
    const dx=round(Math.sqrt(148-y*y)*.72);
    box(c,862-dx,232+y,2*dx+1,1,ink);
    if(dx>2)box(c,864-dx,232+y,2*dx-3,1,y%2?"#453848":navy);
  }
  // Arcing door pull, diagonal trim and electric window rocker.
  poly(ink,889,304,1001,367,1011,408,907,343);
  poly("#564457",894,308,998,369,1006,398,909,339);
  poly(rubber,900,316,996,370,1001,388,910,337);
  line(c,911,326,975,365,"#82707a",5);
  line(c,911,326,975,365,"#ffdaac",2);
  line(c,904,341,999,397,"#8c5a56",2);
  poly(ink,915,352,1015,403,1015,450,906,450,896,386);
  poly("#5d4b60",913,358,1015,408,1015,450,911,450,899,389);
  poly("#2f2839",913,361,1015,412,1015,450,911,450,901,390);
  for(const [x,y] of [[919,377],[944,389],[970,402]]){
    poly(ink,x,y,x+24,y+14,x+18,y+30,x-7,y+17);
    line(c,x,y+6,x+14,y+15,edge,5);line(c,x,y+6,x+14,y+15,"#b69991");
  }
  // Very shallow roof liner frames the top without a second UI border.
  poly(ink,-35,0,1015,0,1015,11,783,3,245,2,-35,15);
  const shadow=document.createElement("canvas");shadow.width=out.width;shadow.height=out.height;
  const mask=shadow.getContext("2d");mask.drawImage(out,0,0);mask.globalCompositeOperation="source-in";
  box(mask,0,0,out.width,out.height,"#09091c");
  return {out,shadow};
}
// The two mirrors are seen from quite different angles. The near shell
// is larger in the frame, while the far one shows more of the hinge.
const mirrors=[
  {
    dir:-1, x:18, y:192, w:65, h:42, horizon:208, focus:70, vp:57,
    shell:"M19 207 Q20 193 31 192 Q49 190 66 194 Q80 198 83 211 L83 223 Q82 231 74 233 Q50 234 29 228 Q17 225 19 207Z",
    glass:"M23 207 Q24 196 32 196 Q47 194 63 198 Q73 201 74 211 L74 224 Q73 229 66 229 Q48 229 30 225 Q22 223 23 207Z",
    mount:"M65 220 L76 201 L91 198 L128 224 L88 239 L78 232 Q71 229 63 230Z",
    base:"M87 233 L91 205 L117 224Z",
    joint:"M68 229 Q78 226 85 213 L82 232Z",
    cap:"M20 204 Q21 193 32 192 Q55 189 70 196 L77 202 Q62 194 32 195 Q23 196 20 204Z",
    light:"M25 196 Q37 190 58 194",
    rim:"M22 220 Q24 227 50 229 Q65 231 72 229",
    door:"M62 204 Q70 207 78 216 L78 239 L65 239 Q62 221 62 204Z",
    crease:"M62 211 L76 226", repeater:"M26 226 L39 229",
  },
  {
    dir:1, x:882, y:150, w:114, h:75, horizon:181, focus:124, vp:919,
    shell:"M882 192 Q883 174 896 165 Q913 151 946 150 Q978 149 983 163 Q990 179 985 204 Q981 223 969 225 Q932 225 899 214 Q881 210 882 192Z",
    glass:"M893 192 Q895 176 906 169 Q923 157 950 157 Q972 156 978 166 Q984 179 980 202 Q977 217 967 218 Q943 219 905 210 Q891 207 893 192Z",
    mount:"M840 210 L864 168 L888 184 Q883 200 910 197 L919 215 L897 215 Q887 215 884 225 L856 221Z",
    base:"M846 209 L865 175 L875 184 L883 220Z",
    joint:"M875 196 L893 189 L907 210 L888 217 L881 213Z",
    cap:"M883 187 Q891 152 946 150 Q975 149 983 162 Q974 152 944 155 Q902 157 883 187Z",
    light:"M898 166 Q918 149 957 151",
    rim:"M891 202 Q897 214 958 220 Q975 223 983 206",
    door:"M912 173 Q898 177 888 187 L888 223 L905 223 Q912 199 912 173Z",
    crease:"M911 185 L890 201", repeater:"M951 221 Q967 223 978 220",
  }
];

function mirrorShell(m) {
  const frame=document.createElement("canvas");
  frame.width=m.w+96;frame.height=m.h+16;
  const c=frame.getContext("2d");
  c.translate(48-m.x,4-m.y);
  function fill(path,col) {c.fillStyle=col;c.fill(new Path2D(path));}
  function stroke(path,col,width=1) {c.lineWidth=width;c.strokeStyle=col;c.stroke(new Path2D(path));}
  fill(m.mount,ink);
  fill(m.base,navy);
  fill(m.joint,"#282130");
  stroke(m.joint,"#544560");
  stroke(m.shell,ink,4);
  fill(m.shell,"#252339");
  fill(m.cap,"#926071");
  stroke(m.light,"#ffc290",1.5);
  stroke(m.rim,"#755062",2);
  stroke(m.glass,ink,4);
  stroke(m.glass,"#52465a",1);
  m.aperture=new Path2D(m.glass);
  m.body=new Path2D(m.door);
  m.belt=new Path2D(m.crease);
  m.lamp=new Path2D(m.repeater);
  return frame;
}

function mirrorShape(c,s,dir) {
  const m=mirrors[dir>0?1:0];
  m.frame??=mirrorShell(m);
  c.drawImage(m.frame,m.x-48,m.y-4);
  c.save();
  c.clip(m.aperture);
  reflect(c,s,m);
  // The inside edge of the glass catches the rear window and belt moulding.
  c.fillStyle="#282337";c.fill(m.body);
  c.strokeStyle="#876a7b";c.lineWidth=2;c.stroke(m.body);
  c.strokeStyle="#413549";c.lineWidth=m.dir>0?5:3;c.stroke(m.belt);
  c.strokeStyle="#c99c8a";c.lineWidth=1;c.stroke(m.belt);
  line(c,m.x+m.w*.58,m.y,m.x+m.w*.31,m.y+m.h,"#fff8df18",3);
  line(c,m.x+m.w*.65,m.y,m.x+m.w*.38,m.y+m.h,"#fff8df1c");
  if(s.fog>0||s.dust>0) {
    c.globalAlpha=Math.max(s.fog,s.dust)*.52;
    box(c,m.x,m.y,m.w,m.h,s.fog>s.dust?"#b8b6c6":"#cd9366");
    c.globalAlpha=1;
  }
  if(s.rain>0&&!s.inside) for(let i=0;i<m.w*.36*s.rain;i++) {
    const x=m.x+hash(23*i+dir)*m.w,y=m.y+wrap(hash(i*9+31)*m.h+s.time*(1+i%5)*.6,m.h);
    box(c,x,y,2,2,"#29274966");
    box(c,x,y,1,1,"#fff6daab");
  }
  c.restore();
  if((s.hazard||s.indicator===dir)&&s.time%1<.55) {
    c.strokeStyle="#ffb547";c.lineWidth=2;c.stroke(m.lamp);
  }
}

export function reflect(c,s,m) {
  const {x,y,w,h,horizon,dir,focus,vp}=m;
  const dark=s.inside?1:s.night;
  const sides=dir?[dir]:[-1,1];
  // Mirror images keep the left/right ordering in the car's own frame.
  // Project the same signed road coordinates as the windscreen, looking back.
  const d=s.distance, eye=centre(d)+s.x+dir*.96;
  const heading=slope(d)+s.yaw*.55;
  const at=(z,offset)=>vp+focus*((centre(d-z)+offset-eye)/z+heading);
  const color=(day,dusk,night,rain)=>tint(shade(s,day,dusk,night,rain),0x121225,s.inside?.72:0);
  const coast=!s.inside&&(s.area.kind==="bridge"||dir<=0&&["water","tropical"].includes(s.area.kind));
  const hills=color(0x567088,0x89516a,0x24243f,0x50526b);
  const dirt=coast?color(0x4695b1,0x9b6886,0x273050,0x606679):
    s.frost>.45?color(0xd8e1e8,0xc1a7af,0x4f5165,0x9596a7):
    color(0x5f8261,0x63445a,0x1f2339,0x485160);
  const surface=color(0x626f87,0x65536b,0x3d4058,0x50556a);
  box(c,x,y,w,h,color(0x70b5db,0xd97986,0x292945,0x82869e));
  box(c,x,horizon-h*.24,w,h*.25,color(0xb4e4e8,0xffb984,0x6f4b71,0xabb4c5));
  if(s.inside) {
    for(let u=x;u<x+w;u+=11)box(c,u,horizon-6,3,1,"#ffe1ad");
  } else {
    for(let i=0;i<24;i++) {
      const u=x+wrap(i*w/24+Math.floor(d*.07+heading*focus),w);
      const rise=round(h*(.07+hash(i+dir*31)*.10));
      box(c,u,horizon-rise,Math.ceil(w/24),rise,hills);
      if(s.area.kind==="city"&&dark>.4)box(c,u+1,horizon-rise+1,1,1,"#ffc295");
    }
  }
  box(c,x,horizon,w,h,dirt);
  if(coast) for(let i=0;i<26;i++) {
    const u=x+wrap(i*31+round(s.time*1.2),w);
    box(c,u,horizon+hash(i)*h*.34,1+hash(i*2)*5,1,dark>.4?"#717292":"#d5a69e");
  }
  // Road and roadside share the same vanishing curve. Both shoulders may
  // be visible in a tight bend, so never fill asphalt to the frame edge.
  for(let row=1;row<=y+h-horizon;row++) {
    const z=Math.min(85,focus*1.16/row), f=focus/z;
    const mid=at(z,0), ly=horizon+row-1;
    box(c,mid-4.1*f,ly,8.2*f,1,surface);
    for(const side of [-1,1])box(c,mid+side*3.48*f,ly,Math.max(1,f*.1),1,"#dec5ad");
    if(wrap(d-z,10)<5)box(c,mid,ly,Math.max(1,f*.14),1,"#eed69b");
    for(const side of sides)if((coast&&side<0)||s.area.kind==="bridge"||s.area.kind==="mountain") {
      const railZ=Math.max(1.8,focus*.50/row);
      box(c,at(railZ,side*4.25),ly,1+focus/railZ*.09,1,"#dfb89a");
    }
  }
  for(const side of sides)for(let i=7;i>=0;i--) {
    const z=wrap(d,8)+i*8;
    if(z<1)continue;
    const f=focus/z,u=at(z,side*4.25),base=horizon+1.16*f;
    box(c,u,base-.76*f,Math.max(1,f*.12),.76*f,ink);
    box(c,u,base-.76*f,Math.max(1,f*.12),Math.max(1,.11*f),"#ffcc79");
  }
  // Sliding roadside silhouettes over the horizon of the convex glass.
  if(!s.inside)for(const side of sides)for(let i=4;i>=0;i--){
    const z=wrap(d,14)+i*14;
    if(z<3)continue;
    const f=focus/z,u=at(z,side*(coast?4.3:5.4)),base=horizon+1.16*f;
    if(u<x-4||u>x+w+4)continue;
    if(coast||s.area.kind==="city"){
      box(c,u,base-5*f,1,5*f,hills);
      box(c,u-(side>0?f:0),base-5*f,Math.max(1,f),1,dark>.45?"#ffd297":"#4d4b67");
    }else{
      for(let j=0;j<5;j++){
        const r=f*(.3+.29*j);
        box(c,u-r,base-(5-j*.86)*f,2*r,Math.ceil(f),hills);
      }
    }
  }
  // A vehicle travelling toward us now shows its tail lights. A vehicle
  // we overtook still faces the mirror and shows its headlights.
  for(const car of s.traffic||[]) {
    const z=d-car.d;
    if(z<1||z>68)continue;
    const f=focus/z, u=at(z,car.x), base=horizon+1.16*f;
    const r=Math.max(2,round(.88*f)), tall=car.type==="van"||car.type==="convoy";
    const height=round(f*(tall?1.87:1.44));
    const body=car.type==="taxi"?"#e3a455":car.type==="convoy"?"#76764d":"#c2b7b9";
    box(c,u-r,base-height*.63,2*r+1,height*.65,ink);
    box(c,u-r+1,base-height,2*r-1,height*.83,body);
    box(c,u-r+2,base-height+1,Math.max(1,2*r-3),height*.36,"#413955");
    box(c,u-r+1,base-height*.34,2*r-1,Math.max(1,height*.16),ink);
    if(r>4) {
      box(c,u-r+2,base-height+1,r,1,"#8fa5c4");
      box(c,u-r+1,base-height*.53,2*r-1,1,"#e3cdac");
      box(c,u-r*.33,base-height*.31,r*.66,Math.max(1,r*.31),"#ded8b3");
      box(c,u-r*.4,base-height*.13,r*.8,1,"#4a4657");
    }
    for(const side of [-1,1]) {
      const lamp=car.v<0?"#ff654a":"#fff5ae";
      box(c,u+side*r*.73-r*.18,base-height*.39,Math.max(1,r*.41),Math.max(1,r*.23),lamp);
      if(s.wet>.2)box(c,u+side*r*.76,base+1,1,f*.47,car.v<0?"#955758":"#ae967e");
    }
  }
}

let base;
export function drawSides(c,s){
  base??=trim();c.save();
  c.beginPath();c.moveTo(1015,0);c.lineTo(937,0);c.lineTo(837,224);c.lineTo(1015,275);c.closePath();
  c.save();c.clip();
  const y=round(275*s.windowOpen);
  box(c,835,y,180,275,"#38284429");
  line(c,831,y-8,1015,y+13,"#fcd4ac85",2);
  c.globalAlpha=.115;
  line(c,993,y-2,883,y+269,"#fff3ec18",6);
  line(c,974,y-2,865,y+269,"#fff3ec11",11);
  c.restore();
  c.save();c.beginPath();c.moveTo(-35,101);c.lineTo(142,230);c.lineTo(-35,272);c.clip();
  box(c,-35,101,185,171,"#38284425");line(c,0,250,82,162,"#ffefca13",5);c.restore();
  c.drawImage(base.out,-viewport.inset,0);c.globalAlpha=s.inside?.5:s.night*.38;
  c.drawImage(base.shadow,-viewport.inset,0);c.globalAlpha=1;
  mirrorShape(c,s,-1);mirrorShape(c,s,1);
  const py=s.locked?283:272;
  box(c,947,py,9,296-py,ink);box(c,948,py,6,4,rim);
  if(!s.locked)box(c,947,py+6,8,3,"#b13b42");
  if(s.windowOpen)line(c,924,390,928,392,"#78ddbd",2);
  c.restore();
}
