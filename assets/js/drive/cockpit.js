import { hash, wrap } from "./road.js";
import { light } from "./light.js";
import {position} from "./gearbox.js";
import { cabinShade, consoleFace, consolePoint, drawBody, inGlovebox, rearFace, charmMount, wheel as rimPosition, lever } from "./cabin.js";
import { bladePositions } from "./wipers.js";
import { rearScene, reflect } from "./reflection.js";
import { doorControl, drawSides } from "./sides.js";
import { dialFace, wheelLeather, upholstery } from "./upholstery.js";
import { roadLight } from "./lighting.js";

const ink = "#0c0c1a", rubber = "#1b1929", navy = "#29263a", edge = "#61516a";
const mauve = "#ad7c87", silver = "#ccc0b6", gold = "#ffb665", mint = "#77ffcc";
const tau = Math.PI * 2;
const letters = {
  A:"25755",B:"65656",C:"34443",D:"65556",E:"74647",F:"74644",G:"34553",
  H:"55755",I:"72227",J:"11152",K:"55655",L:"44447",M:"57755",N:"57555",
  O:"25552",P:"65644",Q:"25573",R:"65655",S:"34216",T:"72222",U:"55557",
  V:"55552",W:"55775",X:"55255",Y:"55222",Z:"71247",0:"75557",1:"26227",
  2:"71747",3:"71717",4:"55711",5:"74617",6:"64757",7:"71122",8:"75757",
  9:"75713",":":"02020",".":"00002","-":"00700","+":"02720","/":"11244",
  "<":"12421",">":"42124","!":"22202","|":"22222","%":"51245","'":"22000",
  "&":"24253","?":"71202"
};

let ctx;
function box(x,y,w,h,c) {
  ctx.fillStyle=c;
  ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));
}
function label(str,x,y,c,scale=1,center=false) {
  str=String(str).toUpperCase();
  if(center) x-=Math.floor(((str.length*4-1)*scale)/2);
  for(const ch of str) {
    const glyph=letters[ch];
    if(glyph) for(let row=0;row<5;row++) {
      for(let i=0;i<3;i++) if(glyph[row] & (4>>i)) box(x+i*scale,y+row*scale,scale,scale,c);
    }
    x+=4*scale;
  }
}
function line(x,y,u,v,c,w=1) {
  const n=Math.max(1,Math.ceil(Math.max(Math.abs(x-u),Math.abs(y-v))));
  for(let i=0;i<=n;i++) box(x+(u-x)*i/n,y+(v-y)*i/n,w,w,c);
}
function oval(x,y,rx,ry,c) {
  for(let j=-ry;j<=ry;j++) {
    const dx=Math.round(rx*Math.sqrt(1-j*j/((ry+.3)*(ry+.3))));
    box(x-dx,y+j,dx*2+1,1,c);
  }
}
function disc(x,y,r,c) { oval(x,y,r,r,c); }
function poly(c,...p) {
  let min=p[1],max=p[1];
  for(let i=3;i<p.length;i+=2) {min=Math.min(min,p[i]);max=Math.max(max,p[i]);}
  for(let y=Math.ceil(min);y<max;y++) {
    const xs=[];
    for(let i=0;i<p.length;i+=2) {
      const k=(i+2)%p.length;
      if((p[i+1]>y)!==(p[k+1]>y))
        xs.push(Math.round(p[i]+(y-p[i+1])*(p[k]-p[i])/(p[k+1]-p[i+1])));
    }
    xs.sort((a,b)=>a-b);
    for(let i=0;i<xs.length;i+=2) box(xs[i],y,xs[i+1]-xs[i],1,c);
  }
}
function key(x,y,w,h,face=navy,light=edge) {
  box(x-1,y-1,w+2,h+3,ink);
  box(x,y,w,h,face);
  box(x,y,w,1,light); box(x,y,1,h,light);
  box(x+w-1,y,1,h,rubber); box(x,y+h-1,w,1,rubber);
  if(h>=10){
    box(x+1,y+1,w-2,2,"#bea9b128");
    box(x+2,y+1,(w-4)*.52,1,"#f7d4ab24");
    box(x+1,y+h-3,w-2,2,"#0c081b5e");
    box(x+w-2,y+2,1,h-4,"#0a0a193f");
  }
}
function knob(x,y,r) {
  disc(x,y+2,r+2,ink); disc(x,y,r+1,"#46394e"); disc(x,y,r,"#a2878a");
  disc(x,y+1,r,"#393143"); disc(x,y+2,r-2,ink);
  disc(x,y,r-2,edge); disc(x,y+1,r-2,navy); disc(x,y,r-4,rubber);
  // Shallow flutes cut into the rubber ring, polished along its top.
  for(let k=0;k<21;k++) {
    const a=k*tau/21, u=Math.cos(a),v=Math.sin(a);
    box(x+u*(r-1),y+v*(r-1),1,2,k>=12&&k<=16?"#c8a594":"#171220");
    box(x+u*(r-3),y+v*(r-3),1,1,k>10?"#6c5467":"#1a1424");
  }
  box(x-r+2,y-5,2,2,"#ffe2c4");
  box(x+r,y-1,1,4,"#976f77");
}
// The console recedes towards the passenger side of the dashboard.
// Two horizontal register vents and their central hazard switch sit above
// the CD deck in the same molded fascia as the climate controls.
function centerStack() {
  poly(ink,42,360,46,233,54,220,70,208,87,205,214,205,232,209,245,221,251,235,251,360);
  poly("#946878",44,360,48,233,55,221,71,209,88,206,213,206,232,210,244,222,250,236,250,360);
  poly("#503e54",44,360,49,233,57,222,72,211,91,208,210,208,230,212,243,223,249,236,248,360);
  poly("#332b3e",47,360,50,234,60,223,73,214,87,211,217,211,232,217,246,233,246,360);
  poly("#282536",51,360,52,236,64,219,77,213,218,213,232,219,242,232,243,360);
  for(let i=0;i<990;i++) {
    const x=57+hash(i*102)*182,y=218+hash(i*13)*140;
    box(x,y,1,1,i%3?"#100b2025":"#ffccb11b");
  }
  for(const x of [64,165]) {
    const w=71;
    box(x-1,214,w+2,21,"#6a5466");box(x-1,213,w+2,21,"#191827");
    box(x,214,w,19,ink);
    for(let i=0;i<4;i++) {
      box(x+1,216+i*4,w-2,2,"#302a3e");
      box(x+1,216+i*4,w-2,1,"#655264");
      box(x+2,216+i*4,w*.33,1,"#997883");
      box(x+41,216+i*4,w*.39,1,"#53475a");
    }
    for(let j=1;j<4;j++)box(x+j*18,214,1,18,"#181726");
    key(x+29,221,14,4,"#453d4f","#a37e83");
    box(x+30,222,12,1,"#88717a");
    for(let j=31;j<42;j+=3)box(x+j,221,1,4,"#302539");
  }
  key(139,214,21,19,"#682a39","#ae5356");
  box(140,216,19,13,"#883141");
  box(144,230,11,1,"#4e2234");
  // Satin bezel around the stereo and a recessed brushed-metal CD slot.
  box(56,237,186,73,"#0d101d");box(57,238,184,71,"#584b61");
  box(58,239,182,68,"#302f41");box(60,241,178,12,"#221f2e");
  box(80,245,120,5,ink);box(80,250,120,1,"#665365");
  for(let k=0;k<32;k++)box(83+hash(23*k)*91,251+hash(91*k)*2,1+hash(k)*25,1,k%2?"#a577842e":"#10111f34");
  box(84,244,36,1,"#866e72");box(193,245,6,1,"#ae8f80");
  key(202,241,34,11,"#383244","#776373");
  box(87,246,101,1,"#2b2538");
  box(62,253,176,34,ink);
  knob(80,270,13);
  for(let k=0;k<20;k++) {
    const a=k*.24-3.8;
    box(80+12*Math.cos(a),270+12*Math.sin(a),1,1,"#5b5364");
  }
  // The dark green filter runs to the edge of the raised transport keys.
  box(97,253,139,34,"#566072");box(98,254,137,32,"#06161f");
  box(99,255,135,30,"#10282e");box(100,256,133,10,"#16373c");
  box(100,256,133,1,"#305054");box(100,284,133,1,"#355656");
  for(let k=0;k<26;k+=3)box(100,257+k,133,1,"#050e1e31");
  // Each pair sits in a separate well, with a tactile gap between groups.
  for(const [x,w,face,rim] of [[65,22,navy,edge],[115,32,"#293541","#68888a"],[185,25,"#39303c","#987171"]]){
    box(x-2,287,w*2+5,15,ink);
    key(x,288,w,13,face,rim);key(x+w+1,288,w,13,face,rim);
  }
  box(64,302,172,6,"#1b1a29");
  for(const x of [60,238])for(const y of [241,304]){
    disc(x,y,2,ink);disc(x,y,1,"#786777");box(x-1,y,3,1,"#261f32");
  }
  for(let i=0;i<8;i++)box(61+i*21,309,14,1,i%3?"#574453":"#7d6269");

  box(58,313,182,1,"#705568");box(58,314,182,2,"#141422");
  box(59,317,181,37,"#342e40");box(59,354,181,1,"#171726");
  for(const x of [82,121]) {
    disc(x,334,17,"#201d2c");disc(x,334,16,ink);
    knob(x,334,12);
    for(let i=0;i<=16;i++) {
      const a=i*.28-3.82;
      const c=x===82?(i<8?"#65afda":"#e86a56"):silver;
      box(x+15*Math.cos(a),334+15*Math.sin(a),x===82?3:1,2,c);
    }
    for(let j=-3;j<=3;j++)box(x+j*2,346,1,2,"#382939");
  }
  key(147,321,32,25);
  for(let i=0;i<3;i++)box(152,341+i*2,22,1,"#46374c");
  box(141,318,1,32,"#564056");box(185,318,1,32,"#191929");
}
function accessories(s) {
  const hazard=s.hazard&&s.time%1<.55;
  if(hazard)box(140,216,19,13,"#db443a");
  poly(hazard?"#fffcb6":"#ffc5a2",149,217,156,228,142,228);
  poly("#963541",149,220,153,227,145,227);
  box(149,223,1,3,"#ffdbb0");
  for(const [x,angle,on] of [[82,s.ac ? .95 : -.95,s.ac],[121,-1.55+(s.fan||0)*1.04,s.fan]]) {
    line(x+7*Math.sin(angle),334-7*Math.cos(angle),x+10*Math.sin(angle),334-10*Math.cos(angle),on?mint:silver,2);
    box(x-2,339,5,2,on?mint:edge);
  }
  box(153,326,8,3,s.auto?mint:ink);box(167,326,8,3,s.auto?ink:gold);
}

