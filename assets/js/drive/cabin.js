// Eye-space metres, looking along +Z. Positive Y is down. The same lens projects
// the lane markings, dashboard, door rails and the H-pattern in the cabin.
import { passengerTextures } from "./passenger.js";
import { box, line } from "./sky.js";
import { hash } from "./road.js";

export const lens={x:642,y:130,f:438};
export const wheel={x:lens.x,y:386,r:153};
export const lever={x:283,y:382,scale:1};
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
// The stack sits just proud of the passenger fascia. The pad and glovebox
// share the same lip, so the latch cannot shear away from the wood trim.
export const consoleFace=plane([-.645,.193,.789],[.33,0,-.033],[.012,.215,-.027]);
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

function shell(){
  const plate=document.createElement("canvas");
  plate.width=980;plate.height=420;
  const c=plate.getContext("2d");
  const rect=(...p)=>box(c,...p);
  const stroke=(...p)=>line(c,...p);
  const ink="#10101e",trim="#635064",pink="#b58285",dark="#282538";
  function polygon(color,...points){
    c.fillStyle=color;c.beginPath();
    for(const p of points)c.lineTo(Math.round(p[0]),Math.round(p[1]));
    c.closePath();c.fill();
  }
  // Base of the windscreen and the rolled top of the dash. The longitudinal
  // ribs point at the driver’s vanishing point rather than the screen centre.
  const cowl=[[97,252],[123,235],[167,224],[218,219],[295,215],[406,212],[557,211],
    [677,213],[753,216],[797,221],[841,237],[891,290]];
  function dash(color,drop){
    polygon(color,...cowl.map(([x,y])=>[x,y+drop]),[902,420],[78,420]);
  }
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
  polygon("#8f6971",[106,252],[145,250],[139,290],[93,287],[94,272],[99,262]);
  polygon(ink,[107,253],[144,252],[138,289],[94,286],[95,272],[100,263]);
  polygon("#2a2234",[107,257],[140,256],[134,284],[99,282],[100,273]);
  for(let i=0;i<6;i++) {
    const y=257+i*5,x=100+Math.max(0,7-i*2);
    stroke(x,y,138-i*.7,y+i*.3,"#73596a",2);stroke(x,y+2,138-i*.7,y+i*.3+2,ink,2);
  }
  rect(112,269,14,6,ink);rect(113,269,12,3,"#a68988");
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
  polygon(ink,[f[0]-12,f[1]],[e[0]+14,e[1]],[452,420],[216,420]);
  polygon("#453645",[f[0]-7,f[1]+4],[e[0]+8,e[1]+3],[447,420],[227,420]);
  polygon("#191624",[f[0],f[1]+7],[e[0]+1,e[1]+6],[440,420],[238,420]);
  polygon("#0f101d",[f[0]+8,f[1]+10],[e[0]-10,e[1]+9],[425,401],[265,394]);
  stroke(270,395,426,402,trim,2);
  // Lower trim, the knee bolster and transmission tunnel.
  polygon("#171522",[465,307],[728,293],[864,319],[940,420],[461,420]);
  polygon("#3e3447",[469,287],[727,271],[873,303],[912,368],[501,328]);
  polygon("#211e2d",[488,312],[810,325],[831,402],[466,382]);
  polygon("#0c0d17",[490,337],[719,344],[759,420],[434,420]);
  polygon("#453847",[205,420],[262,391],[416,397],[476,420]);
  polygon(ink,[214,420],[268,395],[412,401],[461,420]);
  stroke(341,414,439,420,"#856667",2);
  // Wide driver-side vent, rotated with the knee bolster.
  polygon(ink,[783,263],[852,270],[872,315],[790,302]);
  for(let i=0;i<7;i++) {
    const j=i*5;
    stroke(788+j*.17,267+j,851+j*.41,273+j*1.16,"#746074",2);
    stroke(788+j*.17,269+j,853+j*.41,275+j*1.16,"#302b3b",2);
  }
  rect(816,274,4,31,ink);rect(809,286,18,5,trim);rect(809,285,18,1,pink);
  polygon(dark,[793,310],[870,321],[877,338],[796,329]);
  stroke(796,310,870,321,trim);
  // The shadow behind the hood shows how far the gauges are set back.
  polygon("#211c2e",[454,249],[499,225],[551,218],[701,218],[753,226],[804,267],[792,314],[463,313]);
  stroke(540,221,711,221,"#805666",2);
  const shade=document.createElement("canvas");shade.width=980;shade.height=420;
  const shadow=shade.getContext("2d");shadow.drawImage(plate,0,0);
  shadow.globalCompositeOperation="source-in";box(shadow,0,0,980,420,"#07081c");
  return {plate,shade};
}
let parts;
export function drawBody(c,s){
  parts??=shell();
  c.drawImage(parts.plate,0,0);
  c.globalAlpha=s.inside?.53:s.night*.36;
  c.drawImage(parts.shade,0,0);c.globalAlpha=1;
}
