// Satellite Arcade. The animated 132 × 117 entrance in landmark-art owns
// the roof sign. Its solid wall spans columns 8..123, rows 33..116. The
// projecting sign and the street-facing gallery below it are separate planes.
import {box,line} from "./sky.js";
import {label} from "./retail.js";
import {light} from "./light.js";
import {clamp,mix} from "./road.js";

const {round,max}=Math;
export const unit=13/132;
export const arcadeLot=[14.4,116*unit,84*unit,0];
const ink="#17152e",navy="#252342",shadow="#393151",steel="#7984ac";
const rose="#ff537e",pink="#ffadb3",violet="#824978",wine="#9c365a";
const ice="#8df5fa",blue="#408ea9",aqua="#3fd3db",gold="#ffbb61",cream="#fff6ce";

function panel(w,h){
  const image=document.createElement("canvas");
  image.width=w;image.height=h;
  return image.getContext("2d");
}

// At 40 texels/metre the side windows remain legible in the passenger glass.
function gallery(){
  const c=panel(576,336);
  const rect=(...args)=>box(c,...args);
  const rule=(...args)=>line(c,...args);
  rect(0,0,576,336,ink);rect(0,2,576,5,steel);
  rect(4,8,568,314,shadow);
  rect(12,158,552,155,navy);
  rect(14,174,548,55,"#43355d");
  for(let i=0;i<15;i++){
    rect(22+i*36,168,22,3,i%2?pink:ice);
    rect(22+i*36,171,22,4,"#8f98bc51");
  }
  function neonPost(x){
    rect(x-8,148,16,168,ink);
    rect(x-5,149,10,162,wine);rect(x-4,149,7,162,rose);
    rect(x-3,149,3,162,pink);rect(x-2,149,1,162,cream);
    for(let y=166;y<311;y+=38)rect(x-5,y,10,2,shadow);
  }
  // Two crane games. The hanging claws, plush prizes and console sit
  // behind the tinted street glass and the reflected fluorescent tracks.
  function crane(x,alt){
    const col=alt?ice:pink;
    rect(x,188,58,122,ink);rect(x+2,190,54,116,col);
    rect(x+5,193,48,13,alt?blue:violet);
    label(c,"UFO",x+12,192,2,cream);
    rect(x+5,209,48,63,navy);rect(x+6,211,46,44,alt?"#426790":"#744775");
    rect(x+7,210,44,3,cream);
    const u=x+(alt?35:21);
    rect(u-6,213,12,5,steel);rect(u-1,218,3,13,ink);
    rect(u-5,228,11,7,col);
    for(const dir of [-1,1]){
      rule(u+dir*4,233,u+dir*9,238,cream,2);
      rule(u+dir*9,238,u+dir*6,242,cream,2);
    }
    for(let j=0;j<5;j++){
      const px=x+8+(j%3)*15+(j<3?0:6),py=j<3?257:246;
      const fur=[gold,ice,pink,cream,alt?pink:ice][j];
      rect(px+1,py-2,3,5,fur);rect(px+9,py-2,3,5,fur);
      rect(px,py+1,13,8,fur);rect(px+2,py+8,9,6,fur);
      for(const u of [3,9])rect(px+u,py+4,2,2,ink);
    }
    rect(x+7,278,44,3,ink);rect(x+15,273,4,6,rose);
    rect(x+31,275,8,3,gold);rect(x+12,287,34,15,shadow);
    rect(x+13,289,32,6,ink);rect(x+41,282,4,3,wine);
    rect(x+16,296,26,1,steel);rect(x+3,306,52,2,navy);
    rect(x+3,207,2,68,cream);rect(x+51,206,2,64,steel);
    for(const u of [x+6,x+50])rect(u,301,2,2,steel);
  }
  function race(x,col){
    rect(x,185,74,122,ink);rect(x+3,188,68,17,col);
    rect(x+4,192,66,9,shadow);label(c,"TURBO",x+9,193,1,cream);
    for(let u=0;u<5;u++)rect(x+44+5*u,193+(u%2)*4,4,4,cream);
    rect(x+4,209,66,44,steel);rect(x+7,211,60,39,ink);
    rect(x+8,212,58,22,"#d47688");rect(x+8,229,58,19,"#274368");
    for(let j=0;j<10;j++){
      const h=4+(j*7)%13;
      rect(x+8+6*j,232-h,4,h,shadow);
    }
    for(let j=0;j<17;j++){
      rect(x+36-j,231+j,2*j+3,1,steel);
      rect(x+36-j,231+j,2,1,ice);rect(x+38+j,231+j,2,1,ice);
    }
    rect(x+30,240,14,5,rose);rect(x+32,238,10,4,col);
    rect(x+32,239,10,2,ink);rect(x+31,243,12,2,gold);
    rect(x+4,254,66,5,col);rect(x+9,261,56,42,shadow);
    rect(x+16,267,42,36,ink);rect(x+21,264,32,8,ink);
    for(const u of [x+16,x+53])rect(u,268,5,30,col);
    rect(x+24,270,26,23,navy);rect(x+29,273,16,4,violet);
    for(let y=283;y<296;y+=4)rect(x+28,y,18,2,shadow);
    rect(x+24,298,27,3,steel);rect(x+28,301,21,4,navy);
    rect(x+10,259,4,5,gold);rect(x+59,259,4,5,rose);
    rect(x+52,251,4,5,ink);rect(x+51,250,6,3,pink);
  }
  crane(24,false);crane(89,true);
  race(288,rose);race(366,ice);
  // Recessed pair of sliding doors and a rank of coin lockers.
  for(const x of [173,224]){
    rect(x,175,51,139,steel);rect(x+3,178,45,128,ink);
    rect(x+5,181,41,122,navy);
    for(let j=0;j<6;j++)rect(x+7,209+15*j,38,4,j%2?violet:shadow);
    rect(x+4,246,43,6,rose);rect(x+4,248,43,2,pink);
    rect(x+4,183,2,120,blue);rect(x+46,183,2,120,blue);
    rect(x+4,294,43,9,shadow);rect(x+4,294,43,1,steel);
  }
  for(const x of [214,230])rect(x,239,4,26,cream);
  rect(195,198,55,20,wine);label(c,"OPEN",200,201,2,cream);
  for(let j=0;j<4;j++)rect(157-j*2,311+j*5,133+j*4,2,j===0?ice:steel);
  for(let j=0;j<4;j++)for(let k=0;k<3;k++){
    const x=464+23*j,y=193+k*37;
    rect(x,y,22,36,ink);rect(x+1,y+1,20,33,steel);
    rect(x+3,y+3,16,13,navy);rect(x+5,y+6,3,6,ice);
    rect(x+11,y+7,5,4,j%2?rose:gold);
    rect(x+3,y+19,16,2,shadow);rect(x+6,y+24,11,5,ink);
  }
  for(const [x,width] of [[15,139],[166,113],[285,158],[456,97]]){
    rect(x,176,width,130,"#4b9ae026");
    rule(x+2,278,x+width-28,177,"#e1ffff32",6);
    rule(x+8,284,x+width-17,177,"#ffd8eb45",2);
    rect(x,161,width,3,ice);rect(x,162,width,3,blue);
  }
  for(const x of [8,160,281,450,564])neonPost(x);
  rect(0,147,576,9,"#15142bc9");
  rect(0,330,576,2,steel);
  return c.canvas;
}

