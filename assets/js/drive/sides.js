import { frame as viewport } from "./frame.js";
// The driver sees the near door at a steep angle and just the far corner of
// the opposite window. Their lower edges follow longitudinal cabin rails.
import { hash, wrap } from "./road.js";
import { box, line } from "./sky.js";
import { reflect } from "./reflection.js";
import { cabinShade, pillarPoint, project } from "./cabin.js";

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
  const strip=(z,a,b,tone)=>poly(tone,...project([.399,a,z*1.26]),...project([.399,b,z*1.26]),...project([.399,b,.542]),...project([.399,a,.542]));
  // Both A pillars have the same rake and depth in vehicle space. The far
  // one spans more of the image horizontally because the eye is on the right.
  function pillar(side) {
    const point=(top,t)=>pillarPoint(side,top,t);
    const band=(a,b,color)=>poly(color,...point(1,a),...point(0,a),...point(0,b),...point(1,b));
    band(0,1,ink);
    band(.09,.86,"#875f71");
    band(.15,.85,"#45384c");
    band(.22,.61,"#59465a");
    band(.64,.88,"#33293f");
    band(.07,.105,"#e1a282");
    band(.115,.132,"#a3767c");
    band(.22,.25,"#8b6571");band(.25,.32,"#71546a");
    band(.33,.42,"#644e61");band(.58,.61,"#7e5b6b");
    band(.76,.82,"#291e34");
    // The cloth grain and the piping follow the taper of each pillar.
    const [tx,ty]=point(1,.66), [bx,by]=point(0,.66);
    for(let i=0;i<44;i++) {
      const x=tx+(bx-tx)*i/44,y=ty+(by-ty)*i/44;
      line(c,x,y,x+(bx-tx)/92,y+(by-ty)/92,"#80606d");
    }
    for(let i=0;i<480;i++){
      const t=.16+hash(419*i+side)*.65, f=hash(651*i);
      const [x,y]=point(1,t),[u,v]=point(0,t);
      box(c,x+f*(u-x),y+f*(v-y),1,1,i%2?"#b3927a25":"#1d132b30");
    }
    // Moulded clips sit flush with the woven fabric on the lower third.
    const [a,b]=point(1,.435),[x,y]=point(0,.435);
    c.save();c.translate(round(x+(a-x)*.31),round(y+(b-y)*.31));
    c.rotate(Math.atan2(y-b,x-a));
    box(c,-7,-3,14,7,"#241e31");box(c,-8,-2,16,4,"#241e31");
    box(c,-6,-3,12,6,"#816073");box(c,-6,-2,12,5,"#584455");
    box(c,-5,-2,10,1,"#966d79");box(c,-4,2,8,1,"#473243");
    c.restore();
  }
  // The mirror sails belong to the doors. Seat both behind the A pillars
  // so the window edge, mirror stem and belt trim meet at a single corner.
  poly(ink,4,239,18,177,90,224,77,241);
  poly(navy,13,234,22,191,68,225);
  poly(ink,811,224,840,151,890,208,890,235);
  poly(navy,825,216,843,165,881,207,883,229);
  pillar(-1);pillar(1);
  // Passenger quarter light, mirror mount and the top seam of the door.
  // The rails converge on the same point as the lane markings.
  const rail=(a,b,color)=>poly(color,...project([-1.258,a,1.222]),...project([-1.258,b,1.222]),
    ...project([-1.258,b,.87]),...project([-1.258,a,.87]));
  poly(ink,-35,254,68,229,81,450,-35,450);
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
  // The passenger pull is behind the left edge of the driver's view.
  poly(ink,-35,366,0,354,1,369,-35,397);
  poly(edge,-35,369,-3,357,-3,361,-35,377);
  poly(vinyl,-35,380,-2,362,1,371,-35,392);
  poly(ink,819,215,893,225,1015,262,1015,450,893,450,848,324,819,258);
  poly(vinyl,843,219,917,238,1015,267,1015,450,944,450,842,301);
  poly("#645267",847,217,1015,265,1015,277,845,224);
  poly("#251f31",846,224,1015,278,1015,310,850,259);
  poly(ink,872,259,1015,312,1015,450,921,450,884,309);
  strip(.858,.217,.235,"#1d182a");
  strip(.86,.225,.231,"#9a7381");
  strip(.857,.232,.277,"#4a3b52");
  strip(.857,.234,.241,"#684d63");
  strip(.858,.241,.248,"#5b435a");
  strip(.86,.253,.266,"#302739");
  strip(.864,.268,.388,"#31263a");
  poly("#292236",840,248,864,260,889,302,927,450,839,450);
  poly("#49394e",851,262,867,269,881,306,858,291);
  poly("#181525",855,345,904,404,963,450,851,450);
  // Lacquered wood behind the handle continues the grain of the fascia.
  const veneer=(u,v)=>[879+u,257+u*.415+v*(.71+u*.002)];
  poly(ink,...veneer(0,-2),...veneer(136,-2),...veneer(136,16),...veneer(0,16));
  poly("#633840",...veneer(0,0),...veneer(136,0),...veneer(136,14),...veneer(0,14));
  for(let i=0;i<136;i++) {
    const grain=Math.cos(i*.102)+.48*Math.cos(i*.17);
    for(let j=2;j<13;j+=2)box(c,...veneer(i,j+grain),1,1,j%4?"#814747":"#4b2d3a");
    box(c,...veneer(i,0),1,1,"#ac776e");
    box(c,...veneer(i,2),1,1,"#c88b6f78");
    box(c,...veneer(i,12),1,2,"#382432");
    box(c,...veneer(i,15),1,1,"#907075");
    if(i>11&&i<43)box(c,...veneer(i,2),1,2,"#ffcca83c");
    if(i>61&&i<98)box(c,...veneer(i,14),1,1,"#e2af8c");
  }
  for(let j=0;j<8;j++)line(c,888,272+j,1014,328+j,"rgba(10,8,22,"+(.34-j*.04)+")",2);
  for(let i=0;i<27;i++){
    const x=884+i*5,y=280+i*2.21;
    line(c,x,y,x+4,y+2,"#1c1728",2);
    line(c,x+1,y,x+3,y+1,"#836072");
  }
  for(let i=0;i<890;i++) {
    const u=hash(431*i)*135;
    box(c,880+u,230+.44*u+hash(i*311)*69,1,1,i%2?"#0b0a2237":"#e4af9618");
  }
  // Tweeter at the base of the mirror mount.
  for(let y=-12;y<=12;y++){
    const dx=round(Math.sqrt(148-y*y)*.72);
    box(c,855-dx,208+y,2*dx+1,1,ink);
    if(dx>2)box(c,857-dx,208+y,2*dx-3,1,y%2?"#453848":navy);
    if(dx>3)for(let i=-dx+2;i<dx-1;i+=3)box(c,855+i+(y&1),208+y,1,1,"#0e0f1d");
    if(dx>1&&y<-3)box(c,855-dx,208+y,2,1,"#9a7580");
  }
  // Arcing door pull, diagonal trim and electric window rocker.
  poly("#0c0d1864",888,303,1008,372,1015,411,987,408,907,361);
  poly("#302337",886,302,1005,364,1013,400,894,343);
  poly(ink,889,304,1001,367,1011,408,907,343);
  poly("#564457",894,308,998,369,1006,398,909,339);
  poly(rubber,900,316,996,370,1001,388,910,337);
  // The bright strip is the crowned metal edge of the pull. Its return
  // curves back into the door card at the pivot beside the driver.
  poly("#100e1a",906,324,973,360,991,371,991,383,980,379,910,337);
  poly("#695969",907,323,917,326,975,360,985,371,986,376,972,373,911,333);
  poly("#ab8990",908,324,917,327,975,361,983,371,973,368,912,331);
  poly("#d7b3a2",909,325,918,328,975,362,979,368,970,364,913,330);
  line(c,911,326,975,365,"#efc6a9",2);
  line(c,911,333,970,369,"#645563");
  line(c,916,335,970,367,"#a78388");
  line(c,919,333,974,365,"#745868");
  line(c,929,338,948,349,"#ffead1",2);
  line(c,914,327,934,339,"#fff1d1");
  line(c,973,361,983,372,"#f0b28d");
  line(c,987,369,991,382,"#493a4b",2);
  box(c,988,375,3,3,ink);box(c,988,375,2,1,"#88727d");
  line(c,904,341,999,397,"#8c5a56",2);
  poly(ink,915,352,1015,403,1015,450,906,450,896,386);
  poly("#5d4b60",913,358,1015,408,1015,450,911,450,899,389);
  poly("#2f2839",913,361,1015,412,1015,450,911,450,901,390);
  line(c,915,359,1014,410,"#9e7f81");line(c,917,364,1014,413,"#69515e",2);
  for(const [x,y] of [[919,377],[944,389],[970,402]]){
    poly(ink,x,y,x+24,y+14,x+18,y+30,x-7,y+17);
    line(c,x-5,y+18,x+15,y+28,"#5b475d");
  }
  // Finger recess, door-card stitching and the lower speaker grille.
  for(let i=0;i<20;i++){
    const x=915+i*5,y=364+i*2.55;
    line(c,x,y,x+3,y+1.5,"#0f0d21",2);
    line(c,x,y,x+2,y+1,"#8b6970");
  }
  for(let i=0;i<430;i++){
    const x=920+hash(i*571)*96,y=352+(x-916)*.51+hash(i*481)*66;
    box(c,x,y,1,1,i%2?"#15132451":"#9874811e");
  }
  poly("#0a0b19",857,350,883,374,923,435,923,449,887,429);
  for(let i=0;i<10;i++){
    const x=869+i*4,y=371+i*6;
    line(c,x,y,x+4,y+14,"#392e42",2);
    line(c,x+1,y,x+5,y+12,"#20192a");
  }
  // Very shallow roof liner frames the top without a second UI border.
  poly(ink,-35,0,1015,0,1015,11,783,3,245,2,-35,15);
  const shadow=document.createElement("canvas");shadow.width=out.width;shadow.height=out.height;
  const mask=shadow.getContext("2d");mask.drawImage(out,0,0);mask.globalCompositeOperation="source-in";
  box(mask,0,0,out.width,out.height,"#09091c");
  // A warm sliver of light on the pillar, varnish and chrome. Mask it to
  // the exact door trim once so it cannot travel onto the glass or mirror.
  const glow=document.createElement("canvas");glow.width=231;glow.height=450;
  const shine=glow.getContext("2d");
  shine.drawImage(out,-784-viewport.inset,0);
  shine.globalCompositeOperation="source-in";
  const band=shine.createLinearGradient(0,0,218,86);
  for(const [p,a] of [[0,.04],[.24,.23],[.49,.04],[.75,.19],[1,.015]])
    band.addColorStop(p,"rgba(255,144,75,"+a+")");
  shine.fillStyle=band;shine.fillRect(0,0,231,450);
  shine.globalCompositeOperation="source-atop";
  line(shine,103,230,230,270,"#ffd39166",3);
  line(shine,129,327,191,364,"#ffd195bd",4);
  line(shine,101,260,223,311,"#ffc68777",2);
  return {out,shadow,glow};
}
// The two mirrors are seen from quite different angles. The near shell
// is larger in the frame, while the far one shows more of the hinge.
const mirrors=[
  {
    dir:-1, x:18, y:192, w:65, h:42, horizon:208, focus:70, vp:57,
    shell:"M19 207 Q20 193 31 192 Q49 190 66 194 Q80 198 83 211 L83 223 Q82 231 74 233 Q50 234 29 228 Q17 225 19 207Z",
    glass:"M23 207 Q24 196 32 196 Q47 194 63 198 Q73 201 74 211 L74 224 Q73 229 66 229 Q48 229 30 225 Q22 223 23 207Z",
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

// Beads stay on a particular pane. Most cling to it, with a few larger
// drops running under gravity. There is no sideways drift across the trim.
function beads(c,s,x,y,w,h,count,seed) {
  const amount=s.rain+.22*s.snow;
  if(amount<.02)return;
  const shade=cabinShade(s), t=s.reducedMotion?0:s.time;
  const glint=s.shadeTunnel>.65?"#ffdab389":s.night>.45?"#aebceb9c":"#fffee5c9";
  c.globalAlpha=(1-.47*shade)*Math.min(1,amount*2);
  for(let i=0;i<amount*count;i++) {
    const k=seed+i*41, large=i%5===0;
    const speed=large?.9+hash(k+2)*3:.12*hash(k+1);
    const u=x+hash(k)*w,v=y+wrap(hash(k+23)*h+t*speed,h);
    if(large) {
      box(c,u,v-4,1,5,"#ded4dd37");box(c,u-1,v+1,3,2,"#16173270");
      box(c,u,v+2,1,1,"#cfccd578");
    }else box(c,u,v,2,2,"#25233f79");
    box(c,u,v,1,1,glint);
  }
  c.globalAlpha=1;
}

function mirrorShape(c,s,dir,scene) {
  const m=mirrors[dir>0?1:0];
  m.frame??=mirrorShell(m);
  c.drawImage(m.frame,m.x-48,m.y-4);
  c.save();
  c.clip(m.aperture);
  reflect(c,s,m,scene);
  // The inside edge of the glass catches the rear window and belt moulding.
  c.fillStyle="#282337";c.fill(m.body);
  c.strokeStyle="#876a7b";c.lineWidth=2;c.stroke(m.body);
  c.strokeStyle="#413549";c.lineWidth=m.dir>0?5:3;c.stroke(m.belt);
  c.strokeStyle="#c99c8a";c.lineWidth=1;c.stroke(m.belt);
  line(c,m.x+m.w*.58,m.y,m.x+m.w*.31,m.y+m.h,"#fff8df18",3);
  line(c,m.x+m.w*.65,m.y,m.x+m.w*.38,m.y+m.h,"#fff8df1c");
  // Haze and precipitation in the reflected world are depth sorted.
  // These droplets and the thin rime sit on the exterior mirror itself.
  beads(c,s,m.x,m.y,m.w,m.h,m.w*.33,dir>0?683:112);
  if(s.snow>.1) {
    c.globalAlpha=s.snow*.5;
    c.strokeStyle="#e8eef6";c.lineWidth=2.5;c.stroke(m.aperture);
    c.strokeStyle="#8f90bc";c.lineWidth=1;c.stroke(m.aperture);
    c.globalAlpha=1;
  }
  c.restore();
  if((s.hazard||s.indicator===dir)&&s.time%1<.55) {
    c.strokeStyle="#ee823738";c.lineWidth=6;c.stroke(m.lamp);
    c.strokeStyle="#ffba51";c.lineWidth=2;c.stroke(m.lamp);
  }
}

// Glass is between the eye and the outside mirror. Its tint, upper edge
// and beads travel together until they disappear under the belt moulding.
function driverWindow(c,s) {
  if(s.windowOpen>=1)return;
  const y=round(298*s.windowOpen)-24;
  c.save();
  c.beginPath();
  c.moveTo(1015,0);c.lineTo(...pillarPoint(1,true,1));
  c.lineTo(847,151);c.lineTo(890,207);c.lineTo(890,224);c.lineTo(1015,262);
  c.closePath();c.clip();
  c.beginPath();c.moveTo(831,y-8);c.lineTo(1015,y+13);
  c.lineTo(1015,270);c.lineTo(831,270);c.closePath();c.clip();
  box(c,831,y-8,185,288,"#38284423");
  line(c,831,y-8,1015,y+13,"#fcd4ac9b",2);
  line(c,831,y-6,1015,y+15,"#462a4857");
  line(c,993,y-2,883,y+269,"#fff3ec0b",6);
  line(c,974,y-2,865,y+269,"#fff3ec07",11);
  const mist=(s.snow*.21+s.rain*.13)*(s.ac?.13:1)*(1-s.fan/3);
  if(mist>.005)for(let i=0;i<3;i++){
    c.globalAlpha=mist*(i+1)/5;
    box(c,831,y+171+i*29,185,107-i*29,"#bbc3de");
  }
  c.globalAlpha=1;
  beads(c,s,851,y,163,280,78,5147);
  c.restore();
}

function doorHardware(c,s) {
  const py=s.locked?283:272;
  line(c,942,293,958,299,"#34233b",3);
  line(c,942,293,958,299,"#7b5c6a");
  box(c,945,294,13,4,ink);box(c,947,py,9,296-py,ink);
  box(c,948,py,6,4,rim);box(c,948,py,5,1,"#edd1b4");
  box(c,948,py+5,2,291-py,"#554354");
  if(!s.locked)box(c,947,py+6,8,3,"#cf4948");
  const tilt=Math.sign(s.windowTarget-s.windowOpen);
  for(const [x,y] of [[919,377],[944,389],[970,402]]) {
    const active=x===919,press=active?tilt*3:0;
    line(c,x-1,y+8,x+15,y+17,"#181424",7);
    line(c,x-2,y+7+press,x+14,y+16+press,active?"#594b62":"#40374e",6);
    line(c,x-1,y+6+press,x+16,y+15+press,edge,2);
    line(c,x,y+6+press,x+15,y+14+press,"#b69991");
    line(c,x+18,y+15+press,x+15,y+24+press,"#171421",2);
    line(c,x-3,y+9+press,x-4,y+15+press,"#846979");
    const lamp=active&&s.windowOpen?"#78ddbd":s.lights?"#ce9d76":"#a89091",top=y+11+press;
    line(c,x+2,top,x+9,top+3,lamp);
    line(c,x+2,top,x+1,top+3,lamp);line(c,x+9,top+3,x+8,top+6,lamp);
    line(c,x+1,top+3,x+8,top+6,lamp);
  }
}

export function doorControl(x,y) {
  if(x>=932&&x<=975&&y>=259&&y<=305)return "lock";
  // Follow the diagonal handle, including the end nearest the driver.
  if(x>=879&&x<=1011&&Math.abs(y-326-(x-911)*.59)<20)return "door";
  if(x>=898&&x<=1013&&Math.abs(y-390-(x-924)*.51)<24)return "window";
  return null;
}

let base;
export function drawSides(c,s,scene,exposure){
  base??=trim();c.save();
  c.save();c.beginPath();c.moveTo(...pillarPoint(-1,true,.6));c.lineTo(...pillarPoint(-1,false,.6));c.lineTo(-35,251);c.clip();
  box(c,-35,101,185,171,"#38284425");line(c,-35,250,15,184,"#ffefca13",5);c.restore();
  c.drawImage(base.out,-viewport.inset,0);c.globalAlpha=cabinShade(s)*.5;
  c.drawImage(base.shadow,-viewport.inset,0);c.globalAlpha=1;
  if(exposure){
    const {warm,lamp,right}=exposure;
    const intensity=warm*(.48+.45*right)+lamp*.9;
    if(intensity>.01){
      c.globalAlpha=intensity;
      c.drawImage(base.glow,784,0);
      c.globalAlpha=1;
    }
  }
  c.save();c.translate(-49,-4);c.scale(.96,.96);mirrorShape(c,s,-1,scene);c.restore();
  c.save();c.translate(0,11);mirrorShape(c,s,1,scene);c.restore();
  driverWindow(c,s);doorHardware(c,s);
  c.restore();
}