function ignition(s) {
  const crank=s.startAge>=0?Math.max(0,1-s.startAge/.42):0;
  const angle=s.running?-.42-.38*crank:.3;
  // The illuminated barrel stays fixed; only the key turns to START.
  disc(580,340,16,"#06071487");
  disc(579,338,14,ink);disc(579,338,12,"#705971");disc(579,338,10,"#44374a");
  disc(579,338,8,"#99828a");disc(579,338,7,"#292338");
  for(let j=0;j<6;j++){
    const a=3.19+j*.45;
    box(579+Math.cos(a)*12,338+Math.sin(a)*12,1,1,"#d7ad96");
  }
  line(575,328,581,327,s.running?mint:gold,2);box(584,328,2,2,"#eddac4");
  ctx.save();ctx.translate(579,338);ctx.rotate(angle);
  box(-7,-1,13,3,ink);box(-2,0,14,2,silver);
  key(6,-5,16,11);box(15,0,4,3,ink);
  ctx.restore();
  // The ring pivots freely in the eye of the key.
  ctx.save();ctx.translate(579+17*Math.cos(angle),338+17*Math.sin(angle));
  ctx.rotate(-s.swing*.62);
  oval(1,7,6,8,"#a18a88");oval(1,7,5,7,"#1a1929");
  line(-3,2,1,0,"#f2c499");line(6,8,3,14,silver);
  poly("#4a2130",-4,13,4,9,8,13,11,32,-5,32);
  poly("#9c383d",-3,13,4,10,7,14,9,30,-3,30);
  line(-3,13,3,10,"#f58958");line(-3,14,-3,26,"#d56049");
  line(1,8,2,15,silver);box(1,14,3,2,ink);
  // Worn brass rivet and stamped key number.
  box(2,14,1,1,gold);label("07",0,20,"#ffc282");
  line(-2,28,7,28,"#752c39");
  ctx.restore();
}

// Wide, shallow instrument hood, with the glass several centimetres back
// from the rolled lip. Both shoulders flare out towards the steering column.
function binnacle() {
  const shell=(inset,top,base,color)=>{
    const left=293+inset,right=569-inset;
    poly(color,
      left,base-9, left+6,top+42, left+16,top+22, left+31,top+9,
      left+47,top+3, 377,top, 485,top, right-47,top+3,
      right-31,top+9, right-16,top+22, right-6,top+42,
      right,base-9, right-9,base, left+9,base);
  };
  shell(0,204,317,ink);
  shell(2,205,316,"#be8f86");
  shell(3,207,315,"#775565");
  shell(6,209,314,"#503f52");
  shell(8,211,312,"#342b3e");
  shell(11,214,311,"#1c1b2c");
  shell(14,215,308,"#635164");
  shell(16,217,307,"#151320");
  shell(19,220,304,"#090b14");
  shell(24,225,301,"#191b25");
  shell(26,230,300,"#12141e");
  for(let i=0;i<390;i++) {
    const x=342+hash(137*i)*178,y=206+hash(593*i)*9;
    box(x,y,1+hash(i),1,i%3?"#110f232e":"#f0b28c21");
  }
  // Low return ledge and an angled reflection on either side of the glass.
  box(335,299,192,2,"#453b49");
  box(329,302,204,3,"#201b2b");
  for(const dir of [-1,1]) {
    ctx.save();ctx.translate(431,0);ctx.scale(dir,1);
    poly("#574554",79,226,94,234,113,266,107,267,92,242);
    poly("#392e40",59,217,94,220,107,231,95,225,77,221);
    line(75,207,90,210,"#ad7b78");
    line(91,210,102,214,"#916875");
    ctx.restore();
  }
}

