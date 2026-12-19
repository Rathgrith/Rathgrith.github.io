// Dimensions are length in metres, side texture size and the half-width
// of the painted body, excluding mirrors. The nose is at texture column 0.
import { clamp, mix, wrap } from "./road.js";
import { leftEdge, rightEdge } from "./frame.js";
import { box, line } from "./sky.js";
import { toned } from "./layers.js";

const profiles = {
  car: [4.42, 142, 42, .427],
  taxi: [4.42, 142, 42, .427],
  van: [4.08, 126, 46, .365],
  bike: [2.06, 66, 48, .08],
  convoy: [7.34, 189, 68, .39]
};
const {abs, min, max, round, floor} = Math;
const ink="#201e38", tyre="#161528", trim="#383250", slate="#707ba1";
const glass="#395375", sky="#78aac1", pearl="#f5d9bc", chrome="#e4dae0";
const red="#e54e41", amber="#ffb661", sand="#d9926c";
const sides = new Map();

function paint(type, phase) {
  const key=type+phase;
  if(sides.has(key))return sides.get(key);
  const [,width,height]=profiles[type];
  const canvas=document.createElement("canvas");
  canvas.width=width; canvas.height=height;
  const c=canvas.getContext("2d");
  const r=(x,y,w,h,color)=>box(c,x,y,w,h,color);
  const l=(x,y,u,v,color)=>line(c,x,y,u,v,color);
  function disc(x,y,radius,color) {
    for(let i=-radius;i<=radius;i++){
      const d=floor(Math.sqrt(radius*radius-i*i));
      r(x-d,y+i,d*2+1,1,color);
    }
  }
  function wheel(x,radius) {
    const y=height-radius-1, hub=round(radius*.58);
    disc(x,y,radius+1,ink);
    disc(x,y,radius,tyre);
    disc(x,y,hub,slate);
    disc(x,y,hub-1,trim);
    for(let i=0;i<5;i++){
      const t=(i+phase/3)*Math.PI*.4;
      l(x,y,x+Math.cos(t)*(hub-1),y+Math.sin(t)*(hub-1),"#a7a2b9");
    }
    disc(x,y,1,chrome);
  }
  function pane(x,y,w,h) {
    r(x-1,y-1,w+2,h+2,ink);r(x,y,w,h,glass);
    for(let i=0;i<w;i++)r(x+i,y,1,round(h*(.68-i/w*.49)),sky);
    l(x+1,y,x+w*.62,y,"#f0c3b5");
    l(x+w*.46,y,x+w*.46-5,y+5,"#acd3d9");
    l(x+w*.46+2,y,x+w*.46-1,y+3,"#acd3d9");
  }
  function handle(x,y) {
    r(x,y,7,2,trim);r(x,y,5,1,chrome);
  }
  if(type==="car"||type==="taxi"){
    const taxi=type==="taxi", body=taxi?"#ef9a37":"#c7bdd0", dark=taxi?"#bc5737":"#817a9b";
    // Sloping pillars, a split side window and two seat backs.
    for(let i=0;i<16;i++){
      const x=46-i*1.43, w=54+i*2.55;
      r(x,5+i,w,1,ink);
      if(i)r(x+2,5+i,w-4,1,i===1?pearl:body);
    }
    pane(46,9,26,9);pane(77,9,22,9);
    for(let i=0;i<9;i++){
      r(45-i,9+i,i+1,1,i<5?sky:glass);
      r(99,9+i,1+i,1,i<3?sky:glass);
    }
    for(const x of [60,91])r(x,14,6,5,ink);
    disc(54,14,3,trim);r(48,17,11,3,trim);
    r(0,20,142,17,ink);r(1,21,140,14,dark);
    r(1,21,140,7,body);r(6,19,126,2,pearl);r(8,20,90,1,body);
    r(3,29,136,2,trim);r(3,29,136,1,slate);r(3,33,132,1,body);
    if(taxi)for(let i=0;i<45;i++)r(27+i*2,25+(i%2)*2,2,2,trim);
    for(const x of [37,74,106])l(x,21,x-2,34,dark);
    handle(64,22);handle(96,22);
    r(35,16,8,4,ink);r(35,16,6,2,body);
    r(0,23,7,4,pearl);r(5,23,3,4,amber);r(134,22,8,6,red);r(134,23,4,2,amber);
    wheel(22,9);wheel(117,9);
  } else if(type==="van"){
    r(0,22,126,18,ink);r(0,3,47,36,trim);
    r(2,2,42,34,"#acb2c6");r(3,1,41,2,pearl);
    pane(7,7,30,13);disc(25,16,4,ink);r(24,17,9,4,ink);
    r(3,22,42,2,pearl);r(1,26,42,4,slate);handle(34,23);
    r(1,28,5,6,amber);r(1,28,4,4,pearl);r(41,18,1,16,trim);
    for(let x=48;x<120;x+=25){
      r(x,15,24,11,"#794353");r(x+1,16,22,9,sand);
      r(x+1,16,22,1,amber);r(x+8,17,7,2,"#794353");
      l(x+2,23,x+18,18,"#ac6659");
    }
    r(46,23,79,11,"#acb2c6");r(46,23,79,2,chrome);
    r(48,30,76,2,slate);r(49,30,75,1,chrome);
    for(const x of [47,70,96,121])r(x,23,2,10,trim);
    r(121,34,5,4,red);wheel(22,8);wheel(102,8);
  } else if(type==="convoy"){
    const olive="#696d4f", green="#444e44", canvas="#968556", khaki="#c4a667";
    r(1,32,188,25,ink);r(1,7,58,46,green);r(3,9,54,33,olive);
    r(5,8,50,3,khaki);pane(10,14,36,15);disc(33,25,4,ink);handle(43,33);
    r(2,43,7,5,amber);r(1,47,57,4,green);r(52,15,1,30,green);
    r(61,2,126,50,ink);r(62,3,124,34,canvas);r(64,2,118,3,khaki);
    r(62,7,124,28,olive);
    for(let x=63;x<187;x+=23){
      r(x,4,2,32,green);r(x+2,8,2,22,canvas);
      l(x+3,34,x+11,29,green);
    }
    for(let j=0;j<3;j++){r(61,36+j*5,127,4,olive);r(61,36+j*5,127,1,canvas);}
    for(let x=67;x<186;x+=31)r(x,34,3,18,green);
    r(68,53,38,9,green);r(71,55,31,1,canvas);
    r(183,51,6,4,red);wheel(28,12);wheel(134,12);wheel(163,12);
  } else {
    wheel(11,9);wheel(54,9);
    l(11,37,21,18,chrome);l(12,37,22,18,slate);
    r(17,19,23,13,ink);r(22,20,17,5,red);
    r(28,28,31,6,ink);r(44,32,18,3,red);
    r(26,33,18,7,trim);r(30,35,25,3,slate);
    r(14,19,6,8,ink);r(14,20,4,4,pearl);
    r(24,24,20,5,trim);r(24,27,6,10,ink);r(21,36,9,3,trim);
    r(21,22,11,1,pearl);
  }
  sides.set(key,canvas);
  return canvas;
}

