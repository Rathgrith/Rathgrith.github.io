import { frame as viewport } from "./frame.js";
// Eye-space metres, looking along +Z. Positive Y is down. The same lens projects
// the lane markings, dashboard, door rails and the H-pattern in the cabin.
import { passengerTextures } from "./passenger.js";
import { box, line } from "./sky.js";
import { hash } from "./road.js";

export const lens={x:642,y:130,f:438};
export const wheel={x:lens.x,y:386,r:153};
export const project=([x,y,z])=>[lens.x+x*lens.f/z,lens.y+y*lens.f/z];
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
const dot=([a,b,c],[x,y,z])=>a*x+b*y+c*z;

// A ray-plane inverse is shared by the controls and the renderer. Nearest
// texels are looked up once, so all the tiny printed markings stay pixel sharp.
function plane(origin,across,down) {
  const axisU=cross(down,origin),axisV=cross(origin,across),normal=cross(across,down);
  function uv(x,y) {
    const ray=[x-lens.x,y-lens.y,lens.f], depth=dot(normal,ray);
    return [dot(axisU,ray)/depth,dot(axisV,ray)/depth];
  }
  function point(u,v) {return project(origin.map((n,i)=>n+across[i]*u+down[i]*v));}
  const corners=[point(0,0),point(1,0),point(1,1),point(0,1)];
  const xs=corners.map(p=>p[0]),ys=corners.map(p=>p[1]);
  const x0=Math.floor(Math.min(...xs)),y0=Math.floor(Math.min(...ys));
  const w=Math.ceil(Math.max(...xs))-x0,h=Math.ceil(Math.max(...ys))-y0;
  let frame,canvas,indices;
  function paint(target,src,x=0,y=0,width=src.width,height=src.height){
    if(!canvas){
      canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;
      frame=new ImageData(w,h);
      const list=[];
      for(let j=0;j<h;j++)for(let i=0;i<w;i++){
        const [u,v]=uv(x0+i+.5,y0+j+.5);
        if(u>=0&&u<1&&v>=0&&v<1)list.push(j*w+i,Math.floor(u*width)+width*Math.floor(v*height));
      }
      indices=new Uint32Array(list);
    }
    const source=new Uint32Array(src.getContext("2d").getImageData(x,y,width,height).data.buffer);
    const out=new Uint32Array(frame.data.buffer);
    for(let i=0;i<indices.length;i+=2)out[indices[i]]=source[indices[i+1]];
    canvas.getContext("2d").putImageData(frame,0,0);
    target.drawImage(canvas,x0,y0);
  }
  return {uv,point,paint,corners};
}
// The right edge of the rear-view mirror is closer to the driver. Its case
// is tilted, but the reflected horizon stays level in the glass.
export const rearFace=plane([-.505,-.141,.596],[.265,0,-.085],[.006,.059,-.004]);
export const charmMount=rearFace.point(.57,.93);

// Here (u, v) are signed H-gate coordinates, with neutral at (0, 0).
// Forward slots are higher and further away. Near slots lie further left.
export const lever=plane([-.316,.274,.452],[.023,0,0],[0,.007,-.009]);

// The stack sits just proud of the passenger fascia. The pad and glovebox
// share the same lip, so the latch cannot shear away from the wood trim.
export const consoleFace=plane([-.645,.193,.789],[.33,0,-.033],[.012,.192,-.027]);
const airbag=plane([-.949,.224,.842],[.373,0,-.08],[0,.115,-.022]);
const glovebox=plane([-.949,.339,.82],[.373,0,-.08],[.004,.138,.012]);
export function consolePoint(x,y){
  const [u,v]=consoleFace.uv(x,y);
  return {x:42+u*210,y:204+v*156};
}
export function inGlovebox(x,y){
  const [u,v]=glovebox.uv(x,y);
  return u>0&&u<1&&v>0&&v<1;
}

// Both outboard registers use a single local texture. Project the complete
// bezel, slots and adjuster together after drawing the adjoining dashboard.
const farVent=plane([-1.034,.228,.841],[.083,0,-.011],[.009,.069,-.017]);
const nearVent=plane([.232,.2,.72],[.076,0,-.022],[.009,.078,-.012]);
function registerTexture(){
  const part=document.createElement("canvas");
  part.width=54;part.height=46;
  const c=part.getContext("2d");
  const rect=(...args)=>box(c,...args);
  const inset=(margin,radius,color)=>{
    for(let i=margin;i<46-margin;i++){
      const h=Math.max(0,radius+margin-Math.min(i,45-i));
      const dx=margin+Math.round(radius-Math.sqrt(radius*radius-h*h));
      rect(dx,i,54-2*dx,1,color);
    }
  };
  inset(0,9,"#926e74");inset(1,8,"#17131f");inset(3,6,"#514258");inset(4,5,"#0b0c17");
  for(let i=0;i<6;i++){
    const y=8+i*5;
    rect(6,y,42,3,"#352c40");rect(6,y,42,1,"#766073");
    rect(16,y,1,3,"#201b2b");rect(37,y,1,3,"#201b2b");
  }
  rect(19,19,17,7,"#0b0c17");rect(20,19,15,5,"#645565");rect(20,19,15,1,"#b69187");
  rect(20,23,15,1,"#423345");
  rect(15,38,24,2,"#31293a");rect(22,37,10,3,"#614f5f");
  for(let j=0;j<3;j++)rect(23+j*3,37,1,3,"#9c8381");
  return part;
}