// Main gauges have independent ranges and printed faces. The speedometer is
// larger and the RPM scale has a red sector starting at 6,400.
const mainY=263;
const revX=391, speedX=466;
const tempX=341, fuelX=520;
const gaugeAngle=v=>Math.PI*(5/6+4/3*v);
// Condensed screen-print numerals. The narrow one leaves enough room
// between 100 and 120 for an unbroken minor tick on the high side.
const numerals=["699996","262227","69124f","e1611e","3599f1","f8e196","68e996","f11244","696996","699716"];
function dialNumber(value,x,y,color){
  const digits=String(value);
  const width=digits.length*5-1-Number(digits[0]==="1");
  x=Math.round(x)-Math.floor(width/2);
  for(const ch of digits){
    const w=ch==="1"?3:4;
    for(let j=0;j<6;j++){
      const bits=parseInt(numerals[ch][j],16);
      for(let i=0;i<w;i++)if(bits&(1<<(w-i-1)))box(x+i,y+j,1,1,color);
    }
    x+=w+1;
  }
}
// Optical alignment of the wider three-digit speed labels at the top and
// right of the arc. Tick marks still follow the linear mechanical scale.
const speedLabels=[
  [-20,8],[-23,1],[-21,-8],[-15,-16],[-7,-23],
  [7,-23],[15,-16],[18,-8],[20,1],[19,10]
];
function scales(lit) {
  const white=lit?"#ffcb81":"#fff4dd", half=lit?"#d88945":"#abb4ca";
  for(const x of [revX,speedX]) {
    const tach=x===revX, radius=tach?34:37;
    dialFace(ctx,x,mainY,radius,lit);
    const count=tach?40:36,major=tach?5:4;
    for(let k=0;k<=count;k++) {
      const a=gaugeAngle(k/count),u=Math.cos(a),v=Math.sin(a);
      const red=tach&&k>=32;
      const color=red?"#ff5e46":k%major?half:white;
      const r=radius-(k%major?6:8);
      if(lit&&k%major===0)disc(x+u*(radius-6),mainY+v*(radius-6),5,red?"#ff41121b":"#ffac501e");
      line(x+u*r,mainY+v*r,x+u*(radius-4),mainY+v*(radius-4),color);
      if(k%major===0) {
        const i=k/major;
        const [lx,ly]=tach ? [u*20,i===0?7:v*20] : speedLabels[i];
        dialNumber(tach?i:i*20,x+lx,mainY-3+ly,color);
      }
      if(red&&k<count) {
        for(let j=0;j<5;j++) {
          const t=a+j*.022;
          line(x+Math.cos(t)*27,mainY+Math.sin(t)*27,x+Math.cos(t)*30,mainY+Math.sin(t)*30,j===0?"#ffad6a":"#d34a3a");
        }
      }
    }
    label(tach?"X1000":"KM/H",x,mainY+7,half,1,true);
  }
  // Odometer above a four-drum trip meter, with a physical reset pin.
  box(revX-14,277,29,9,"#57505a");box(revX-14,277,29,8,"#030608");
  box(revX-9,286,19,8,"#030608");box(revX+4,287,5,6,lit?"#eb955e":"#e3d3bb");
  for(let i=0;i<6;i++) {
    box(revX-12+i*4,278,3,7,lit?"#392522":"#211e26");
    box(revX-12+i*4,278,3,2,"#cba87716");
  }
  box(revX-8,286,12,1,"#403234");
  // Outside air temperature on a small greygreen negative LCD.
  box(speedX-14,278,29,14,"#08070d");
  box(speedX-13,279,27,11,lit?"#533025":"#87907a");
  box(speedX-13,279,27,1,lit?"#401f1b":"#576654");
  box(speedX-13,289,27,1,lit?"#8a5030":"#625c57");
  box(speedX-13,291,27,1,lit?"#693c2b":"#36363e");
  for(const x of [fuelX,tempX]) {
    const fuel=x===fuelX;
    dialFace(ctx,x,272,14,lit);
    for(let i=0;i<=6;i++) {
      const a=3.76+i*.318, u=Math.cos(a), v=Math.sin(a);
      const r=i%3?12:10;
      line(x+r*u,276+r*v,x+14*u,276+14*v,(!fuel&&i===6)||(fuel&&i===0)?"#fe4a3e":white);
    }
    label(fuel?"E":"C",x-11,272,white);
    label(fuel?"F":"H",x+9,272,white);
  }
}
function needle(x,y,a,length,lit) {
  const cx=Math.cos(a), cy=Math.sin(a), u=x+cx*length,v=y+cy*length;
  const big=length>16;
  if(big) {
    line(x,y+2,u+1,v+2,"#04050bcc",2);
    if(lit)line(x+cx*5-1,y+cy*5-1,u-1,v-1,"#ff612a32",3);
    line(x,y+1,x+cx*16,y+cy*16+1,"#05060c",2);
    line(x-cx*5,y-cy*5,x+cx*16,y+cy*16,"#d6422b",2);
    line(x+cx*15,y+cy*15,u,v,lit?"#ff9271":"#fa5947");
    line(x,y,x+cx*15,y+cy*15,lit?"#ffd299":"#ff946d");
    line(x+cx*16,y+cy*16,u,v,lit?"#ffbc77":"#ff6946");
    box(u,v,1,1,lit?"#ffeeb9":"#ff9673");
    disc(x,y+2,4,"#060610");disc(x,y,4,"#11101a");
    disc(x,y,3,lit?"#ac6541":"#978584");disc(x,y+1,3,rubber);
    box(x-2,y-2,3,1,lit?"#ffca7c":"#ddc0a9");
    box(x-1,y-1,3,2,"#514352");box(x-1,y+1,3,1,"#2a2335");
  } else {
    line(x+1,y+1,u+1,v+1,"#0c0912");line(x,y,u,v,lit?"#ffaf67":"#fc694a");
    disc(x,y,1,"#a58978");
  }
}
function warn(x,y,color,rows) {
  const size=rows[0].length;
  if(color)oval(x,y,8,6,color+"19");
  for(let j=0;j<rows.length;j++) for(let i=0;i<size;i++) if(+rows[j][i])
    box(x+i-(size>>1),y+j-(rows.length>>1),1,1,color||"#2d2630");
}
const battery=["011000110","111111111","100000101","111101111","100000101","111111111"];
const oil=["00011000000","11111110010","10111111100","01111110001","00111100001"];
const engine=["001110000","000100000","011111001","110001111","110000011","011111110"];
const pump=["11111010","10001001","10001001","11111101","11111101","11111010","11111000"];
const thermometer=["0001000","0001100","0001000","0001100","0011100","1100011","0011100"];
// The least significant drum rolls first. Carry through consecutive nines
// during the last few metres, without moving the stamped frame.
function drums(value,count,x,y,color,trip=false) {
  let number=Math.floor(value);
  let roll=Math.max(0,Math.round((value-number-.93)*100));
  if(roll){ctx.save();ctx.beginPath();ctx.rect(x,y-1,count*4,7);ctx.clip();}
  const clipped=!!roll;
  for(let i=count-1;i>=0;i--){
    const digit=number%10,tone=trip&&i===count-1?ink:color;
    label(digit,x+i*4,y-roll,tone);
    if(roll)label((digit+1)%10,x+i*4,y+7-roll,tone);
    if(digit!==9)roll=0;
    number=Math.floor(number/10);
  }
  if(clipped)ctx.restore();
}

function instruments(s,outside) {
  const lit=s.lights, temp=s.temp??.23, fuel=s.fuel??.92;
  const age=s.startAge??-1;
  const testing=age>=0&&age<1.2;
  const sweep=testing?Math.sin(Math.PI*age/1.2)**2:0;
  const white=lit?"#ffba6c":"#e5dece";
  ctx.drawImage(lit?layers.lit:layers.unlit,291,203);

  // The permanent meter counts whole kilometres. The trip drums resolve
  // tenths and may be reset independently.
  const travelled=Math.abs(s.travelled??s.distance);
  drums(travelled/1000,6,revX-12,279,white);
  drums(Math.abs(s.trip??travelled)/100,4,revX-8,287,white,true);
  disc(409,292,4,"#090b10");line(408,292,411,289,"#77717a",2);
  disc(411,289,3,"#776570");disc(411,290,3,"#221f31");box(409,288,4,1,"#a48a83");

  const lcd=lit?"#ffce7b":"#101519";
  const degrees=Math.round(s.outsideTemp??18);
  label(degrees,speedX+2-String(degrees).length*4,282,lcd);
  box(speedX+3,282,3,3,lcd);box(speedX+4,283,1,1,lit?"#533025":"#87907a");
  label("C",speedX+7,282,lcd);

  // Keep the turn telltales in the upper bridge between the two large dials.
  for(const [cx,d] of [[416,-1],[440,1]]) {
    const on=(s.hazard||s.indicator===d)&&s.time%1<.55;
    if(on)oval(cx,229,7,5,"#33ff7045");
    const col=on?"#64ff87":"#213130";
    box(cx-3,228,7,3,col);poly(col,cx+d*5,229,cx,225,cx,234);
  }
  lampSymbol(428,229,s.lights?"#83e9a7":"#212835");
  label(s.auto?"AT":"MT",421,236,lit?"#c78764":"#b8a9a3");
  label(s.gear<0?"R":(s.gear||"N"),431,236,s.gear<0?"#ff6952":mint);
  const rev=Math.min(1,s.rpm/8000),speed=Math.min(1,Math.abs(s.speed)/180);
  needle(revX,mainY,gaugeAngle(rev+(1-rev)*sweep),29,lit);
  needle(speedX,mainY,gaugeAngle(speed+(1-speed)*sweep),32,lit);
  needle(tempX,276,3.76+1.908*temp,11,lit);
  needle(fuelX,276,3.76+1.908*fuel,11,lit);
  warn(tempX,280,temp>.88?"#fe4236":white,thermometer);
  warn(fuelX,280,fuel<.15?"#ff5436":white,pump);
  const red="#ff452f";
  warn(351,292,(!s.running||testing||s.rpm<435)&&red,battery);
  warn(366,292,(!s.running||testing||s.rpm<380)&&red,oil);
  warn(497,292,(!s.running||testing||temp>.93)&&"#ffb83f",engine);
  const brake=s.brake||testing?red:"#2a2129";
  disc(511,292,4,brake);disc(511,292,3,ink);label("!",511,290,brake,1,true);
  for(const side of [-1,1])box(511+6*side,290,1,5,brake);

  // Subtle, off-axis reflection on the glass protecting the four dials.
  ctx.save();
  ctx.translate(Math.round(5*(s.yaw||0)+s.steer*3),0);
  ctx.globalAlpha=1-cabinShade(s)*.82;
  poly("#c3cbe118",341,270,361,242,391,230,450,228,478,231,502,246,516,265,477,249,407,242);
  poly("#ebd7bd13",375,287,406,231,419,231,386,292);
  poly("#ffecb010",390,292,422,231,425,232,394,294);
  ctx.restore();
  // Two fine amber streaks move across the upper lip of the instrument
  // glass, well clear of the odometer and needles.
  if(outside.lamp>.01){
    const u=s.reducedMotion?0:Math.round(11*Math.sin(outside.phase*tau));
    ctx.globalAlpha=outside.lamp;
    line(378+u,230,397+u,225,"#ff9a6044",2);
    line(478+u,225,499+u,232,"#ffd19e53");
    ctx.globalAlpha=1;
  }
}
function lampSymbol(x,y,c) {
  for(let j=-2;j<=2;j+=2)line(x-6,y+j+1,x-3,y+j,c);
  box(x-1,y-3,1,7,c);box(x,y-3,4,1,c);box(x,y+3,4,1,c);
  box(x+4,y-2,1,5,c);
}
function wipeSymbol(x,y,c) {
  line(x-7,y-2,x-4,y+3,c);line(x+7,y-2,x+4,y+3,c);
  box(x-4,y+3,9,1,c);box(x-6,y-3,13,1,c);
  line(x-1,y+3,x+3,y-1,c);
}
function stalks(s) {
  // Turn signal on the right, wipers on the left in this right-hand drive car.
  for(const side of [-1,1]) {
    ctx.save();
    ctx.translate(431,313);ctx.scale(side,1);
    const right=side>0, dy=right?s.indicator*4:-13+(s.wiperMode===1?2:0);
    const drop=0;
    // The arm dips behind the rim and rises to a knurled grip.
    line(60,drop,141,-17+dy,ink,9);
    line(right?60:103,drop,141,-17+dy,"#544756",6);
    line(right?60:103,4+drop,141,-13+dy,"#221d2e",4);
    ctx.translate(right?141:131,-20+dy);ctx.rotate(right?-.12:.19);
    key(0,0,39,16,"#292338","#867688");
    box(1,1,37,2,"#534559");box(18,12,20,3,"#1b1727");
    box(37,2,2,12,"#52455a");
    for(let i=0;i<5;i++)box(3+i*2,1,1,14,ink);
    box(14,0,1,16,ink);box(16,1,1,13,edge);
    box(18,2,19,2,"#54465a");
    if(right)lampSymbol(28,8,s.lights?mint:silver);
    else wipeSymbol(28,8,s.wiper||s.wiperMode===1?mint:silver);
    ctx.restore();
  }
}
// A slightly wider matrix on the VFD keeps station names legible at 1×.
const vfd={
  A:"699f9",B:"e9e9e",C:"78887",D:"e999e",E:"f8e8f",F:"f8e88",
  G:"78b97",H:"99f99",I:"72227",J:"11196",K:"9aca9",L:"8888f",M:"9ff99",
  N:"9db99",O:"69996",P:"e9e88",Q:"699b7",R:"e9ea9",S:"7861e",T:"f4444",
  U:"99996",V:"99964",W:"99ff9",X:"99699",Y:"99644",Z:"f124f",
};
function display(text,c) {
  text=String(text).toUpperCase().slice(0,14);
  let x=430-Math.floor(text.length*7/2);
  const cols=[0,2,3,4,6],rows=[0,2,3,5,6,8];
  for(const ch of text) {
    const glyph=vfd[ch];
    if(glyph) {
      for(let j=0;j<5;j++)for(let i=0;i<4;i++)if(parseInt(glyph[j],16)&(8>>i))
        box(x+cols[i],285+rows[j],cols[i+1]-cols[i],rows[j+1]-rows[j],c);
    } else label(ch,x+1,286,c);
    x+=7;
  }
}