// Clip the side in world space. Once the near bumper is beside the driver,
// the visible texture starts progressively farther down the same body.
export function passingSide(c,s,cam,item,xx,yy,w,h,mist,night) {
  const {car,z}=item, type=car.type||"car";
  const [length,,,edge]=profiles[type];
  const near=max(1.1,z), far=z+length;
  if(z>48||far<=near)return;
  const a=cam.project(near),b=cam.project(far),skip=(near-z)/length;
  const front=(car.dir??car.v)<0;
  const yaw=clamp((car.dx||0)/(car.v||1),-.135,.135);
  const cx=z>=1.95?xx+w*.5:a.x+(car.x+yaw*(near-z))*a.f;
  const cy=z>=1.95?yy+h:a.y;
  const fx=b.x+(car.x+yaw*length)*b.f;
  const side=cx>fx?-1:1;
  const faceScale=z>=1.95?a.f:cam.project(1.95).f;
  const half=edge*w/faceScale;
  const x0=cx+side*half*a.f,x1=fx+side*half*b.f;
  if((x1-x0)*side<1 || max(x0,x1)<leftEdge || min(x0,x1)>rightEdge)return;
  const phase=floor(wrap(car.d*2.6,3));
  const sprite=toned(paint(type,phase),mist,night);
  const sedan=type==="car"||type==="taxi";
  // The windscreen is narrower than the wing panels, and already includes
  // the bonnet in the end sprite. Begin the windows at its outer pillar.
  const roof=sedan?cx+side*.25*w*a.f/faceScale:x0;
  const start=max(leftEdge,round(min(roof,x1))),end=min(rightEdge,round(max(roof,x1)));
  const metres=h/faceScale;
  const blink=s.time%1<.55 && car.indicator===(front?-side:side);
  // A contact shadow follows the same projected baseline as the tyres.
  c.fillStyle="#13152c77";
  c.beginPath();
  c.moveTo(x0,cy);c.lineTo(x1,b.y);c.lineTo(fx-side*half*b.f,b.y+2);
  c.lineTo(cx-side*half*a.f,cy+2);c.fill();
  for(let x=start;x<end;x++){
    const t=clamp((x+.5-x0)/(x1-x0)),f=mix(a.f,b.f,t);
    const v=skip+(1-skip)*t*b.f/f;
    const u=front?v:1-v;
    // The rider and near tyre are already part of the motorcycle end sprite.
    const src=type==="bike"?(front?18+floor(v*47):47-floor(v*47)):
      min(sprite.width-1,floor(u*sprite.width));
    const base=mix(cy,b.y,t),top=round(base-metres*f);
    if(top>270 || base<0)continue;
    if(sedan){
      const belt=round(mix(top,base,20/42));
      if((x+.5-x0)*side>=0)c.drawImage(sprite,src,20,1,22,x,belt,1,max(1,round(base)-belt));
      const r=clamp((x+.5-roof)/(x1-roof));
      const p=skip+(1-skip)*r*b.f/mix(a.f,b.f,r);
      const col=front?46+floor(95*p):99-floor(99*p);
      c.drawImage(sprite,col,0,1,20,x,top,1,max(1,belt-top));
    } else c.drawImage(sprite,src,0,1,sprite.height,x,top,1,max(1,round(base)-top));
    if(blink && u>.115 && u<.158 && type!=="bike"){
      const y=round(mix(top,base,type==="convoy"?.63:.57));
      box(c,x,y,1,max(1,round(f*.064)),"#ffb429");
      box(c,x,y,1,1,"#fffab6");
    }
  }
}
