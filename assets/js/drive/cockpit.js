import {position} from "./gearbox.js";
import { consoleFace, consolePoint, drawBody, inGlovebox, rearFace, charmMount, wheel as rimPosition, lever } from "./cabin.js";
import { drawSides, reflect } from "./sides.js";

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
}
function knob(x,y,r) {
  disc(x,y+2,r+2,ink); disc(x,y,r+1,"#46394e"); disc(x,y,r,"#a2878a");
  disc(x,y+1,r,"#393143"); disc(x,y+2,r-2,ink);
  disc(x,y,r-2,edge); disc(x,y+1,r-2,navy); disc(x,y,r-4,rubber);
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
  for(const x of [64,165]) {
    const w=71;
    box(x-1,214,w+2,21,"#6a5466");box(x-1,213,w+2,21,"#191827");
    box(x,214,w,19,ink);
    for(let i=0;i<4;i++) {
      box(x+1,216+i*4,w-2,2,"#302a3e");
      box(x+1,216+i*4,w-2,1,"#655264");
    }
    for(let j=1;j<4;j++)box(x+j*18,214,1,18,"#181726");
    key(x+29,221,14,4,"#453d4f","#a37e83");
    box(x+30,222,12,1,"#88717a");
  }
  key(139,214,21,19,"#682a39","#ae5356");
  box(140,216,19,13,"#883141");
  box(144,230,11,1,"#4e2234");
  // Satin bezel around the stereo and a recessed brushed-metal CD slot.
  box(56,237,186,73,"#0d101d");box(57,238,184,71,"#584b61");
  box(58,239,182,68,"#302f41");box(60,241,178,12,"#221f2e");
  box(80,245,120,5,ink);box(80,250,120,1,"#665365");
  label("CD",66,245,silver);label("EJECT",211,245,silver);
  poly(silver,203,247,206,244,209,247);box(203,248,6,1,silver);
  box(87,246,101,1,"#2b2538");
  box(62,255,176,31,ink);
  knob(80,270,13);label("PWR",80,268,mint,1,true);
  for(let k=0;k<20;k++) {
    const a=k*.24-3.8;
    box(80+12*Math.cos(a),270+12*Math.sin(a),1,1,"#5b5364");
  }
  box(98,257,136,27,"#405457");box(99,258,134,25,"#102829");
  key(67,289,20,14);key(89,289,20,14);
  label("-",76,294,silver);label("+",98,294,silver);
  box(115,292,66,1,"#55475a");
  label("VOL   DSP   SEEK",148,295,"#baa5a6",1,true);
  key(187,289,23,14);key(212,289,23,14);
  label("<<",199,294,mint,1,true);label(">>",224,294,mint,1,true);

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
  key(147,321,32,25);label("AT  MT",163,333,silver,1,true);
  for(let i=0;i<3;i++)box(152,341+i*2,22,1,"#46374c");
  box(141,318,1,32,"#564056");box(185,318,1,32,"#191929");
}
function accessories(s) {
  const hazard=s.hazard&&s.time%1<.55;
  if(hazard)box(140,216,19,13,"#db443a");
  poly(hazard?"#fffcb6":"#ffc5a2",149,217,156,228,142,228);
  poly("#963541",149,220,153,227,145,227);
  box(149,223,1,3,"#ffdbb0");
  for(const [x,angle,name,on] of [[82,s.ac ? .95 : -.95,"A/C",s.ac],[121,-1.55+(s.fan||0)*1.04,"FAN",s.fan]]) {
    line(x+7*Math.sin(angle),334-7*Math.cos(angle),x+10*Math.sin(angle),334-10*Math.cos(angle),on?mint:silver,2);
    label(name,x,332,on?mint:silver,1,true);
    box(x-2,339,5,2,on?mint:edge);
  }
  box(153,326,8,3,s.auto?mint:ink);box(167,326,8,3,s.auto?ink:gold);
  if(s.eject>0) {
    const h=Math.max(1,Math.round(13*s.eject));
    ctx.save();ctx.beginPath();ctx.rect(82,246,117,h+2);ctx.clip();
    const y=236+h;
    oval(140,y+1,56,12,ink);oval(140,y,56,12,"#a3a6c8");
    oval(140,y,54,10,"#7578a2");
    poly("#e1eed7",140,y,179,y+7,164,y+9);
    poly("#f7bbee",140,y,164,y+9,150,y+10);
    poly("#adc9fd",140,y,114,y+9,126,y+10);
    oval(140,y,15,3,"#333457");oval(140,y,8,2,ink);
    ctx.restore();
  }
}