// The homepage tuner uses a 76–108 MHz scale and a red needle. On the
// built-in deck the same scale doubles as a tape position indicator.
function receiver(s) {
  const tape=s.band?s.band==="tape":!!s.track;
  const on=s.radioOn,paused=s.paused,active=on&&!paused&&s.volume>0;
  const dim="#386564",lit=on?mint:"#65958e",titleInk=paused?"#86cdbc":"#a0ffe2";
  const elapsed=Math.max(0,s.trackTime||0);
  const frequency=Number(s.frequency)||76;
  const progress=tape?elapsed/(s.track?.duration||Infinity):(frequency-76)/32;
  const two=n=>String(Math.floor(n)).padStart(2,"0");
  if(on){
    const band=tape?"T"+two(s.trackNo||1):"FM";
    const value=tape?two(elapsed/60)+":"+two(elapsed%60):frequency.toFixed(1);
    box(379,276,13,7,"#66e9c3");
    label(band,385,277,"#123132",1,true);
    label(paused?"PAUSE":value,395,277,paused?gold:lit);
    // Small speaker icon and a ten-segment volume bar.
    box(417,279,2,2,lit);box(419,278,1,4,lit);box(420,277,1,6,lit);
    for(let i=0;i<10;i++)box(423+i*2,281-Math.floor(i*.5),1,1+Math.floor(i*.5),i<s.volume*10?lit:dim);
  }else {
    label("STBY",380,278,lit);
    label("MUSIC",419,278,lit);
    label(">",440,278,lit);
  }
  // Only measured bins animate. Streams without analyser access leave the
  // fixed meter graduations visible, as do pause, mute and reduced motion.
  if(on&&s.tuning) {
    label("SCAN",463,278,s.reducedMotion||s.time%1<.6?gold:dim,1,true);
  }else{
    const meter=active&&!s.reducedMotion?s.spectrum:null;
    for(let i=0;i<12;i++){
      const peak=Math.round((meter?.[i]||0)*4);
      for(let j=0;j<4;j++){
        const mark=on&&(j===0||(j===1&&i%3===0))?dim:"#244641";
        box(446+i*3,282-2*j,2,1,j>=peak?mark:j===3?gold:mint);
      }
    }
  }
  box(380,296,100,1,on?"#4c9b87":dim);
  for(let i=0;i<=32;i++)box(380+i*3.1,296,1,i%8===0?4:i%2===0?3:2,i%8===0?lit:dim);
  if(on){
    const needle=380+Math.round(Math.min(1,Math.max(0,progress))*99);
    box(needle-2,296,5,4,"#ff705836");box(needle,296,2,4,"#ff7264");
    box(needle-1,296,4,1,"#ffb680");
  }
  if(!on)return display("POWER OFF","#78afa4");
  if(!tape||!s.track)return display(s.radio||"FM",titleInk);
  ctx.save();ctx.beginPath();ctx.rect(379,284,101,12);ctx.clip();
  ctx.font="12px Fusion, monospace";ctx.textBaseline="top";ctx.fillStyle=titleInk;
  const title=s.track.title,width=Math.ceil(ctx.measureText(title).width);
  const offset=width>101&&!s.reducedMotion?Math.floor(Math.max(0,elapsed*13%(width+49)-24)):0;
  ctx.fillText(title,379-offset,284);
  if(offset)ctx.fillText(title,379+width+25-offset,284);
  ctx.restore();
}

// Once ejected, the disc stands proud of the display. A small visible
// shadow falls on the bezel, never on the now separately clickable title.
function ejectDisc(amount) {
  const y=259+Math.round(9*amount);
  ctx.save();ctx.beginPath();ctx.rect(364,269,92,10);ctx.clip();
  oval(409,y+1,45,9,"#050918bc");oval(409,y,45,9,"#c1bfd4");
  oval(409,y,43,8,"#77789c");
  poly("#e1eed7",409,y,441,y+6,428,y+7);
  poly("#f7bbee",409,y,428,y+7,417,y+8);
  poly("#adc9fd",409,y,388,y+7,398,y+8);
  oval(409,y,12,2,"#383755");oval(409,y,6,1,ink);
  ctx.restore();
}
// Lettering is stamped after the perspective pass, at native resolution.
// Otherwise a one-pixel stroke often vanishes when sampling the slanted face.
function stereo(s) {
  const tone=s.lights?"#fed0a0":"#d2c4b8";
  const legend=(text,x,y,color=tone)=>label(text,x,y-2,color,1,true);
  legend("CD",353,270);legend("EJECT",473,270);
  poly(tone,457,270,460,267,463,270);box(457,271,6,1,tone);
  legend("PWR",362,289,s.radioOn?mint:"#82ab9e");
  if(s.radioOn)box(360,295,4,1,mint);
  legend("VOL",367,316);legend("TRACK",415,316,mint);legend("TUNE",465,316,gold);
  box(355,307,7,1,tone);box(374,307,7,1,tone);box(377,304,1,7,tone);
  for(const side of [-1,1]){
    // A stop bar distinguishes track skip from two open tuning chevrons.
    const track=side<0?401:429,tune=side<0?455:476;
    box(track+side*5,304,1,7,mint);
    for(let i=-3;i<=3;i++){
      const width=7-Math.abs(i)*2;
      box(side<0?track+4-width:track-3,307+i,width,1,mint);
      for(const offset of [-2,2])box(tune+offset+side*(1-Math.abs(i)),307+i,2,1,gold);
    }
  }
  legend("A/C",362,338,s.ac?mint:tone);legend("FAN",393,338,s.fan?mint:tone);
  legend("AT MT",427,339);
  const hot=s.spark>0||s.lighter>=.99;
  legend("12V",462,hot?337:s.lighter?343:342,s.lighter?"#ffd288":tone);
  receiver(s);
  if(s.eject>0)ejectDisc(s.eject);
}
function lighter(heat,hot) {
  const x=208,y=335;
  hot=hot||heat>=.99;
  disc(x,y,17,ink);disc(x,y,16,"#a18785");disc(x,y,15,"#483445");disc(x,y,14,ink);
  const fire=heat>.72?"#fff384":heat>.4?"#ff9040":"#db4930";
  if(heat>0) disc(x,y,13,fire);
  const top=hot?y-6:heat?y+2:y;
  if(hot) {
    for(let i=0;i<5;i++) {
      box(x-10,y-4+i*3,21,2,"#fa5225");box(x-8,y-4+i*3,17,1,"#ffee73");
    }
  }
  knob(x,top,heat&&!hot?9:11);
  line(x-3,top-6,x-4,top-4,heat?fire:silver);
  line(x+1,top-6,x,top-4,heat?fire:silver);
  box(x-5,top-2,11,1,heat?fire:silver);
}
function stickPose(s) {
  const gear=s.stick?.gear??s.gear;
  const from=position(s.prevGear),to=position(gear);
  const t=3*(1-s.shift/.24);
  const u=s.stick?.x??(from.x+(to.x-from.x)*Math.min(1,Math.max(0,t-1)));
  const v=s.stick?.y??(from.y*Math.max(0,1-t)+to.y*Math.max(0,t-2));
  const [x,y]=lever.point(u,v);
  return {x:Math.round(x),y:Math.round(y),u,v,gear};
}