function marquee(){
  const c=panel(576,144);
  const rect=(...args)=>box(c,...args);
  rect(0,0,576,144,ink);rect(0,4,576,123,violet);rect(0,8,576,108,navy);
  for(const y of [9,100]){
    rect(0,y,576,12,wine);
    for(let x=5;x<570;x+=20){
      rect(x,y,13,9,rose);rect(x+2,y+1,7,5,x%60===5?cream:gold);
      rect(x+2,y+8,7,1,pink);
    }
  }
  for(const [dx,dy,col] of [[4,7,wine],[2,4,rose],[0,0,cream]])label(c,"SATELLITE",103+dx,32+dy,7,col);
  for(let j=0;j<3;j++){
    for(const x of [18+21*j,490+21*j]){
      const col=j===1?rose:ice;
      line(c,x+15,39,x,56,col,7);line(c,x,56,x+15,73,col,7);
      rect(x+10,55,5,5,pink);
    }
  }
  rect(0,124,576,5,ink);rect(0,129,576,9,aqua);rect(0,130,576,3,ice);
  return c.canvas;
}

let galleryWalls;
export function arcadeWalls(){
  return galleryWalls??={face:gallery(),end:marquee()};
}

// The moving bulbs occupy the same outer face as the physical marquee.
// Project their world fractions back to the near-clipped segment.
export function sideLights(c,s,a,b,skip,fog,night){
  const phase=s.reducedMotion?0:Math.floor(s.time*4)%4;
  const power=c.globalAlpha*clamp(1-fog)*night;
  for(let j=0;j<28;j++){
    const u=((j*20+11)/576-skip)/(1-skip);
    if(u<0||u>1)continue;
    const t=u*a.f/((1-u)*b.f+u*a.f),f=mix(a.f,b.f,t);
    const x=mix(a.x,b.x,t),y=mix(a.y,b.y,t);
    if(j%4===phase&&f>8){
      box(c,x,y-7.83*f,max(1,.17*f),max(1,.14*f),cream);
      if(power>.08)light(c,x,y-7.8*f,.95*f,.87*f,"#ff689a",power*.71);
    }
    if(power>.05&&j%7===3){
      light(c,x,y-4.72*f,2.7*f,.94*f,"#53dbff",power*.65);
      light(c,x,y-1.91*f,1.87*f,2.13*f,j%2?"#ff4a8a":"#38c8ff",power*.26);
    }
  }
}