function ignition(s) {
  box(s.running?586:562,327,7,2,s.running?mint:gold);
  box(608,308,18,1,s.wiper?mint:edge);
  ctx.save();ctx.translate(579,338);ctx.rotate(s.running?-.42:.3);ctx.translate(-579,-338);
  box(572,337,13,3,ink);box(577,338,14,2,silver);
  key(585,333,16,11);box(594,338,4,3,ink);
  line(596,338,605,348,silver);line(605,348,602,354,silver);
  line(602,354,593,348,"#796b81");line(593,348,595,340,"#796b81");
  poly("#b8453f",599,353,605,349,619,366,604,368);
  line(603,353,607,360,gold,2);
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
const mainY=264;
const revX=393, speedX=464;
const tempX=349, fuelX=511;
const gaugeAngle=v=>Math.PI*(5/6+4/3*v);
function rim(x,y,r,lit) {
  disc(x,y+1,r+1,"#070810");
  disc(x,y,r,lit?"#865a49":"#89858a");
  disc(x,y+1,r-1,lit?"#432d30":"#44424b");
  disc(x,y,r-2,lit?"#21121c":"#111522");
  disc(x,y+1,r-4,lit?"#16101b":"#0b0e16");
}
// Optical alignment of the wider three-digit speed labels at the top and
// right of the arc. Tick marks still follow the linear mechanical scale.
const speedLabels=[
  [-18,7],[-21,1],[-19,-8],[-14,-15],[-6,-21],
  [5,-21],[13,-14],[17,-7],[18,1],[16,10]
];
function scales(lit) {
  const white=lit?"#ffc17d":"#f1ecdf", half=lit?"#e58848":"#adafb6";
  for(const x of [revX,speedX]) {
    const tach=x===revX, radius=tach?31:34;
    rim(x,mainY,radius,lit);
    const count=tach?40:36,major=tach?5:4;
    for(let k=0;k<=count;k++) {
      const a=gaugeAngle(k/count),u=Math.cos(a),v=Math.sin(a);
      const red=tach&&k>=32;
      const color=red?"#ff5e46":k%major?half:white;
      const r=radius-(k%major?5:8);
      line(x+u*r,mainY+v*r,x+u*(radius-3),mainY+v*(radius-3),color);
      if(k%major===0) {
        const i=k/major;
        const [lx,ly]=tach ? [u*18, i===0 ? 6 : v*18] : speedLabels[i];
        label(tach?i:i*20,x+lx,mainY-2+ly,color,1,true);
      }
      if(red&&k<count) {
        for(let j=0;j<5;j++) {
          const t=a+j*.022;
          line(x+Math.cos(t)*26,mainY+Math.sin(t)*26,x+Math.cos(t)*28,mainY+Math.sin(t)*28,"#d34a3a");
        }
      }
    }
    label(tach?"X1000":"KM/H",x,mainY+8,half,1,true);
  }
  // Odometer above a four-drum trip meter, with a physical reset pin.
  box(revX-14,277,29,9,"#57505a");box(revX-14,277,29,8,"#030608");
  box(revX-9,286,19,8,"#030608");box(revX+4,287,5,6,lit?"#eb955e":"#e3d3bb");
  // Outside air temperature on a small greygreen negative LCD.
  box(speedX-13,279,27,11,"#08070d");
  box(speedX-12,280,25,9,lit?"#533025":"#64705c");
  box(speedX-12,280,25,1,lit?"#401f1b":"#535d4a");
  for(const x of [fuelX,tempX]) {
    const fuel=x===fuelX;
    rim(x,273,12,lit);
    for(let i=0;i<=6;i++) {
      const a=3.76+i*.318, u=Math.cos(a), v=Math.sin(a);
      const r=i%3?9:7;
      line(x+r*u,276+r*v,x+10*u,276+10*v,(!fuel&&i===6)||(fuel&&i===0)?"#fe4a3e":white);
    }
    label(fuel?"E":"C",x-9,273,half);
    label(fuel?"F":"H",x+7,273,half);
  }
}
function needle(x,y,a,length,lit) {
  const cx=Math.cos(a), cy=Math.sin(a), u=x+cx*length,v=y+cy*length;
  const big=length>16;
  if(big) {
    line(x,y+1,x+cx*16,y+cy*16+1,"#05060c",2);
    line(x-cx*5,y-cy*5,x+cx*16,y+cy*16,"#d6422b",2);
    line(x+cx*15,y+cy*15,u,v,lit?"#ff9271":"#fa5947");
    line(x,y,x+cx*15,y+cy*15,lit?"#ffd299":"#ff946d");
    disc(x,y,4,"#11101a");disc(x,y,3,lit?"#893c2a":"#856d6b");disc(x,y+1,3,rubber);
  } else {
    line(x,y,u,v,lit?"#ffaf67":"#fc694a");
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
const pump=["11110010","10010001","11110111","11111001","11111001","11110110","11111000"];
const thermometer=["0001000","0001100","0001000","0001100","0011100","1100011","0011100"];
function instruments(s) {
  const lit=s.lights, temp=s.temp??.23, fuel=s.fuel??.92;
  const age=s.startAge??-1;
  const testing=age>=0&&age<1.2;
  const sweep=testing?Math.sin(Math.PI*age/1.2)**2:0;
  const white=lit?"#ffba6c":"#e5dece";
  ctx.drawImage(lit?layers.lit:layers.unlit,0,0);

  // The permanent meter counts whole kilometres. The trip drums resolve
  // tenths and may be reset independently.
  const travelled=Math.abs(s.travelled??s.distance);
  const odometer=String(Math.floor(travelled/1000)).padStart(6,"0").slice(-6);
  const trip=String(Math.floor((s.trip??travelled)/100)).padStart(4,"0").slice(-4);
  label(odometer,revX,279,white,1,true);
  label(trip.slice(0,3),revX-8,287,white);label(trip[3],revX+5,287,ink);
  disc(409,292,4,"#090b10");line(408,292,411,289,"#77717a",2);
  disc(411,289,3,"#776570");disc(411,290,3,"#221f31");box(409,288,4,1,"#a48a83");

  const lcd=lit?"#ffc976":"#111b1b";
  const degrees=Math.round(s.outsideTemp??18);
  label(degrees,speedX+2-String(degrees).length*4,282,lcd);
  box(speedX+3,282,3,3,lcd);box(speedX+4,283,1,1,lit?"#533025":"#64705c");
  label("C",speedX+7,282,lcd);

  // Keep the turn telltales in the upper bridge between the two large dials.
  for(const [cx,d] of [[416,-1],[440,1]]) {
    const on=(s.hazard||s.indicator===d)&&s.time%1<.55;
    if(on)oval(cx,229,7,5,"#33ff7045");
    const col=on?"#64ff87":"#213130";
    box(cx-3,228,7,3,col);poly(col,cx+d*5,229,cx,225,cx,234);
  }
  lampSymbol(428,229,s.lights?"#83e9a7":"#212835");
  label(s.auto?"AT":"MT",418,238,"#968a8a");
  label(s.gear<0?"R":(s.gear||"N"),429,238,s.gear<0?"#ff6952":mint);
  const rev=Math.min(1,s.rpm/8000),speed=Math.min(1,Math.abs(s.speed)/180);
  needle(revX,mainY,gaugeAngle(rev+(1-rev)*sweep),27,lit);
  needle(speedX,mainY,gaugeAngle(speed+(1-speed)*sweep),30,lit);
  needle(tempX,276,3.76+1.908*temp,9,lit);
  needle(fuelX,276,3.76+1.908*fuel,9,lit);
  warn(tempX,281,temp>.88?"#fe4236":white,thermometer);
  warn(fuelX,281,fuel<.15?"#ff5436":white,pump);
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
  ctx.globalAlpha=1-(s.inside?1:s.night)*.82;
  poly("#c3cbe118",341,270,361,242,391,230,450,228,478,231,502,246,516,265,477,249,407,242);
  poly("#ebd7bd13",375,287,406,231,419,231,386,292);
  poly("#ffecb010",390,292,422,231,425,232,394,294);
  ctx.restore();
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
    const right=side>0, dy=right?s.indicator*4:-9;
    const drop=0;
    // The arm dips behind the rim and rises to a knurled grip.
    line(60,drop,141,-17+dy,ink,9);
    line(right?60:103,drop,141,-17+dy,"#544756",6);
    line(right?60:103,4+drop,141,-13+dy,"#221d2e",4);
    ctx.translate(141,-20+dy);ctx.rotate(right?-.12:.19);
    key(0,0,39,16,"#292338","#867688");
    box(1,1,37,2,"#534559");box(18,12,20,3,"#1b1727");
    box(37,2,2,12,"#52455a");
    for(let i=0;i<5;i++)box(3+i*2,1,1,14,ink);
    box(14,0,1,16,ink);box(16,1,1,13,edge);
    box(18,2,19,2,"#54465a");
    if(right)lampSymbol(28,8,s.lights?mint:silver);
    else wipeSymbol(28,8,s.wiper?mint:silver);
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
function display(text,x,y,c) {
  text=String(text).toUpperCase().slice(0,14);
  x-=Math.floor(text.length*9/2);
  for(const ch of text) {
    const glyph=vfd[ch];
    if(glyph) {
      for(let j=0;j<5;j++) for(let i=0;i<4;i++) if(parseInt(glyph[j],16)&(8>>i))
        box(x+i*2,y+j*2,2,2,c);
    } else label(ch,x+1,y,c,2);
    x+=9;
  }
}
function stereo(s) {
  label(s.radioOn?"FM":"STBY",103,261,s.radioOn?mint:"#528883");
  if(!s.radioOn) {
    display("POWER OFF",166,270,"#60a49c");
    return;
  }
  for(let i=0;i<12;i++) box(135+i*4,261,3,5,s.volume*12>i?mint:"#36504e");
  label("VOL",119,261,mint);
  for(let i=0;i<10;i++) {
    const h=2+Math.floor(4*Math.abs(Math.sin(i*4.9+s.time*(6+i%3))));
    box(192+i*4,266-h,3,h,mint);
  }
  display(s.radio,166,270,mint);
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
  label("12V",x,top+1,heat?fire:silver,1,true);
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

function shifter(s) {
  const {x,y,u,v,gear}=stickPose(s);
  // The joint stays in the centre tunnel. The leather gaiter follows only
  // part of the lever's throw, and the chromed neck disappears in 2/4/R.
  const bx=322+Math.round(u*6-v*2);
  const collarX=Math.round(x*.48+bx*.52),collarY=421+Math.round(v*7);
  // Gathered leather, stitched to the rectangular trim in the foreground.
  poly(ink,200,450,264,404,393,409,418,450);
  poly("#755960",213,450,267,407,390,412,411,450);
  poly("#302637",219,450,270,410,384,414,405,450);
  poly("#0e0e1d",234,450,275,414,379,418,395,450);
  poly("#423349",243,450,280,416,collarX,collarY-13,377,422,389,450);
  poly("#201928",245,450,collarX-8,collarY-8,collarX+16,collarY-4,391,450);
  poly("#4b3a4d",247,450,collarX-11,collarY-3,collarX+5,collarY+6,344,450);
  poly("#2f2336",259,450,collarX-9,collarY-1,collarX-3,collarY+5,310,450);
  poly("#36283d",collarX+3,collarY,371,431,385,450,359,450);
  line(collarX+3,collarY+4,351,450,"#876272",2);
  line(collarX-8,collarY+1,250,450,"#966a66");
  line(collarX+5,collarY-2,377,433,"#6a4e5a",2);
  line(collarX+15,collarY+8,364,450,ink,2);
  oval(collarX,collarY+2,15,6,ink);
  oval(collarX,collarY+1,14,5,"#655164");
  oval(collarX,collarY,12,4,"#1b1827");
  const neckX=Math.round(x+(collarX-x)*.3),neckY=y+14;
  poly(ink,collarX-10,collarY,neckX-9,neckY,neckX+9,neckY,collarX+10,collarY);
  poly("#544354",collarX-7,collarY,neckX-7,neckY,neckX+5,neckY,collarX+5,collarY);
  line(collarX-5,collarY-1,neckX-5,neckY,"#d4ad9c",2);
  line(collarX+1,collarY-1,neckX+1,neckY,"#201a27",3);
  oval(collarX,collarY+2,9,2,"#262133");
  line(collarX-8,collarY+1,collarX-3,collarY+2,"#89707a");
  // A rounded leather grip seen from above and to its right. The small
  // shift diagram is stamped into the sloping top, above the stitched seam.
  ctx.save();ctx.translate(x,y);ctx.transform(1.16+.055*v,0,(collarX-x)/65,1.13+.055*v,0,0);
  poly(ink,-20,-5,-15,-14,-2,-18,12,-16,20,-9,22,1,19,10,11,23,-10,23,-19,10);
  poly("#684b57",-18,-6,-14,-13,9,-15,18,-9,20,2,16,12,10,20,-9,20,-17,8);
  poly("#322638",-17,-3,18,-7,19,4,15,11,10,20,-9,20,-16,9);
  poly("#1c1828",-17,0,-11,4,7,7,15,4,8,20,-8,20,-15,9);
  line(-12,8,-8,17,"#463144",2);line(16,4,11,15,"#775563");
  for(let i=0;i<5;i++)box(11-i,8+i*2,2,1,"#ad7969");
  oval(0,20,11,3,ink);oval(0,19,10,2,"#9d7c7c");oval(0,18,10,2,"#241d30");
  ctx.transform(1,-.09,-.05,1+.045*v,-1,-6);
  oval(0,1,20,12,"#221928");
  oval(0,0,19,12,"#91646d");
  oval(0,0,18,11,"#d4a397");
  oval(0,1,18,10,"#564354");
  oval(0,0,16,9,ink);oval(0,-1,15,8,"#261f31");
  line(-14,-6,-7,-9,"#ffe2ba");line(-6,-9,4,-10,"#e3ab95");
  // The diagram uses individual pixel strokes to stay legible at native size.
  ctx.restore();
  ctx.save();ctx.translate(x-1-Math.round((collarX-x)*.1),y-7);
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
  disc(0,0,126,ink);
  disc(0,0,124,"#856077");
  disc(0,1,124,"#664957");
  disc(0,2,123,"#302538");
  disc(0,1,121,"#493849");
  disc(0,2,120,"#372a3c");
  disc(0,2,118,"#292133");
  disc(0,2,116,"#211a2b");
  disc(0,2,113,"#171623");
  disc(0,1,109,"#693f51");
  disc(0,1,108,"#1a1221");
  ctx.globalCompositeOperation="destination-out";
  disc(0,0,107,ink);
  ctx.globalCompositeOperation="source-over";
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
    line(Math.cos(a)*110,Math.sin(a)*110,Math.cos(a+.016)*112,Math.sin(a+.016)*112,"#a96152");
    box(Math.cos(a)*109,Math.sin(a)*109,1,1,ink);
    if(i%3===0) line(Math.cos(a)*119,Math.sin(a)*119,Math.cos(a+.018)*119,Math.sin(a+.018)*119,"#382a3c");
  }
  for(const a of [-.67,.67,2.33,-2.33]) {
    ctx.save();ctx.rotate(a);
    box(-1,-124,2,18,"#19131f");box(1,-122,1,14,"#785061");
    ctx.restore();
  }
  // Center stripe for straightening after a bend.
  box(-5,-124,11,19,ink);box(-4,-124,9,18,"#a64938");
  box(-4,-123,9,6,"#ea7545");box(-4,-123,9,2,"#ffb181");
  box(-4,-109,9,2,"#672539");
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
    poly(rubber,47,-12,79,-18,76,-9,47,-4);
    line(48,-4,76,-9,"#957888");
    disc(85,-18,3,ink);disc(85,-19,2,"#92868b");box(84,-19,3,1,navy);
    line(97,-46,91,-29,mauve);
    line(102,-51,97,-45,mauve);
    ctx.restore();
  }
  poly(ink,-27,17,27,17,16,105,23,111,-23,111,-16,105);
  poly("#806371",-23,18,23,18,13,105,-13,105);
  poly("#493a4d",-20,24,19,24,10,106,-10,106);
  poly("#211d2b",-9,43,9,43,6,92,-6,92);
  poly(ink,-47,-15,-39,-28,-24,-32,24,-32,39,-28,47,-15,46,4,27,31,17,37,-17,37,-27,31,-46,4);
  poly("#805566",-45,-16,-39,-26,-24,-30,24,-30,39,-26,45,-16,44,3,24,28,-24,28,-44,3);
  poly("#443346",-45,-13,-39,-24,-24,-28,24,-28,39,-24,45,-13,44,3,24,28,-24,28,-44,3);
  poly("#2c2437",-44,-9,-39,-20,-24,-25,24,-25,40,-20,44,-9,42,4,20,30,-20,30,-42,4);
  poly("#221d2c",-41,2,-25,4,-15,14,15,14,25,4,41,2,20,29,-20,29);
  for(let j=0;j<40;j++) {
    const xx=34*Math.sin(j*123.7), yy=-22+Math.abs(38*Math.cos(j*3.42));
    box(xx,yy,1,1,j%2?"#3d2e41":"#251e30");
  }
  for(const side of [-1,1]) {
    ctx.save();ctx.scale(side,1);
    line(23,18,36,5,"#191426");line(24,18,37,5,"#5e4253");
    line(20,-24,34,-21,"#6e5061");
    box(26,-5,3,3,"#745967");
    poly("#745967",29,-5,33,-8,33,1,29,-2);
    box(34,-6,1,5,"#745967");
    ctx.restore();
  }
  // A chromed mountain insignia above an embossed airbag legend.
  oval(0,-5,18,11,ink);oval(0,-6,17,10,"#a68a89");oval(0,-5,15,9,"#453749");
  oval(0,-5,12,7,"#1a1b2b");disc(4,-8,3,"#f89051");
  poly(silver,-11,-2,-4,-10,2,-4,6,-7,12,-2);
  poly("#5e5164",-8,-2,-4,-7,0,-2);
  box(-8,-15,15,1,"#ffe0b6");
  label("SRS AIRBAG",0,18,"#655365",1,true);
}

function wipers(t) {
  for(const [x,reach] of [[462,331],[793,344]]) {
    const a=.035+t*1.18, ux=-Math.cos(a),uy=-Math.sin(a);
    const tx=x+ux*reach,ty=222+uy*reach*.82;
    const bx=x+ux*reach*.24,by=222+uy*reach*.24*.82;
    const cx=x+ux*reach*.58,cy=222+uy*reach*.58*.82;
    line(tx,ty,bx,by,ink,3);line(tx,ty,bx,by,"#615568");
    line(cx,cy,x,224,"#1a1827",4);line(cx,cy+1,x,225,"#463647");
    box(cx-5,cy-1,11,6,ink);box(cx-4,cy-1,8,2,"#5f5567");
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
function rearHousing() {
  poly(ink,309,0,340,0,351,22,331,27);
  poly("#403648",314,0,327,0,342,21,333,22);
  poly("#241f32",329,0,337,0,347,19,341,20);
  poly(ink,...mirrorContour(0,4));
  poly("#684e62",...mirrorContour(0));
  poly("#262032",...mirrorContour(1));
  poly(ink,...mirrorContour(3));
  poly("#473f52",...mirrorContour(5,1));
  poly(ink,340,66,360,64,357,72,339,74);
  line(341,68,356,67,"#776771",2);
}
function mirror(s) {
  ctx.drawImage(layers.rear,0,0);
  ctx.save();
  ctx.clip(layers.glass);
  ctx.translate(95,7);ctx.scale(1.28,1.24);
  const y=13;
  reflect(ctx,s,{dir:0,x:133,y:0,w:140,h:56,horizon:26,focus:88,vp:199});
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
  if(s.mirrorDim)line(340,71,356,69,"#7dabb5",2);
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
  ctx.drawImage(layers.charms[s.charm],-24,-24);
  ctx.restore();
}

function makeLayer(w,h,paint) {
  const canvas=document.createElement("canvas");
  canvas.width=w;canvas.height=h;
  ctx=canvas.getContext("2d");paint();
  return canvas;
}
let layers;
export function drawCockpit(context,s) {
  if(!layers) layers={
    rear:makeLayer(448,80,rearHousing),
    glass:new Path2D("M"+mirrorContour(6).join(" ")+"Z"),
    hood:makeLayer(640,360,binnacle),
    stack:makeLayer(252,360,centerStack),
    controls:document.createElement("canvas"),
    lit:makeLayer(640,360,()=>scales(true)),
    unlit:makeLayer(640,360,()=>scales(false)),
    wheel:makeLayer(256,256,wheel),
    charms:[0,1,2].map(style=>makeLayer(48,56,()=>{ctx.translate(24,24);charm(style);}))
  };
  ctx=context;
  ctx.save();ctx.imageSmoothingEnabled=false;
  wipers(s.wiper);
  drawSides(ctx,s);
  drawBody(ctx,s);
  if(layers.controls.width!==252){layers.controls.width=252;layers.controls.height=360;}
  ctx=layers.controls.getContext("2d",{willReadFrequently:true});
  ctx.clearRect(0,0,252,360);ctx.drawImage(layers.stack,0,0);
  ctx.save();ctx.globalCompositeOperation="source-atop";
  ctx.globalAlpha=s.inside?.47:s.night*.32;
  box(0,204,252,156,"#050825");ctx.restore();
  stereo(s);lighter(s.lighter,s.spark>0);accessories(s);
  const drift=s.steer*4;
  poly("#e7ffd51d",104+drift,282,123+drift,258,144+drift,258,125+drift,282);
  ctx=context;
  consoleFace.paint(ctx,layers.controls,42,204,210,156);
  // The cluster is recessed behind the steering column. Its needles never
  // rotate with the wheel. The rim and nearer shifter overlap the trim.
  ctx.save();ctx.translate(211,39);
  ctx.drawImage(layers.hood,0,0);instruments(s);
  ctx.restore();
  ctx.save();ctx.translate(232,40);
  ignition(s);
  ctx.restore();
  ctx.save();ctx.translate(211,40);stalks(s);ctx.restore();
  ctx.save();ctx.translate(rimPosition.x,rimPosition.y+(s.horn?2:0));
  ctx.scale(1.26,1.285);ctx.rotate(s.steer*2.35);
  ctx.drawImage(layers.wheel,-128,-128);ctx.restore();
  shifter(s);
  mirror(s);pendant(s);
  ctx.restore();
}
const switches=[
  [132,208,166,237,"hazard"],[63,238,239,253,"eject"],
  [55,313,97,358,"ac"],[97,313,139,358,"fan"],
  [58,253,239,286,"radio"],
  [62,286,88,309,"volDown"],[88,286,113,309,"volUp"],
  [183,286,211,309,"prev"],[211,286,240,309,"next"],
  [139,313,183,358,"auto"],[183,312,238,359,"lighter"]
];
export function hitTest(x,y,s) {
  if(Math.abs(x-charmX-cord*Math.sin(s.swing))<=26 &&
    Math.abs(y-charmY-cord*Math.cos(s.swing)-4)<=31)return "charm";
  const [u,v]=rearFace.uv(x,y);
  if((u>=0&&u<=1&&v>=0&&v<=1)||(x>=332&&x<=366&&y>=58&&y<=78))return "mirror";
  const knob=stickPose(s);
  if(Math.hypot(x-knob.x,y-knob.y)<27||(y>=411&&x>=273&&x<=374))return "shifter";
  if(x>608&&x<631&&y>318&&y<341)return "trip";
  const r=Math.hypot(x-rimPosition.x,(y-rimPosition.y)*.98);
  if(r<55)return "horn";
  if(x>=790&&x<863&&y>357)return "ignition";
  if(x>=779&&x<831&&y>=311&&y<357)return "lights";
  if(x>=457&&x<505&&y>=304&&y<=338)return "wiper";
  if(r>=114&&r<=164)return "wheel";

  if(x>895&&y>=362)return "window";
  if(x>867&&y>=306&&y<362)return "door";
  if(x>928&&y>250&&y<306)return "lock";
  const p=consolePoint(x,y);
  for(const [l,t,right,b,action] of switches)if(p.x>=l&&p.x<right&&p.y>=t&&p.y<b)return action;
  return inGlovebox(x,y) ? "world" : null;
}