// Once the lever seats, its leather highlights and lettering stay still.
const seated=new Map();
function shifter(s){
  const pose=stickPose(s);
  if(s.stick||s.shift>0)return drawLever(pose);
  const {x,y,gear}=pose;
  if(!seated.has(gear)){
    const target=ctx;
    const layer=makeLayer(80,100,()=>{
      ctx.translate(40-x,32-y);
      drawLever(pose);
    },{willReadFrequently:true});
    seated.set(gear,layer);
    ctx=target;
  }
  ctx.drawImage(seated.get(gear),x-40,y-32);
}
function drawLever({x,y,v,gear}) {
  // The ball joint sits well below the lower edge of the view. Only the
  // upper neck of the shaft is visible when pushing into a forward slot.
  const slope=(lever.point(0,0)[0]-x)/110,baseX=Math.round(x+slope*(452-y));
  const neckX=Math.round(x+slope*14);
  poly(ink,baseX-10,452,neckX-9,y+14,neckX+9,y+14,baseX+10,452);
  poly("#544354",baseX-7,452,neckX-7,y+14,neckX+6,y+14,baseX+6,452);
  line(baseX-5,452,neckX-5,y+14,"#d4ad9c",2);
  line(baseX,452,neckX,y+14,"#201a27",4);
  line(baseX-3,452,neckX-3,y+14,"#94768a",2);
  line(baseX+5,452,neckX+5,y+14,"#826572");
  // A rounded leather grip seen from above and to its right. The small
  // shift diagram is stamped into the sloping top, above the stitched seam.
  ctx.save();ctx.translate(x,y);ctx.transform(1.16+.055*v,0,slope,1.13+.055*v,0,0);
  poly(ink,-20,-5,-15,-14,-2,-18,12,-16,20,-9,22,1,19,10,11,23,-10,23,-19,10);
  poly("#684b57",-18,-6,-14,-13,9,-15,18,-9,20,2,16,12,10,20,-9,20,-17,8);
  poly("#322638",-17,-3,18,-7,19,4,15,11,10,20,-9,20,-16,9);
  poly("#1c1828",-17,0,-11,4,7,7,15,4,8,20,-8,20,-15,9);
  line(-12,8,-8,17,"#463144",2);line(16,4,11,15,"#775563");
  for(let i=0;i<5;i++){
    box(11-i,8+i*2,2,1,"#ad7969");box(i-13,7+i*2,2,1,"#80566a");
    line(-7,7+i,-3,9+i,"#36263865");
  }
  oval(0,20,11,3,ink);oval(0,19,10,2,"#9d7c7c");oval(0,18,10,2,"#241d30");
  ctx.transform(1,-.09,-.05,1+.045*v,-1,-6);
  oval(0,1,20,12,"#221928");
  oval(0,0,19,12,"#91646d");
  oval(0,0,18,11,"#d4a397");
  oval(0,1,18,10,"#564354");
  oval(0,0,16,9,ink);oval(0,-1,15,8,"#261f31");
  line(-14,-6,-7,-9,"#ffe2ba");line(-6,-9,4,-10,"#e3ab95");
  poly("#f5ceb82a",-17,-2,-11,-7,-6,-8,-11,6,-15,3);
  line(10,9,15,6,"#cd8f7a");line(14,-7,16,-5,"#ebb286");
  // The diagram uses individual pixel strokes to stay legible at native size.
  ctx.restore();
  ctx.save();ctx.translate(x-1-Math.round(slope*6),y-7);
  line(-9,1,9,-1,"#a58484");
  for(let i=0;i<6;i++){
    const sx=(i>>1)*9-9,sy=(i%2?5:-5)-sx/9;
    const selected=gear===(i===5?-1:i+1);
    if(i%2===0)line(sx,-2-sx/9,sx,2-sx/9,"#a58484");
    if(selected)oval(sx,sy,4,3,"#923e30");
    label(i===5?"R":i+1,sx,sy-2,selected?"#fff3b3":silver,1,true);
  }
  if(!gear){box(-3,-4,7,8,rubber);label("N",-1,-2,mint);}
  ctx.restore();
}

// Paint the wheel in local coordinates, then rotate the leather, spokes and
// horn pad as one unit. The steering column and gauge panel stay stationary.

