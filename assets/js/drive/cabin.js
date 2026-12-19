import { frame as viewport } from "./frame.js";
// Eye-space metres, looking along +Z. Positive Y is down. The same lens projects
// the lane markings, dashboard, door rails and the H-pattern in the cabin.
import { passengerTextures } from "./passenger.js";
import { box, line } from "./sky.js";
import { hash } from "./road.js";

export const lens={x:642,y:130,f:552};
// Lateral position of the car's centreline relative to the driver's eye.
export const carCenter=-.425;
export const wheel={x:lens.x,y:386,r:153};
export const project=([x,y,z])=>[lens.x+x*lens.f/z,lens.y+y*lens.f/z];
export function pillarPoint(side,top,t) {
  const x=carCenter+side*((top ? .744 : .781)+t*.043);
  return project([x,(top ? -.23 : .218)+.012*t,(top ? .796 : 1.273)-t*.044]);
}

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
export const rearFace=plane([carCenter-.143,-.151,.793],[.28,0,-.113],[.006,.063,-.005]);
export const charmMount=rearFace.point(.57,.93);

// Here (u, v) are signed H-gate coordinates, with neutral at (0, 0).
// Forward slots are higher and further away. Near slots lie further left.
export const lever=plane([carCenter,.434,.82],[.033,0,0],[0,.011,-.014]);

