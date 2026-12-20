import {clamp} from "./road.js";
import {toned} from "./layers.js";
import {light} from "./light.js";
import {leftEdge,rightEdge} from "./frame.js";

const ink="#1e2034", navy="#343248", steel="#74748b", silver="#aba5a2";
const pine="#37423e", sage="#59654e", olive="#848056", khaki="#b49b67", straw="#e4c68b";
const white="#fff4d2",warm="#ffdc91",gold="#ffae39",red="#e94236",orange="#ff7439",rust="#8d3634";
const font={
  A:[14,17,17,31,17,17,17], C:[15,16,16,16,16,16,15], E:[31,16,16,30,16,16,31],
  G:[15,16,16,23,17,17,15], H:[17,17,17,31,17,17,17], I:[31,4,4,4,4,4,31],
  K:[17,18,20,24,20,18,17], N:[17,25,25,21,19,19,17], O:[14,17,17,17,17,17,14],
  P:[30,17,17,30,16,16,16], S:[15,16,16,14,1,1,30], T:[31,4,4,4,4,4,4],
  W:[17,17,17,21,21,21,10], "0":[14,17,19,21,25,17,14], "1":[4,12,4,4,4,4,14],
  "2":[14,17,1,2,4,8,31], "3":[30,1,1,14,1,1,30], "4":[2,6,10,18,31,2,2],
  "5":[31,16,16,30,1,1,30], "6":[14,16,16,30,17,17,14], "7":[31,1,2,4,4,4,4],
  "8":[14,17,17,14,17,17,14], "9":[14,17,17,15,1,1,14]
};