function wheel() {
  ctx.translate(128,128);
  wheelLeather(ctx);
  // Burnished leather on the shoulders, with closely spaced pores in the
  // grain. These samples belong to the wheel, so they rotate with the rim.
  for(let i=0;i<1950;i++){
    const a=tau*hash(i+117),r=111+hash(i*47)*12;
    const x=Math.cos(a)*r, y=Math.sin(a)*r;
    box(x,y,i%7?1:2,1,i%4?"#0a09211a":"#e1a39528");
  }
  for(const angle of [-2.39,-.67])for(let i=0;i<115;i++){
    const a=angle+i*.003-.17,r=119+hash(327*i)*4;
    box(r*Math.cos(a),r*Math.sin(a),1,1,i%4?"#e9a38734":"#ffe7bf4f");
  }
  // Perforated leather grips. Speckles turn with the rim.
  for(let i=0;i<384;i++) {
    const a=i*tau/384;
    for(let r=114;r<123;r+=3) {
      const t=a+(r%2)*.006;
      if(Math.abs(Math.sin(a))<.58) {
        box(r*Math.cos(t),r*Math.sin(t),1,1,"#130f20");
        box(r*Math.cos(t),r*Math.sin(t)+1,1,1,"#76566575");
      } else if(i%3===0)box(r*Math.cos(t),r*Math.sin(t),1,1,"#382b3f");
    }
  }
  // Saddle stitching woven into the inner seam.
  for(let i=0;i<120;i++) {
    const a=i*tau/120;
    line(Math.cos(a)*110,Math.sin(a)*110,Math.cos(a+.016)*112,Math.sin(a+.016)*112,"#a06055");
    line(Math.cos(a)*111,Math.sin(a)*111,Math.cos(a-.016)*109,Math.sin(a-.016)*109,"#64404b");
    box(Math.cos(a)*109,Math.sin(a)*109,1,1,ink);
    if(i%3===0) line(Math.cos(a)*119,Math.sin(a)*119,Math.cos(a+.018)*119,Math.sin(a+.018)*119,"#382a3c");
  }
  for(const a of [-.67,.67,2.33,-2.33]) {
    ctx.save();ctx.rotate(a);
    box(-1,-124,2,18,"#19131f");box(1,-122,1,14,"#785061");
    ctx.restore();
  }
  // Center stripe for straightening after a bend.
  box(-5,-124,11,19,ink);box(-4,-124,9,18,"#b3442b");
  box(-4,-123,9,6,"#e9673e");box(-4,-123,9,2,"#ffb181");
  box(-4,-121,9,2,"#ff8b4d");box(-4,-117,9,4,"#d5492d");
  box(-4,-109,9,2,"#762639");box(-4,-107,9,1,"#9e4440");
  for(const f of [-1,1]) {
    ctx.save();ctx.scale(f,1);
    // Thumb rest, leather grip and inlaid spoke trim.
    poly(ink,103,-56,115,-45,109,21,96,18,85,3,33,12,24,-15,90,-28,96,-41);
    poly("#463145",104,-55,114,-47,108,14,95,11,84,-1,32,8,25,-18,87,-30,96,-45);
    poly("#322636",101,-50,113,-47,108,11,95,9,84,-2,32,6,25,-15,90,-28);
    poly("#1a1826",101,-41,107,-34,105,8,94,6,82,-4,31,4,24,-13,89,-25);
    line(90,-28,97,-43,"#251c29",2);
    line(88,-29,95,-43,"#5a3f50");
    poly("#a58886",29,-17,90,-28,86,-6,40,4);
    poly("#655364",29,-14,88,-24,85,-7,40,1);
    poly("#514255",38,-10,88,-17,85,-6,40,2);
    line(42,-17,84,-25,"#d4b6a0");
    line(64,-21,81,-24,"#fff2cf");
    line(46,-14,80,-20,"#836e77");
    poly("#ffedd02a",54,-20,68,-22,60,-3,53,-1);
    poly("#22192e45",47,-15,56,-17,55,-1,44,2);
    for(let i=0;i<15;i++){
      const x=49+hash(i*11)*24,y=-11-(x-49)*.2+hash(59*i)*6;
      line(x,y,x+hash(i)*6,y-1,i%2?"#b4978926":"#3027393d");
    }
    poly("#110f1e",46,-12,80,-19,77,-8,46,-3);
    poly(rubber,47,-12,79,-18,76,-9,47,-4);
    line(49,-10,77,-16,"#48364b");
    line(50,-8,76,-13,"#302537");
    for(let k=0;k<4;k++)line(67+k*2,-13-k*.4,67+k*2,-10-k*.4,"#45374b");
    for(let i=0;i<90;i++){
      const x=93+hash(i*461)*11,y=hash(i*95)*25-26;
      box(x,y,1,1,i%3?"#06061159":"#90647243");
    }
    line(48,-4,76,-9,"#957888");line(50,-2,69,-6,"#302638");
    line(56,-10,60,-11,"#4e4854");
    disc(85,-18,3,ink);disc(85,-19,2,"#b79387");box(84,-19,3,1,navy);
    box(84,-20,2,1,"#f8d6b6");
    line(97,-46,91,-29,mauve);
    for(let j=0;j<9;j++){
      const x=91+j*.78,y=-27-j*2.1;
      line(x,y,x+1,y+1,"#39293b");
      box(x+1,y,1,1,j%3?"#875357":"#b57060");
    }
    line(102,-51,97,-45,mauve);
    ctx.restore();
  }
  poly(ink,-27,17,27,17,16,105,23,111,-23,111,-16,105);
  poly("#806371",-23,18,23,18,13,105,-13,105);
  poly("#493a4d",-20,24,19,24,10,106,-10,106);
  poly("#211d2b",-9,43,9,43,6,92,-6,92);
  for(const side of [-1,1]){
    line(side*18,34,side*11,103,"#b19488");
    line(side*16,35,side*10,91,"#695766",2);
    line(side*10,42,side*7,93,"#181525");
    line(side*13,43,side*10,82,"#736278");
  }
  line(-9,44,8,44,"#131324",2);
  line(-7,93,7,93,"#7e5961");
  for(let i=0;i<18;i++)line(-6,48+i*2,6,48+i*2,i%2?"#392b3a":"#32273a");
  for(let i=0;i<90;i++){
    const y=Math.round(41+hash(83*i)*54);
    box((hash(391*i)>.5?1:-1)*(13-(y-42)*.08+hash(i)*2),y,1,1,i%2?"#ffdac63a":"#0f0f2166");
  }
  poly(ink,-47,-15,-39,-28,-24,-32,24,-32,39,-28,47,-15,46,4,27,31,17,37,-17,37,-27,31,-46,4);
  poly("#805566",-45,-16,-39,-26,-24,-30,24,-30,39,-26,45,-16,44,3,24,28,-24,28,-44,3);
  poly("#443346",-45,-13,-39,-24,-24,-28,24,-28,39,-24,45,-13,44,3,24,28,-24,28,-44,3);
  poly("#2c2437",-44,-9,-39,-20,-24,-25,24,-25,40,-20,44,-9,42,4,20,30,-20,30,-42,4);
  poly("#221d2c",-41,2,-25,4,-15,14,15,14,25,4,41,2,20,29,-20,29);
  // Recessed metal flash and the subtly convex leather airbag cover.
  for(let y=-25;y<28;y++){
    const w=Math.min(40,Math.round(24+(y+25)*2),Math.round(43-Math.max(0,y)*.86));
    const light=Math.max(0,18-y);
    box(-w,y,w*2,1,"rgba(211,161,149,"+Math.round(light*.43)/100+")");
    if(y>12)box(-w,y,w*2,1,"rgba(5,4,18,"+(y-12)*.012+")");
  }
  poly("#b798850f",-41,-15,-34,-22,32,-22,41,-17,39,-10,-38,-9);
  line(-24,-28,23,-28,"#896872");
  line(-27,-27,-40,-21,"#644b5d");line(25,-27,37,-23,"#534058");
  poly("#d58c7420",-39,-21,-24,-27,18,-27,8,-22,-25,-21,-43,-14);
  for(let j=0;j<410;j++) {
    const x=hash(j*367)*78-39,y=hash(j*53)*45-23;
    if(Math.abs(x)+Math.max(0,y)*.9<43)box(x,y,1,1,j%2?"#09081b28":"#d99f9221");
  }
  for(let j=0;j<40;j++) {
    const xx=34*Math.sin(j*123.7), yy=-22+Math.abs(38*Math.cos(j*3.42));
    box(xx,yy,1,1,j%2?"#3d2e41":"#251e30");
  }
  for(const side of [-1,1]) {
    ctx.save();ctx.scale(side,1);
    line(23,18,36,5,"#191426");line(24,18,37,5,"#5e4253");
    line(20,-24,34,-21,"#6e5061");
    line(40,-16,41,0,"#1a1327");line(41,-15,42,0,"#634955");
    for(const [dy,color] of [[1,"#171324"],[0,"#95727a"]]){
      box(26,-5+dy,3,3,color);
      poly(color,29,-5+dy,33,-8+dy,33,1+dy,29,-2+dy);
      box(35,-6+dy,1,5,color);
    }
    ctx.restore();
  }
  // A chromed mountain insignia above an embossed airbag legend.
  oval(0,-3,20,12,"#2a1f2d");oval(0,-4,19,11,"#725962");
  oval(0,-5,18,11,ink);oval(0,-6,17,10,"#a68a89");oval(0,-5,15,9,"#453749");
  oval(0,-5,12,7,"#1a1b2b");disc(4,-8,3,"#f89051");
  poly(silver,-11,-2,-4,-10,2,-4,6,-7,12,-2);
  poly("#5e5164",-8,-2,-4,-7,0,-2);
  box(-8,-15,15,1,"#ffe0b6");
  line(-14,-11,-9,-14,"#f9cca6");line(10,1,15,-3,"#997079");
  box(-6,4,11,1,"#805f6a");box(4,-9,2,1,"#fff5af");
  label("SRS AIRBAG",0,18,"#161325",1,true);
  label("SRS AIRBAG",0,17,"#977982",1,true);
}

function wipers(s) {
  for(const {tip,foot,joint,pivot} of bladePositions(s.wiper)) {
    const [x,y]=joint;
    const [u,v]=pivot;
    // A narrow rubber blade and raised, kinked arm meet at one moving pivot.
    const jx=x+(u-x)*.63, jy=y+(v-y)*.63+4;
    line(...tip,...foot,ink,3);
    line(...tip,...foot,s.inside||s.night>.6?"#443854":"#8a7281");
    line(u,v,jx,jy,ink,5);line(x,y,jx,jy,ink,4);
    line(u,v,jx,jy,"#59495e",2);line(x,y,jx,jy,"#4c4056");
    box(x-4,y-1,10,5,ink);box(x-3,y-1,7,2,"#64566d");
    box(x,y,2,2,"#897786");
  }
}
// The glass and housing follow the angled mount. The reflected landscape is
// clipped inside the bevel, with the horizon independent of the frame's tilt.
function mirrorContour(inset,offset=0) {
  const points=[];
  const u=inset/168,v=inset/46;
  for(const [a,b,k] of [[1-u-.055,v+.2,-1],[1-u-.055,1-v-.2,0],
    [u+.055,1-v-.2,1],[u+.055,v+.2,2]]){
    for(let j=0;j<=4;j++){
      const angle=Math.PI/2*(k+j/4);
      const [x,y]=rearFace.point(a+.055*Math.cos(angle),b+.2*Math.sin(angle));
      points.push(Math.round(x),Math.round(y)+offset);
    }
  }
  return points;
}
const mirrorOffset=Math.round(rearFace.point(.5,.5)[0])-351;
function rearHousing() {
  ctx.save();ctx.translate(mirrorOffset,0);
  poly(ink,309,0,340,0,351,22,331,27);
  poly("#403648",314,0,327,0,342,21,333,22);
  poly("#241f32",329,0,337,0,347,19,341,20);
  ctx.restore();
  poly(ink,...mirrorContour(0,4));
  poly("#684e62",...mirrorContour(0));
  poly("#262032",...mirrorContour(1));
  poly(ink,...mirrorContour(3));
  poly("#473f52",...mirrorContour(5,1));
  ctx.translate(mirrorOffset,0);
  poly(ink,340,66,360,64,357,72,339,74);
  line(341,68,356,67,"#776771",2);
}
const rearGlass={dir:0,x:133,y:0,w:140,h:56,horizon:26,focus:88,vp:199};
function mirror(s,scene) {
  painted(layers.rear,0,0,cabinShade(s)*.29);
  ctx.save();
  ctx.clip(layers.glass);
  ctx.translate(95+mirrorOffset,7);ctx.scale(1.28,1.24);
  const y=13;
  reflect(ctx,s,rearGlass,scene);
  // Rear window surround, parcel shelf, two headrests and defroster lines.
  poly("#171524",135,0,275,0,275,8,233,9,206,10,169,14,135,20);
  poly(ink,132,0,159,8,148,38,182,42,237,39,263,37,238,7,272,5,272,58,132,58);
  poly("#262234",156,7,160,11,149,39,144,41);
  poly("#312638",238,8,244,6,267,36,263,36);
  for(const sx of [166,238]){
    oval(sx,39,11,6,"#564658");
    oval(sx,40,11,6,ink);box(sx-11,39,23,8,ink);
  }
  box(192,40,19,2,s.brake?"#f5684f":"#5b3540");
  for(let i=0;i<4;i++)box(144,16+i*6,120,1,"#281a3026");
  poly("#fffaf424",160,y+3,171,y+3,151,y+25,140,y+25);
  poly("#fffaf419",174,y+3,177,y+3,157,y+25,154,y+25);
  if(s.mirrorDim)box(133,0,140,56,"#08142c94");
  ctx.restore();
  if(s.mirrorDim)line(340+mirrorOffset,71,356+mirrorOffset,69,"#7dabb5",2);
}