// A single transparent close-up layer adds cabinet trim without multiplying
// the four animated entrance frames or their distance-tinted variants.
let entranceDetail;
function detail(){
  const c=panel(528,216);
  const rect=(x,y,w,h,col)=>box(c,x,y-252,w,h,col);
  for(let i=0;i<5;i++){
    const x=180+32*i,y=308+12*(i%2);
    rect(x,y,1,108,steel);rect(x+29,y,2,112,ink);
    rect(x+4,y+15,23,1,steel);rect(x+4,y+40,23,1,blue);
    for(let k=0;k<4;k++)rect(x+4+5*k,y+3,3,2,cream);
    rect(x+6,y+46,5,2,pink);rect(x+10,y+53,14,1,ice);
    rect(x+3,y+58,22,1,steel);rect(x+14,y+60,2,4,ink);
    rect(x+6,y+71,18,1,steel);
    for(const u of [4,22])rect(x+u,y+98,3,2,steel);
  }
  // Stainless surround of the change machine and the foot of the jambs.
  rect(385,317,60,2,cream);rect(388,334,54,1,steel);
  rect(392,340,1,38,ice);rect(391,379,51,1,steel);
  rect(398,385,23,2,ink);rect(426,385,8,2,gold);
  rect(390,395,48,2,navy);rect(391,422,48,2,steel);
  for(let i=0;i<4;i++)rect(395,426+3*i,28,1,shadow);
  for(const x of [44,156,360,472]){
    for(let k=0;k<4;k++){
      rect(x-3,298+38*k,18,3,ink);rect(x-2,298+38*k,15,1,steel);
    }
    rect(x-4,431,22,9,ink);rect(x-4,432,22,2,steel);
  }
  for(let x=152;x<370;x+=17)rect(x,458,2,6,shadow);
  for(const x of [47,172,321,469])rect(x,276,13,2,ice);
  return c.canvas;
}

export function entranceLights(c,x,y,w,h,power){
  if(w>184){
    const alpha=c.globalAlpha;
    c.globalAlpha=alpha*clamp((w-184)/164);
    const strip=round(h*54/117);
    c.drawImage(entranceDetail??=detail(),x,y+h-strip,w,strip);
    c.globalAlpha=alpha;
  }
  light(c,x+w*.5,y+h*.18,w*.47,h*.28,"#ff8647",power*.46);
  light(c,x+w*.5,y+h*.43,w*.54,h*.21,"#ff5488",power*.57);
  light(c,x+w*.51,y+h*.58,w*.52,h*.095,"#47e9ff",power*.71);
  for(const u of [.1,.3,.7,.9])light(c,x+w*u,y+h*.74,w*.09,h*.26,"#ff538d",power*.53);
}