// Paint static parts once. The boom and the road-facing and return walls
// are projected separately, so neither the signal nor the guard tilts.
let art;
function assemble() {
  const parts={};
  let p;
  function sheet(id,w,h) {
    const a=document.createElement("canvas");
    a.width=w;a.height=h;p=a.getContext("2d");
    parts[id]=a;
  }
  function box(x,y,w,h,col) {
    p.fillStyle=col;
    p.fillRect(Math.round(x),Math.round(y),w,h);
  }
  function line(x,y,u,v,col,w=1) {
    const n=Math.max(1,Math.abs(u-x),Math.abs(v-y));
    for(let j=0;j<=n;j++)box(x+(u-x)*j/n,y+(v-y)*j/n,w,w,col);
  }
  function oval(x,y,r,h,col) {
    for(let i=-h;i<=h;i++) {
      const a=Math.round(r*Math.sqrt(1-i*i/(h*h)));
      box(x-a,y+i,a*2+1,1,col);
    }
  }
  function text(label,x,y,k,col) {
    for(const ch of label) {
      font[ch]?.forEach((row,i)=>{
        for(let j=0;j<5;j++)if(row&(16>>j))box(x+j*k,y+i*k,k,k,col);
      });
      x+=k*6;
    }
  }
  function stripes(x,y,w,h) {
    box(x,y,w,h,ink);
    for(let j=2;j<h-2;j++) {
      const d=Math.floor((h-j)*.63);
      for(let i=-20;i<w;i+=24) {
        const left=Math.max(i+d,2),right=Math.min(i+d+12,w-2);
        if(right>left)box(x+left,y+j,right-left,1,j===2?warm:gold);
      }
    }
  }
  function timber(x,y,w,h) {
    box(x,y,w,h,ink);
    box(x+1,y,w-3,h,sage);
    box(x+1,y,2,h,khaki);
    box(x+w-4,y,2,h,pine);
    for(let j=y+6;j<y+h;j+=21)box(x+3,j,2,2,ink);
  }

  // Prefabricated shelter with a striped sheet-metal awning, illuminated
  // counter, supply shelves, a field radio and a pinned route diagram.
  sheet("hut",260,300);
  box(10,56,240,244,ink);
  box(13,62,234,225,sage);
  for(let x=14;x<246;x+=12) {
    box(x,62,10,225,olive);
    box(x+1,62,2,224,khaki);
    box(x+7,62,2,224,"#38304236");
  }
  box(15,62,230,49,"#25172d82");
  for(const x of [13,235])timber(x,61,12,227);
  for(const y of [256,280]) {
    box(11,y,238,8,pine);
    box(11,y,238,2,khaki);
    for(let x=16;x<249;x+=16)box(x,y+4,2,2,ink);
  }
  box(9,286,242,6,steel);
  box(9,286,242,2,silver);
  box(5,294,250,6,navy);
  box(23,103,150,120,ink);
  box(28,107,139,106,pine);
  box(32,111,131,99,"#815041");
  box(33,119,129,60,"#cc8150");
  for(const x of [34,65,97,128]) {
    box(x,119,27,60,"#efac61");
    box(x+1,120,25,38,warm);
    box(x+3,121,20,15,white);
    line(x,140,x+18,122,"#fffcec66",3);
  }
  for(let x=39;x<90;x+=6) {
    const y=154+(x%9);
    box(x,y,5,180-y,pine);
    box(x+1,y+3,2,5,straw);
  }
  box(32,178,131,6,ink);
  box(94,111,5,96,pine);
  box(107,178,48,25,ink);
  box(110,180,41,19,navy);
  for(let j=0;j<4;j++)box(112,182+4*j,17,1,steel);
  box(133,181,16,6,gold);
  box(136,182,10,2,warm);
  for(const x of [136,145])oval(x,194,3,3,ink);
  line(145,178,151,148,ink,2);
  box(26,207,146,16,navy);
  box(20,208,159,7,ink);
  box(20,208,159,2,straw);
  box(41,201,37,7,khaki);
  box(43,202,32,3,white);
  box(178,105,54,176,pine);
  box(181,108,47,167,sage);
  box(184,114,41,51,ink);
  for(let i=0;i<6;i++) {
    box(186,117+i*8,37,5,olive);
    box(186,117+i*8,37,1,straw);
  }
  box(185,177,37,46,straw);
  for(let i=0;i<4;i++)box(188,181+i*3,19+i*3,1,navy);
  line(187,214,202,194,red,2);
  line(202,194,216,218,red,2);
  line(191,200,216,207,steel);
  for(const x of [187,218])box(x,179,2,2,rust);
  box(213,231,10,4,ink);
  box(214,231,9,2,silver);
  stripes(29,232,136,19);
  box(16,68,229,32,ink);
  box(19,70,223,26,"#8b302e");
  box(20,70,222,2,orange);
  text("CHECK POINT",34,73,3,white);
  for(let y=21;y<=54;y++) {
    const a=Math.floor((54-y)*.49);
    box(a,y,260-2*a,1,ink);
    box(a+3,y,254-2*a,1,sage);
    for(let x=20;x<246;x+=14)box(x+(x-130)*(y-21)/280,y,4,1,olive);
  }
  box(0,54,260,13,ink);
  box(0,54,260,7,pine);
  box(0,54,260,2,khaki);
  for(const x of [32,203]) {
    box(x,57,26,9,ink);
    box(x+2,60,22,4,warm);
    box(x+4,61,18,2,white);
  }
  box(119,8,22,14,red);
  box(122,5,16,15,orange);
  box(123,7,5,11,warm);
  box(116,19,28,4,ink);
  box(116,20,28,1,steel);
  box(214,0,2,22,ink);
  line(202,4,226,4,navy,2);
  for(let x=204;x<=225;x+=5)line(x,1,x,8,navy);

  sheet("side",210,246);
  box(0,0,210,246,ink);
  box(0,9,207,224,pine);
  for(let x=2;x<205;x+=11) {
    box(x,18,7,200,sage);
    box(x,18,2,199,olive);
  }
  for(const x of [20,112]) {
    box(x,56,75,87,ink);
    box(x+4,60,67,78,navy);
    for(let i=0;i<6;i++) {
      box(x+6,62+i*12,62,7,steel);
      box(x+7,62+i*12,60,4,"#50404b");
    }
    box(x+34,57,6,84,ink);
  }
  box(0,0,210,3,olive);
  box(0,219,210,4,khaki);
  stripes(15,178,175,17);

  sheet("barrier",154,92);
  for(const x of [15,121]) {
    line(x+6,31,x-5,86,ink,8);
    line(x+6,31,x-5,86,steel,4);
    line(x+6,31,x+12,86,navy,7);
    box(x-5,85,28,7,ink);
    box(x,12,18,12,rust);
    oval(x+8,10,8,9,orange);
    oval(x+7,8,5,5,gold);
    box(x+4,6,4,3,white);
  }
  stripes(0,23,154,29);
  stripes(8,59,138,16);
  for(const x of [10,137])for(const y of [29,43])box(x,y,4,4,silver);
  sheet("cone",40,68);
  box(0,61,40,7,ink);
  box(2,59,36,5,rust);
  for(let j=2;j<60;j++) {
    const r=3+Math.floor(j*.18),band=(j>13&&j<22)||(j>35&&j<46);
    box(20-r,j,r*2,1,band?silver:rust);
    box(21-r,j,1+r,1,band?white:orange);
    box(23-r,j,2,1,band?white:gold);
  }


  sheet("post",46,210);
  box(7,81,32,122,ink);
  box(9,84,28,112,olive);
  box(10,85,3,107,khaki);
  box(28,85,8,108,sage);
  box(11,121,24,48,navy);
  box(13,123,20,44,steel);
  stripes(10,171,26,18);
  for(let i=0;i<5;i++)box(15,128+i*4,16,2,ink);
  box(14,155,17,8,warm);
  box(16,157,7,4,rust);
  box(1,196,44,14,ink);
  box(3,196,39,5,steel);
  box(18,57,10,37,navy);
  box(19,58,2,33,silver);
  box(6,0,34,68,ink);
  box(8,1,30,65,navy);
  box(10,3,2,60,steel);
  for(const y of [19,49]) {
    oval(23,y,14,14,ink);
    oval(23,y,10,10,y===19?"#60262d":"#21433e");
    box(9,y-13,28,3,pine);
    box(9,y-14,26,1,sage);
    box(10,y+13,26,1,steel);
  }
  sheet("boom",365,16);
  box(0,0,365,16,ink);
  box(0,1,364,13,silver);
  box(0,1,363,10,white);
  for(let x=6;x<355;x+=46) {
    for(let j=1;j<=13;j++)box(x+9-Math.floor(.7*j),j,22,1,j===1?orange:j<10?red:rust);
    box(x+9,4,11,2,"#ffd090a0");
    box(x+33,4,2,2,steel);
  }
  box(359,0,6,16,ink);
  box(360,2,4,11,red);
  for(let i=0;i<3;i++) {
    const color=[red,gold,"#57efaa"][i];
    sheet("sign"+i,144,58);
    box(0,4,144,50,ink);
    box(4,0,136,58,ink);
    box(3,5,138,48,color);
    box(6,3,132,52,color);
    box(7,8,130,42,ink);
    box(10,6,124,46,ink);
    box(10,7,124,2,navy);
    for(let x=14;x<=130;x+=8) {
      box(x,10,3,2,color);
      box(x,46,3,2,color);
    }
    if(i===0)text("STOP",15,13,5,white);
    if(i===1)text("WAIT",13,18,3,warm);
    if(i===2)text("GO",44,12,5,color);
  }
  for(let j=0;j<10;j++) {
    sheet("digit"+j,15,21);
    text(String(j),0,0,3,white);
  }

  // Three gestures share the same stance: halt, consult the paper pass,
  // and wave the car through. White gloves stay readable at night.
  for(let i=0;i<5;i++) {
    sheet("guard"+i,136,186);
    for(const x of [35,63]) {
      const step=x===35?-4:4;
      line(x,103,x+step,155,ink,18);
      line(x+2,102,x+step+2,145,pine,14);
      line(x+3,108,x+step+3,145,sage,7);
      box(x+step,148,18,33,ink);
      box(x+step+3,149,6,22,navy);
      box(x+step+2,152,13,2,steel);
      box(x-4+step*2,177,24,8,ink);
      box(x-1+step*2,178,14,2,steel);
    }
    box(31,47,52,67,ink);
    box(34,45,45,66,pine);
    box(35,46,36,64,sage);
    box(36,47,7,58,olive);
    for(const x of [38,61]) {
      box(x,64,15,14,pine);
      box(x,64,15,5,khaki);
      box(x+5,68,3,2,straw);
    }
    line(38,46,72,89,ink,7);
    line(38,46,72,89,olive,5);
    line(39,46,73,89,white,2);
    box(30,90,54,11,ink);
    box(31,92,52,3,navy);
    box(51,91,11,8,khaki);
    box(53,93,7,4,ink);
    line(30,48,18,77,ink,15);
    line(30,49,20,77,olive,11);
    line(20,78,36,91,ink,13);
    line(20,77,36,90,sage,10);
    const check=i===1||i===2;
    const wave=i>=3;
    if(check) {
      box(28,62,39,41,ink);
      box(30,64,35,36,khaki);
      box(32,66,31,31,white);
      for(let y=70;y<=90;y+=4)box(36,y,21,1,steel);
      box(41,63,13,6,pine);
    }
    oval(38,90,7,7,white);
    const x=check?60:wave?117:103,y=check?i===1?76:81:wave?i===3?55:69:27;
    line(77,48,94,65,ink,15);
    line(78,50,95,66,sage,11);
    line(83,56,87,60,white,12);
    line(94,67,x-6,y,ink,14);
    line(95,68,x-4,y,sage,10);
    line(95,68,x-4,y,olive,4);
    if(!wave&&!check) {
      for(let j=0;j<4;j++)box(x-6+j*4,y-14+j%2*2,3,15,white);
      box(x-11,y-3,6,8,white);
    }
    oval(x,y,8,8,silver);
    oval(x-1,y-1,7,7,white);
    const dy=check?3:0;
    oval(57,29+dy,18,21,ink);
    box(41,22+dy,30,19,"#bc6e51");
    box(44,26+dy,23,17,"#e39862");
    box(47,40+dy,17,5,"#e39862");
    for(const x of [44,60]) {
      box(x,28+dy,9,3,ink);
      box(x+2,31+dy,3,3,ink);
    }
    box(55,33+dy,3,4,straw);
    box(52,39+dy,9,2,rust);
    box(44,47+dy,23,5,navy);
    oval(56,15+dy,24,13,ink);
    oval(55,14+dy,22,11,sage);
    box(34,16+dy,44,5,pine);
    box(36,18+dy,41,2,khaki);
    box(33,22+dy,49,4,ink);
    box(38,23+dy,33,1,steel);
    box(52,13+dy,9,7,gold);
    box(54,14+dy,5,4,white);
  }
  return parts;
}