function shell(){
  const plate=document.createElement("canvas");
  plate.width=viewport.width;plate.height=viewport.height;
  const c=plate.getContext("2d");
  c.translate(viewport.inset,0);
  const rect=(...p)=>box(c,...p);
  const stroke=(...p)=>line(c,...p);
  const ink="#10101e",trim="#635064";
  function polygon(color,...points){
    c.fillStyle=color;c.beginPath();
    for(const p of points)c.lineTo(Math.round(p[0]),Math.round(p[1]));
    c.closePath();c.fill();
  }
  // Only one contour cuts the door-to-dash joint. The door cards continue
  // behind it, so a bright road cannot leak through either side of the seam.
  rect(85,353,815,97,"#0c0c17");
  const left=[[137,231],[111,238],[97,248],[90,262],[85,288],[84,343],[91,371],[112,400],[130,450]];
  const right=[[812,225],[831,231],[842,243],[850,264],[856,302],[860,342],[873,367],[899,397],[924,450]];
  const outline=[...left.slice().reverse(),[224,198],[747,198],...right];
  c.beginPath();
  for(const [x,y] of outline)c.lineTo(x,y);
  c.closePath();c.clip();
  // Base of the windscreen and the rolled top of the dash. The longitudinal
  // ribs point at the driver’s vanishing point rather than the screen centre.
  const cowl=[[97,252],[123,235],[167,224],[218,219],[295,215],[406,212],[557,211],
    [677,213],[753,216],[797,221],[841,237],[891,290]];
  function dash(color,drop){
    polygon(color,...cowl.map(([x,y])=>[x,y+drop]),[902,420],[78,420]);
  }
  polygon(ink,...left,[166,420],[167,238]);
  polygon(ink,...right,[714,420],[763,233]);
  dash(ink,0);dash("#a06f79",3);dash("#62475c",5);dash("#48394f",10);
  dash("#352d43",18);dash("#2b2639",24);dash("#191624",51);
  // Light rolls off the padded passenger side into the footwell.
  polygon("#423449",[95,256],[128,245],[180,242],[305,243],[386,263],[345,330],[81,324]);
  polygon("#171422",[78,309],[237,317],[317,357],[318,420],[78,420]);
  polygon("#0e0e1a",[77,363],[141,373],[280,402],[291,420],[77,420]);
  for(const x of [-.86,-.77,-.47,-.19,.17]){
    const l=x===-.77?.24:.07;
    const shape=[[x,.212,.929],[x+l,.212,.929],[x+l,.212,.871],[x,.212,.871]].map(project);
    polygon("#786074",...shape.map(([u,v])=>[u,v+1]));
    polygon("#211e30",...shape);
    for(let t=.01;t<l;t+=.014)stroke(...project([x+t,.212,.929]),...project([x+t,.212,.871]),"#554356");
  }
  for(let i=0;i<2400;i++){
    const x=155+hash(i*47)*622,y=226+hash(i*11)*15;
    rect(x,y,1,1,i%2?"#392c4180":"#c58a821c");
  }
  // Passenger side: raised pad, a recessed continuous wood strip, glove box.
  const {pad,glove}=passengerTextures();
  // A vertical outboard register is moulded into the end of the dash.
  polygon(ink,[131,230],[101,244],[89,256],[82,281],[81,355],[94,376],[148,387],[153,246]);
  polygon("#584358",[137,232],[110,242],[94,257],[88,284],[86,332],[147,336],[165,244]);
  polygon("#372c42",[116,245],[98,261],[90,314],[147,319],[151,245]);
  polygon("#231d31",[88,310],[148,318],[138,380],[100,372],[86,347]);
  polygon("#4a394c",[134,234],[107,243],[95,260],[89,290],[140,295],[151,246]);
  stroke(108,246,151,246,"#b18481",2);
  stroke(143,285,148,247,ink,2);
  const [lx,ly]=glovebox.point(0,0);
  for(let i=0;i<16;i++)stroke(93,ly-21+i,lx+4,ly-16+i,
    i===0||i>12?ink:i===1||i===11?"#aa7873":i%2?"#774745":"#4c303c");
  stroke(92,ly-5,lx,ly,ink,2);
  polygon(ink,...airbag.corners);
  airbag.paint(c,pad);
  glovebox.paint(c,glove);
  stroke(...airbag.point(0,0),...airbag.point(1,0),"#b38a8a",2);
  stroke(...airbag.point(0,.02),...airbag.point(1,.02),trim,2);
  stroke(...glovebox.point(0,0),...glovebox.point(1,0),ink,2);
  stroke(...glovebox.point(0,1),...glovebox.point(1,1),ink,3);
  // Thin raised lip between the near-vertical centre stack and dash pad.
  const [a,b,e,f]=consoleFace.corners;
  for(const [inset,tone] of [[12,ink],[9,"#966775"],[7,"#654c60"],[4,"#382e43"]]){
    polygon(tone,[a[0]-inset,a[1]+28],[a[0]-inset+4,a[1]+10],[a[0]+9,a[1]-inset+6],
      [a[0]+27,a[1]-inset+3],[b[0]-24,b[1]-inset+3],[b[0]+inset,b[1]+12],
      [e[0]+inset,e[1]+12],[f[0]-inset,f[1]+12]);
  }
  polygon(ink,[f[0]-12,f[1]],[e[0]+14,e[1]],[444,420],[193,420]);
  polygon("#453645",[f[0]-7,f[1]+4],[e[0]+8,e[1]+3],[447,420],[227,420]);
  polygon("#191624",[f[0],f[1]+7],[e[0]+1,e[1]+6],[440,420],[238,420]);
  // Recessed cubby below the climate panel and a small curved ash tray.
  polygon("#0f101d",[f[0]+5,f[1]+9],[e[0]-7,e[1]+8],[434,384],[261,377]);
  stroke(263,377,434,384,trim,2);
  stroke(260,380,431,387,"#463546",2);
  polygon("#312438",[260,383],[431,390],[424,402],[243,393]);
  stroke(258,384,428,391,trim);
  stroke(267,388,301,389,"#7d6772",2);
  // Lower trim, the knee bolster and transmission tunnel.
  polygon("#171522",[465,307],[728,293],[864,319],[940,420],[461,420]);
  polygon("#3e3447",[469,287],[727,271],[873,303],[912,368],[501,328]);
  polygon("#211e2d",[488,312],[810,325],[831,402],[466,382]);
  polygon("#0c0d17",[490,337],[719,344],[759,420],[434,420]);
  // The tunnel flares toward the seat. Its raised edge runs back beneath the lever.
  polygon("#0c0c19",[184,420],[255,386],[427,393],[463,420]);
  polygon("#7c5d66",[194,420],[254,390],[425,396],[451,420]);
  polygon("#402f3f",[201,420],[255,393],[425,398],[448,420]);
  polygon("#251f31",[218,420],[262,396],[416,401],[432,420]);
  polygon("#0e0e1d",[227,420],[270,398],[401,403],[416,420]);
  stroke(194,420,252,391,"#a17b74",2);
  stroke(408,402,423,420,"#6e5058",3);
  // The hood rolls into the driver-side end cap before the door seal.
  polygon("#211c2e",[454,249],[499,225],[551,218],[701,218],[748,226],[771,249],[782,311],[463,313]);
  stroke(540,221,711,221,"#805666",2);
  polygon("#5a4658",[749,227],[792,230],[827,238],[841,253],[857,301],[843,318],[788,307],[779,251]);
  polygon("#382c42",[763,235],[797,240],[835,249],[842,265],[853,310],[849,319],[792,312],[780,255]);
  polygon("#221e30",[771,244],[782,252],[795,299],[792,322],[768,329]);
  stroke(785,247,837,252,"#a57c80",2);
  polygon("#312939",[793,313],[854,320],[860,348],[798,339]);
  for(let i=0;i<15;i++)stroke(794,304+i,852,312+i,
    i===0||i>12?ink:i===1||i===11?"#aa7873":i%2?"#774745":"#4c303c");
  stroke(797,322,857,329,ink,2);
  for(const contour of [left,right]){
    const dx=contour===left?1:-1;
    for(let i=1;i<contour.length;i++){
      const [a,b]=contour[i-1],[x,y]=contour[i];
      stroke(a,b,x,y,ink,3);
      stroke(a+dx*4,b,x+dx*4,y,i<4?"#956e78":i<7?"#493951":"#211c2d",2);
    }
  }
  // The centre tunnel continues toward the handbrake below the visible edge.
  polygon("#392c40",[198,418],[443,419],[476,450],[148,450]);
  polygon("#251e2e",[219,418],[427,419],[455,450],[168,450]);
  polygon(ink,[228,418],[413,419],[438,450],[186,450]);
  stroke(197,418,148,450,"#a17b74",2);stroke(443,418,476,450,"#684d58",2);
  stroke(421,419,446,450,"#6e5058",3);
  const register=registerTexture();
  farVent.paint(c,register);
  nearVent.paint(c,register);
  const shade=document.createElement("canvas");shade.width=plate.width;shade.height=plate.height;
  const shadow=shade.getContext("2d");shadow.drawImage(plate,0,0);
  shadow.globalCompositeOperation="source-in";box(shadow,0,0,plate.width,plate.height,"#07081c");
  return {plate,shade};
}
let parts;
export function drawBody(c,s){
  parts??=shell();
  c.drawImage(parts.plate,-viewport.inset,0);
  c.globalAlpha=s.inside?.53:s.night*.36;
  c.drawImage(parts.shade,-viewport.inset,0);c.globalAlpha=1;
}