const [charmX,charmY]=charmMount;
const cord=44;
function charm(style) {
  // Shrine ribbon with an inscribed paper amulet, witch hat, or moon grimoire.
  if(style===0) {
    poly(ink,-8,-3,-13,17,-4,14,-1,9,-1,21,6,15,14,18,8,-4);
    poly("#b12247",-7,-1,-11,14,-4,12,1,5,1,17,6,13,12,15,7,-2);
    box(-6,3,13,25,"#542139");box(-5,4,11,23,"#f2ba74");box(-4,4,9,21,"#ffeed2");
    box(-3,23,7,1,"#cd4146");
    for(const f of [-1,1]) {
      ctx.save();ctx.scale(f,1);
      poly("#422239",0,-4,12,-12,18,-11,21,-2,19,9,12,12,0,4);
      poly("#fff8da",2,-3,12,-10,17,-9,19,-2,17,8,12,10,2,3);
      poly("#d52943",2,-3,12,-10,14,-9,16,-1,14,8,12,10,2,3);
      poly("#f74b55",3,-2,11,-8,14,-3,10,-4,5,0);
      poly("#9c2244",3,2,12,0,8,3,13,5,11,7);
      box(15,-6,3,2,"#d52943");box(16,0,3,2,"#d52943");box(15,5,3,2,"#d52943");
      ctx.restore();
    }
    disc(0,0,6,"#672239");disc(0,-1,5,"#d42b40");box(-2,-4,5,2,"#ff8a79");
    disc(0,5,3,"#b47743");disc(0,4,2,"#ffd778");
    box(-2,10,5,1,"#b42a3a");box(0,9,1,11,"#b42a3a");
    box(-3,13,7,1,"#b42a3a");box(-2,15,5,1,"#b42a3a");
    box(-2,16,1,3,"#b42a3a");box(2,16,1,3,"#b42a3a");box(-2,18,5,1,"#b42a3a");
  } else if(style===1) {
    oval(0,6,21,6,ink);oval(0,5,20,5,"#756890");oval(0,6,19,4,"#392d51");
    poly(ink,-15,6,-5,-16,2,-19,14,-10,6,-11,14,6);
    poly("#382b51",-13,4,-4,-15,2,-17,10,-12,4,-13,12,4);
    poly("#5e4b74",-11,3,-4,-14,0,-15,-6,3);
    box(-11,-1,23,5,"#f0cf9d");box(-10,-1,20,3,"#fffcea");
    poly("#fffcea",6,2,4,-6,9,-6,13,0,20,-5,20,3,13,5,10,4);
    disc(12,2,3,"#ffc057");line(0,12,0,19,gold);
    poly("#e09a45",0,14,3,19,9,20,4,24,5,30,0,27,-5,30,-4,24,-9,20,-3,19);
    poly("#fff4a0",0,16,2,20,6,21,3,23,4,28,0,25,-4,28,-3,23,-6,21,-2,20);
  } else {
    box(-13,-11,27,31,ink);box(-12,-10,25,29,"#af779b");box(-10,-8,22,26,"#ffe3a3");
    box(-12,-11,24,27,"#55355f");box(-10,-10,21,25,"#90669d");box(-9,-9,19,23,"#3f325a");
    box(-6,-9,1,23,"#bc8bbb");box(-4,-8,13,1,gold);box(-4,12,13,1,gold);
    disc(2,2,6,gold);disc(4,0,5,"#3f325a");
    box(6,-1,1,5,"#eed8ff");box(4,1,5,1,"#eed8ff");
    box(5,16,3,10,"#cf4165");box(5,24,3,2,gold);
  }
}
function pendant(s) {
  const x=charmX,y=charmY, dx=Math.sin(s.swing),dy=Math.cos(s.swing);
  const u=x+dx*cord,v=y+dy*cord;
  line(x,y,u,v,"#3a233a",2);
  for(let i=0;i<cord;i+=4) {
    box(x+i*dx,y+i*dy,2,2,i%8?"#f6b970":"#f8e5ce");
  }
  disc(x,y,3,ink);disc(x,y-1,2,gold);
  ctx.save();ctx.translate(Math.round(u),Math.round(v));ctx.rotate(-s.swing);ctx.scale(1.18,1.18);
  painted(layers.charms[s.charm],-24,-24,cabinShade(s)*.32);
  ctx.restore();
}

function makeLayer(w,h,paint,options) {
  const canvas=document.createElement("canvas");
  canvas.width=w;canvas.height=h;
  ctx=canvas.getContext("2d",options);paint();
  return canvas;
}
function clusterLayer(paint){
  return makeLayer(280,116,()=>{ctx.translate(-291,-203);paint();});
}
// A masked shadow preserves the cutouts in the wheel and decorations.
// Reuse these small bitmaps when the cabin moves into and out of shade.
const shadows=new WeakMap();
function painted(image,x,y,dark) {
  ctx.drawImage(image,x,y);
  if(!dark)return;
  shadow(image,x,y,dark);
}
function shadow(image,x,y,dark){
  let mask=shadows.get(image);
  if(!mask) {
    const target=ctx;
    mask=makeLayer(image.width,image.height,()=>{
      ctx.drawImage(image,0,0);ctx.globalCompositeOperation="source-in";
      box(0,0,image.width,image.height,"#07081c");
    });
    ctx=target;
    shadows.set(image,mask);
  }
  ctx.globalAlpha=dark;ctx.drawImage(mask,x,y);ctx.globalAlpha=1;
}

// The lower return is close enough to catch light from the deck. Keep
// the tread and pile in the footwell very dark, even with daylight outside.
function footwell(){
  poly("#181523",15,449,95,407,286,407,262,449);
  poly("#0e0e1b",21,449,98,409,282,409,257,449);
  line(19,448,98,408,"#292134");
  for(let i=0;i<10;i++) {
    const x=108+i*17;
    line(x,413,x+(x-642)*.129,450,"#191728",2);
    line(x,415,x+(x-642)*.129,452,"#131221");
  }
  for(let i=0;i<390;i++){
    const x=80+hash(343*i)*175,y=413+hash(523*i)*37;
    box(x,y,1,1,i%3?"#08091266":"#9a70851c");
  }
  // Rubber mat in the recessed cubby beneath the ashtray.
  poly("#151422",312,430,336,403,461,403,456,430);
  for(let i=0;i<6;i++)line(335-i*3,406+i*4,459-i,406+i*4,"#242032");
  line(337,401,462,401,"#090916",2);
  line(310,434,454,434,"#534155");
  line(311,435,458,435,"#231c2d");
  box(346,378,92,1,"#5a4452");
  box(396,373,16,1,"#d5b19a");
}

function cabinExposure(s){
  const tunnel=s.shadeTunnel,dark=cabinShade(s),{canopy,street}=roadLight(s);
  const phase=wrap((s.distance-1.5)/12,1);
  const above=s.reducedMotion ? .25 : .5+.5*Math.cos(phase*tau);
  const lamp=tunnel*above+(1-tunnel)*s.night*(s.reducedMotion ? .2 : street);
  const cloud=Math.max(s.rain,s.fog,s.dust,s.snow);
  const sun=(1-s.night)*(1-tunnel)*(1-cloud*.85)*(1-(s.reducedMotion ? .32 : canopy)*.93);
  const sky=(1-s.night)*(1-tunnel)*(.44+.25*cloud)+.17*s.night*(1-tunnel);
  const right=Math.max(0,Math.min(1,.5+2*Math.cos((s.hour-6)*Math.PI/12)));
  return {dark,sun,sky,lamp,phase,warm:s.dusk*sun,right};
}