export function drawCheckpoint(c,s,cam,item,mist,night) {
  const {z,checkpoint:gate}=item;
  if(z<1.1||z>232)return;
  art ||= assemble();
  const lift=clamp(gate.lift);
  const checking=gate.phase==="checking";
  const open=(gate.phase==="open"||gate.phase==="cleared")&&lift>.93;
  const time=s.reducedMotion?0:s.time;
  const alpha=c.globalAlpha;
  const power=alpha*clamp(1-mist*.64);
  const anchor=(offset,d=0,h=0)=>{
    const {x,y,f}=cam.project(z+d);
    return {x:x+offset*f,y:y-h*f,f};
  };
  const texture=name=>toned(art[name],mist,night*.82);
  const {round,max,min}=Math;
  function sprite(name,point,width,height) {
    const w=max(1,round(width*point.f)),h=max(1,round(height*point.f));
    c.drawImage(texture(name),round(point.x-w*.5),round(point.y)-h,w,h);
  }
  // Extrude the edges visible from the driver's seat. Project both ends
  // of each return so the near signal box foreshortens like the hut.
  function edge(x,d,w,h,dy,depth,shade,cap){
    const a=anchor(x,d,h),b=anchor(x+w,d,h),p=anchor(x,d+depth,h),q=anchor(x+w,d+depth,h);
    const up=(p,n)=>({x:p.x,y:p.y-n*p.f});
    function plane(a,b,p,q,col){
      c.fillStyle=col;c.beginPath();
      c.moveTo(round(a.x),round(a.y));c.lineTo(round(b.x),round(b.y));
      c.lineTo(round(q.x),round(q.y));c.lineTo(round(p.x),round(p.y));
      c.closePath();c.fill();
    }
    const side=(l,r)=>{
      const u=up(l,dy),v=up(r,dy);
      plane(l,r,u,v,shade);
    };
    if(q.x>b.x)side(b,q);
    if(p.x<a.x)side(a,p);
    if(cap&&p.y-dy*p.f<a.y-dy*a.f)
      plane(up(a,dy),up(b,dy),up(p,dy),up(q,dy),cap);
  }
  function bulb(a,r,col,intensity=1) {
    const n=max(1,round(r*a.f));
    light(c,a.x,a.y,n*5,n*4,col,power*intensity*.93);
    light(c,a.x,a.y,n*7,n,col,power*intensity*.52);
    c.globalAlpha=power;
    c.fillStyle=col;
    c.fillRect(round(a.x)-n,round(a.y)-n,2*n,2*n);
    c.fillStyle=white;
    c.fillRect(round(a.x-n*.55),round(a.y-n*.55),n,n);
    c.globalAlpha=alpha;
  }

  c.save();
  c.beginPath();c.rect(leftEdge,0,rightEdge-leftEdge,270);c.clip();
  c.imageSmoothingEnabled=false;
  const base=anchor(-6.08,1.8);
  const a=anchor(-4.88,1.8),b=anchor(-4.88,4.05);
  if(b.x>a.x&&b.x>leftEdge) {
    const side=texture("side");
    for(let x=max(leftEdge,round(a.x));x<min(rightEdge,round(b.x));x++) {
      const t=clamp((x+.5-a.x)/(b.x-a.x)),f=a.f+t*(b.f-a.f);
      const col=min(side.width-1,Math.floor(t*b.f/f*side.width));
      const y=round(a.y+(b.y-a.y)*t),h=max(1,round(2.46*f));
      c.drawImage(side,col,0,1,side.height,x,y-h,1,h);
    }
  }
  c.fillStyle="#18132899";
  c.fillRect(round(base.x-1.4*base.f),round(base.y-1),round(3.3*base.f),max(1,round(.14*base.f)));
  sprite("hut",base,2.6,3);
  for(const x of [-6.93,-5.22])light(c,base.x+(x+6.08)*base.f,base.y-2.38*base.f,
    base.f*.8,base.f*.5,"#ffb060",power*(.18+night*.72));
  light(c,base.x-.28*base.f,base.y-1.5*base.f,base.f*1.39,base.f*1.2,"#fd9a4c",power*night*.51);
  if(!open&&(s.reducedMotion||time%1.3<.68))bulb(anchor(-6.08,1.8,2.86),.078,"#ff6c29");
  for(const x of [-6.33,-5.27])edge(x-.04,.54,.08,0,.61,.43,navy);
  edge(-7.31,.54,1.54,.4,.29,.11,ink,khaki);
  edge(-7.23,.54,1.38,.17,.16,.11,ink,steel);
  sprite("barrier",anchor(-6.54,.54),1.54,.92);
  for(const x of [-7.08,-5.98])bulb(anchor(x,.54,.82),.05,"#ff9129",.5);
  for(const d of [5.5,3.2,1]){
    edge(-.41,d,.36,0,.06,.36,ink,rust);
    sprite("cone",anchor(-.23,d),.36,.61);
  }
  const pose=checking?1+Math.floor(time*2)%2:open?3+Math.floor(time*2)%2:0;
  sprite("guard"+pose,anchor(-4.55,.18),1.36,1.86);
  const pivot=anchor(-3.82,0,1.08);
  const angle=lift*Math.PI*.486;
  const f=pivot.f;
  const foot=anchor(-3.82);
  edge(-4.04,0,.44,0,.14,.42,ink,steel);
  edge(-3.98,0,.32,.14,1.15,.33,pine,sage);
  edge(-3.87,0,.10,1.29,.13,.11,navy);
  edge(-3.99,0,.34,1.42,.68,.27,ink);
  sprite("post",foot,.46,2.10);
  if(s.wet>.15) {
    light(c,foot.x,foot.y+f*.25,f*.25,f*.73,open?"#50ffb1":"#fe483a",power*s.wet*.54);
  }
  c.save();
  c.translate(round(pivot.x),round(pivot.y));
  c.rotate(-angle);
  c.drawImage(texture("boom"),0,round(-f*.08),round(3.65*f),max(1,round(f*.16)));
  c.restore();
  // The signal is bolted to the near side of the mechanism. Its lenses
  // must stay in front of the arm even when the barrier is vertical.
  if(lift>.45) {
    const w=max(1,round(.46*f)),h=max(1,round(2.1*f));
    c.drawImage(texture("post"),0,0,46,72,round(foot.x-w*.5),round(foot.y)-h,w,max(1,round(h*72/210)));
  }
  const signal=anchor(-3.82,0,open?1.61:1.91);
  bulb(signal,.083,open?"#30ff92":"#ff3526");
  const hinge=max(1,round(f*.108));
  c.fillStyle=ink;
  c.fillRect(round(pivot.x-hinge),round(pivot.y-hinge),2*hinge,2*hinge);
  c.fillStyle=silver;
  c.fillRect(round(pivot.x-hinge*.55),round(pivot.y-hinge*.55),hinge,hinge);
  // A free-hanging panel stays upright as its clamp travels along the arc.
  const sx=-3.82+2.06*Math.cos(angle),sh=.74+2.06*Math.sin(angle);
  const sign=anchor(sx,0,sh);
  if(sign.y>0){
    edge(sx-.72,0,1.44,sh,.58,.055,navy,steel);
    const panel=art["sign"+(open?2:checking?1:0)];
    const w=max(1,round(1.44*f)),h=max(1,round(.58*f));
    c.drawImage(toned(panel,mist,0),round(sign.x-w*.5),round(sign.y)-h,w,h);
    if(checking){
      const seconds=min(99,max(0,Math.ceil(gate.remaining||0)));
      for(const [x,n] of [[.25,Math.floor(seconds/10)],[.44,seconds%10]]) {
        c.drawImage(toned(art["digit"+n],mist,0),round(sign.x+(x-.075)*f),
          round(sign.y-.4*f),max(1,round(.15*f)),max(1,round(.21*f)));
      }
    }
    light(c,sign.x,sign.y-.27*f,.9*f,.4*f,open?"#55ffb3":checking?"#ff9d23":"#ff4931",power*night*.36);
  }
  c.restore();
}