// A single continuous moulding, 1.60 m wide. No individual yaw or depth
// offsets on either side. Every horizontal seam stays level across the car.
const unit=.001875;
function panelPatch(x,y,width,height){
  const rake=.000072;
  return plane([-1.044+unit*x,.214+unit*y,1.035-rake*y],
    [unit*width,0,0],[0,unit*height,-rake*height]);
}
const fascia=panelPatch(-84,0,852,155);
export const farVent=panelPatch(-70,6,48,42);
export const nearVent=panelPatch(699,6,48,42);
export const consoleFace=panelPatch((carCenter+1.044)/unit-83,-7,166,120);
const glovebox=panelPatch(-17,72,269,77);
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
  const left=[[70,230],[37,237],[17,245],[6,258],[0,282],[-3,321],[-2,357],[8,390],[12,450]];
  const right=[[812,225],[831,231],[842,243],[850,264],[856,302],[860,342],[873,367],[899,397],[924,450]];
  const outline=[...left.slice().reverse(),[224,198],[747,198],...right];
  c.beginPath();
  for(const [x,y] of outline)c.lineTo(x,y);
  c.closePath();c.clip();
  rect(-4,353,940,97,"#0c0c17");
  // Base of the windscreen and the rolled top of the dash. The longitudinal
  // ribs point at the driver’s vanishing point rather than the screen centre.
  const cowl=[[7,257],[31,237],[97,223],[176,218],[295,215],[406,212],[557,211],
    [677,213],[753,216],[797,221],[841,237],[891,290]];
  function dash(color,drop){
    polygon(color,...cowl.map(([x,y])=>[x,y+drop]),[902,420],[-4,420]);
  }
  polygon(ink,...left,[152,420],[144,231]);
  polygon(ink,...right,[714,420],[763,233]);
  dash(ink,0);dash("#a06f79",3);dash("#62475c",5);dash("#48394f",10);
  dash("#352d43",18);dash("#2b2639",24);dash("#191624",51);
  // Footwell in shadow below the fascia.
  polygon("#100f1b",[-4,356],[312,362],[308,450],[8,450]);
  polygon("#0b0c16",[4,394],[302,399],[298,450],[10,450]);
  for(const x of [-1.09,-.94,-.77,-.47,-.19,.17]){
    const l=x===-.77?.24:.07;
    const shape=[[x,.212,1.17],[x+l,.212,1.17],[x+l,.212,1.098],[x,.212,1.098]].map(project);
    polygon("#786074",...shape.map(([u,v])=>[u,v+1]));
    polygon("#211e30",...shape);
    for(let t=.01;t<l;t+=.014)stroke(...project([x+t,.212,1.17]),...project([x+t,.212,1.098]),"#554356");
  }
  for(let i=0;i<2400;i++){
    const x=102+hash(i*47)*675,y=226+hash(i*11)*15;
    rect(x,y,1,1,i%2?"#392c4180":"#c58a821c");
  }
  // The rail, fascia grain and airbag seam cross behind the centre stack
  // and the instrument hood. Only the glovebox and the controls interrupt it.
  const {pad,glove}=passengerTextures();
  const skin=document.createElement("canvas");
  skin.width=852;skin.height=155;
  const fabric=skin.getContext("2d");
  fabric.imageSmoothingEnabled=false;
  fabric.fillStyle="#241e31";fabric.fillRect(0,72,skin.width,83);
  // Wrap the grain under both vents and emboss only the passenger pad.
  const start=67, padWidth=269;
  for(let x=start-padWidth;x<skin.width;x+=padWidth){
    fabric.drawImage(pad,0,0,340,75,x,0,padWidth,72);
    if(x!==start)fabric.drawImage(pad,121,24,106,16,x,23,95,16);
  }
  for(const x of [65,330,778]){
    fabric.fillStyle="#161421";fabric.fillRect(x,6,1,44);
    fabric.fillStyle="#5a485d";fabric.fillRect(x+1,6,1,44);
  }
  fabric.fillStyle="#110f20";fabric.fillRect(0,72,skin.width,3);
  fabric.fillStyle="#645269";fabric.fillRect(0,75,skin.width,1);
  fabric.fillStyle="#1a1728";fabric.fillRect(0,120,skin.width,35);
  fascia.paint(c,skin);
  glovebox.paint(c,glove);
  stroke(...glovebox.point(0,0),...glovebox.point(1,0),ink,2);
  stroke(...glovebox.point(0,1),...glovebox.point(1,1),ink,3);
  // Driver knee bolster, behind the return edge of the centre stack.
  polygon("#171522",[467,324],[727,322],[862,322],[940,420],[461,420]);
  polygon("#342a3f",[468,326],[854,326],[873,367],[478,355]);
  polygon("#211e2d",[488,333],[810,333],[831,402],[466,382]);
  polygon("#0c0d17",[490,353],[719,353],[759,420],[434,420]);
  // Thin raised lip between the near-vertical centre stack and dash pad.
  const [a,b,e,f]=consoleFace.corners;
  for(const [inset,tone] of [[12,ink],[9,"#966775"],[7,"#654c60"],[4,"#382e43"]]){
    polygon(tone,[a[0]-inset,a[1]+28],[a[0]-inset+4,a[1]+10],[a[0]+9,a[1]-inset+6],
      [a[0]+27,a[1]-inset+3],[b[0]-24,b[1]-inset+3],[b[0]+inset,b[1]+12],
      [e[0]+inset,e[1]+12],[f[0]-inset,f[1]+12]);
  }
  // The bottom of the stack curves gently into the footwells. The actual
  // gear lever pivot and its surround are below the driver's field of view.
  const returnFace=plane([carCenter-.18,.426,1.027],[.36,0,0],[0,.086,-.15]);
  const below=returnFace.point;
  function trimStrip(tone,x1,y1,x2,y2){
    polygon(tone,below(x1,y1),below(x2,y1),below(x2,y2),below(x1,y2));
  }
  trimStrip(ink,0,0,1,1);
  trimStrip("#3d3247",.02,0,.98,1);
  trimStrip("#241f30",.04,0,.96,1);
  // Ashtray and recessed storage follow the slope down towards the lever.
  trimStrip("#100f1c",.079,.08,.921,.34);
  trimStrip("#423545",.095,.10,.905,.31);
  trimStrip("#2f2637",.10,.12,.90,.27);
  stroke(...below(.095,.10),...below(.905,.10),"#796377");
  stroke(...below(.40,.16),...below(.60,.16),ink,5);
  stroke(...below(.405,.15),...below(.595,.15),"#9e8181",2);
  trimStrip("#110f1e",.079,.39,.921,1);
  stroke(...below(.079,.39),...below(.921,.39),trim);
  trimStrip("#0c0d17",.1,.43,.90,.82);
  stroke(...below(.1,.82),...below(.90,.82),"#33283a",2);
  // The instrument binnacle stands proud of the common face, with a
  // shallow shadow on the fascia between the radio and the driver's vent.
  polygon("#292335",[491,242],[521,228],[552,219],[696,219],[746,227],[773,245],[782,312],[503,312]);
  polygon("#201c2d",[498,249],[529,230],[570,222],[702,222],[744,231],[765,247],[778,321],[504,321]);
  stroke(529,226,564,220,"#845b67",2);stroke(564,220,704,220,"#845b67",2);
  for(const contour of [left,right]){
    const dx=contour===left?1:-1;
    for(let i=1;i<contour.length;i++){
      const [a,b]=contour[i-1],[x,y]=contour[i];
      stroke(a,b,x,y,ink,3);
      stroke(a+dx*4,b,x+dx*4,y,i<4?"#956e78":i<7?"#493951":"#211c2d",2);
    }
  }
  const register=registerTexture();
  farVent.paint(c,register);
  nearVent.paint(c,register);
  const shade=document.createElement("canvas");shade.width=plate.width;shade.height=plate.height;
  const shadow=shade.getContext("2d");shadow.drawImage(plate,0,0);
  shadow.globalCompositeOperation="source-in";box(shadow,0,0,plate.width,plate.height,"#07081c");
  return {plate,shade};
}
let parts;
// Daylight leaks into the ends of the tunnel. Apply the same exposure
// curve to the door, steering column, console, mirror case and fascia.
export function cabinShade(s) {
  const tunnel=s.shadeTunnel??Number(s.inside);
  return .70*s.night*(1-tunnel)+tunnel;
}
export function drawBody(c,s){
  parts??=shell();
  c.drawImage(parts.plate,-viewport.inset,0);
  c.globalAlpha=cabinShade(s)*.53;
  c.drawImage(parts.shade,-viewport.inset,0);c.globalAlpha=1;
}