// Baked illumination has no effect beyond the material silhouette. All
// gauges and switches are drawn later so their legends stay readable.
function reflectedTrim(outside,wheel=false){
  const {sun,sky,warm,lamp,right}=outside;
  const sheet=layers.material;
  ctx.save();
  const x=wheel?-128:0,y=wheel?-128:210;
  for(let i=0;i<2;i++){
    const weight=i?right:1-right;
    const cool=(sky*.68+(sun-warm)*.52)*weight;
    const amber=.96*warm*weight+lamp*(i ? .16 : .33);
    if(cool<=.01&&amber<=.01)continue;
    if(i){
      if(!wheel)ctx.translate(852,0);
      ctx.scale(-1,1);
    }
    if(cool>.01){
      ctx.globalAlpha=cool;
      ctx.drawImage(wheel?sheet.rimSky:sheet.sky,x,y);
    }
    if(amber>.01){
      ctx.globalAlpha=amber;
      ctx.drawImage(wheel?sheet.rimSun:sheet.sun,x,y);
    }
  }
  ctx.restore();
}

function cabinLight(s,outside) {
  const {dark,sun,warm,phase,lamp,right}=outside;
  const yaw=Math.round((s.yaw||0)*70);
  ctx.save();ctx.clip(layers.cabin);
  light(ctx,right>.5?827:209+yaw,274,132,41,"#ffab6c",warm*.112);
  light(ctx,145+yaw,301,79,10,"#ffd199",(warm*.17+.021*sun)*(1-right));
  light(ctx,816,301,79,10,"#ffd199",(warm*.17+.021*sun)*right);
  light(ctx,407,320,115,69,"#7bcde5",s.radioOn?.023+.037*dark:0);
  light(ctx,462,339,29,23,"#ff642e",s.lighter*.18);
  light(ctx,642,336,125,56,"#ff783a",s.lights?dark*.078:0);
  if(lamp>.01) {
    // One smooth pass, with reflections lagging the roof light as the
    // source travels to the rear. Avoid a jump at the twelve-metre wrap.
    const turn=s.reducedMotion?0:Math.sin(phase*tau);
    light(ctx,157+turn*65,303,66,10,"#ffac62",lamp*.23);
    light(ctx,175+turn*55,285,153,53,"#ffab67",lamp*.087);
    light(ctx,655+turn*45,379+turn*26,112,48,"#ffb16f",lamp*.087);
    light(ctx,908+turn*28,319+turn*34,102,60,"#ffbd7c",lamp*.134);
  }
  ctx.restore();
}

const scaleX=1.26, scaleY=1.285, wheelTravel=2.35;
let layers,wheelMask;
export function drawCockpit(context,s,shapes) {
  if(!layers) layers={
    rear:makeLayer(448,80,rearHousing),
    glass:new Path2D("M"+mirrorContour(6).join(" ")+"Z"),
    cabin:new Path2D("M0 280L100 232L800 232L1015 277V450H0Z"),
    hood:clusterLayer(binnacle),
    floor:makeLayer(475,80,()=>{ctx.translate(0,-370);footwell();}),
    // The console projection reads its source pixels on every update.
    // Keep both input layers in CPU memory to avoid a GPU readback.
    stack:makeLayer(252,360,centerStack,{willReadFrequently:true}),
    controls:document.createElement("canvas"),
    lit:clusterLayer(()=>scales(true)),
    unlit:clusterLayer(()=>scales(false)),
    material:upholstery(),
    wheel:makeLayer(256,256,wheel),
    charms:[0,1,2].map(style=>makeLayer(48,56,()=>{ctx.translate(24,24);charm(style);}))
  };
  ctx=context;
  ctx.save();ctx.imageSmoothingEnabled=false;
  const outside=cabinExposure(s);
  const scene=rearScene(s,shapes);
  wipers(s);
  drawSides(ctx,s,scene,outside);
  drawBody(ctx,s);
  reflectedTrim(outside);
  painted(layers.floor,0,370,outside.dark*.5);
  if(layers.controls.width!==252){layers.controls.width=252;layers.controls.height=360;}
  ctx=layers.controls.getContext("2d",{willReadFrequently:true});
  ctx.clearRect(42,204,210,156);ctx.drawImage(layers.stack,42,204,210,156,42,204,210,156);
  ctx.save();ctx.globalCompositeOperation="source-atop";
  ctx.globalAlpha=outside.dark*.47;
  box(0,204,252,156,"#050825");ctx.restore();
  lighter(s.lighter,s.spark>0);accessories(s);
  const drift=s.steer*4;
  poly("#e7ffd51d",104+drift,282,123+drift,258,144+drift,258,125+drift,282);
  ctx=context;
  consoleFace.paint(ctx,layers.controls,42,204,210,156);
  stereo(s);
  // The cluster is recessed behind the steering column. Its needles never
  // rotate with the wheel. The rim and nearer shifter overlap the trim.
  ctx.save();ctx.translate(211,39);
  painted(layers.hood,291,203,outside.dark*.39);instruments(s,outside);
  ctx.restore();
  ctx.save();ctx.translate(232,40);
  ignition(s);
  ctx.restore();
  ctx.save();ctx.translate(211,40);stalks(s);ctx.restore();
  ctx.save();ctx.translate(rimPosition.x+4,rimPosition.y+8);
  ctx.scale(scaleX,scaleY);ctx.rotate(s.steer*wheelTravel);
  shadow(layers.wheel,-128,-128,.29-outside.dark*.12);ctx.restore();
  ctx.save();ctx.translate(rimPosition.x,rimPosition.y+(s.horn?2:0));
  ctx.scale(scaleX,scaleY);
  ctx.save();ctx.rotate(s.steer*wheelTravel);
  painted(layers.wheel,-128,-128,outside.dark*.36);ctx.restore();
  reflectedTrim(outside,true);
  ctx.restore();
  shifter(s);
  cabinLight(s,outside);
  mirror(s,scene);pendant(s);
  ctx.restore();
}
const switches=[
  [132,208,166,237,"hazard"],[63,238,239,253,"eject"],
  [55,313,97,358,"ac"],[97,313,139,358,"fan"],
  [58,253,97,286,"radio"],[97,253,239,286,"music"],
  [62,286,88,309,"volDown"],[88,286,113,309,"volUp"],
  [113,286,148,309,"rewind"],[148,286,183,309,"skip"],
  [183,286,211,309,"prev"],[211,286,240,309,"next"],
  [139,313,183,358,"auto"],[183,312,238,359,"lighter"]
];
export function hitTest(x,y,s) {
  // Undo the exact pendant transform. The pointed hat, star and book
  // tassel sweep beyond the box occupied by the resting shrine ribbon.
  const sin=Math.sin(s.swing),cos=Math.cos(s.swing);
  const dx=x-charmX,dy=y-charmY;
  const cx=Math.abs(dx*cos-dy*sin)/1.18, cy=(dx*sin+dy*cos-cord)/1.18;
  if(cx<=24&&cy>=-21&&cy<=(cx>14?16:34))return "charm";
  const [u,v]=rearFace.uv(x,y);
  if((u>=0&&u<=1&&v>=0&&v<=1)||(x>=332+mirrorOffset&&x<=366+mirrorOffset&&y>=58&&y<=78))return "mirror";
  const knob=stickPose(s);
  if(Math.hypot(x-knob.x,y-knob.y)<27||(y>=427&&Math.abs(x-knob.x)<18))return "shifter";
  // Invert the rotation before testing the pad and spokes. A visible spoke
  // owns the click even when the trip reset or ignition is directly behind it.
  const angle=s.steer*wheelTravel, a=Math.cos(angle), b=Math.sin(angle);
  const rx=(x-rimPosition.x)/scaleX, ry=(y-rimPosition.y-(s.horn?2:0))/scaleY;
  const wx=rx*a+ry*b, wy=ry*a-rx*b;
  if(wy>=-32&&wy<=37&&Math.abs(wx)<=Math.min(47,64+wy,51-wy*.89))return "horn";
  const r=Math.hypot(wx,wy);
  if(layers&&r<128) {
    wheelMask??=layers.wheel.getContext("2d").getImageData(0,0,256,256).data;
    const i=Math.floor(wx+128)+256*Math.floor(wy+128);
    if(wheelMask[4*i+3]>=128)return "wheel";
  } else if(r>=107&&r<=126)return "wheel";
  if(x>608&&x<631&&y>318&&y<341)return "trip";
  if(x>=790&&x<863&&y>357)return "ignition";
  if(x>=779&&x<831&&y>=311&&y<357)return "lights";
  if(x>=478&&x<504&&y>=317&&y<=349)return "wiper";
  if(r>=104&&r<=130)return "wheel";

  const door=doorControl(x,y);
  if(door)return door;
  if(s.eject>0&&y>=269&&((x-409)/45)**2+((y-259-Math.round(9*s.eject))/9)**2<=1)return "eject";
  const p=consolePoint(x,y);
  for(const [l,t,right,b,action] of switches)if(p.x>=l&&p.x<right&&p.y>=t&&p.y<b)return action;
  return inGlovebox(x,y) ? "world" : null;
}
