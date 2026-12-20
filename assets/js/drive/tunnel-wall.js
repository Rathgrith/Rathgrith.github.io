// High-density modular tile, 3 m along the bore by 5.6 m high. Keep seams
// and all fixings in track coordinates, including across occlusion cuts.
import {box,line} from "./sky.js";
import {hash,clamp,mix,wrap} from "./road.js";
import {leftEdge,rightEdge} from "./frame.js";
import {light} from "./light.js";

const {round,min,max,floor}=Math;
const W=384,H=720;
const ink="#19192a",steel="#635e6d",rim="#92838a";
function tile(style) {
  const sheet=document.createElement("canvas");
  sheet.width=W;sheet.height=H;
  const c=sheet.getContext("2d");
  const rect=(x,y,w,h,col)=>box(c,x,y,w,h,col);
  const rail=(x,y,u,v,col,d=1)=>line(c,x,y,u,v,col,d);
  const metal=(x,y,w,h,body,edge=rim)=>{
    rect(x+2,y+3,w,h,"#13102387");rect(x,y,w,h,ink);
    rect(x+2,y+2,w-4,h-4,body);rect(x+1,y+1,w-2,2,edge);
    rect(x+1,y+1,2,h-1,edge);
  };
  const bolt=(x,y)=>{
    rect(x-2,y-2,6,6,ink);rect(x-1,y-2,4,4,steel);rect(x-1,y-2,3,1,"#cbb1a2");
  };
  const pipe=(y,h,col)=>{
    rect(0,y,W,h+4,"#1f1b29");
    rect(0,y+1,W,h-1,col);rect(0,y+2,W,2,rim);rect(0,y+h-3,W,3,"#231f35a8");
  };
  const slats=(x,y,w,h)=>{
    metal(x,y,w,h,ink);
    for(let j=6;j<h-3;j+=6){
      rect(x+5,y+j,w-10,3,"#413c4f");rect(x+5,y+j,w-10,1,"#796f77");
    }
  };
  rect(0,0,W,H,"#383548");
  for(let k=0;k<5;k++){
    const y=k*98;
    rect(0,y,W,2,"#201d30");rect(0,y+2,W,2,"#484456");
    for(const x of [26,188,356])for(const v of [13,83])bolt(x,y+v);
  }
  for(let j=0;j<2400;j++){
    const x=hash(j*19+style)*W, y=hash(j+15)*476;
    rect(x,y,1+hash(j+6)*5,1+hash(j*9)*5,j%3?"#28243567":"#7063713b");
  }
  for(let i=0;i<21;i++){
    const x=hash(i+12)*W, y=98*floor(hash(i*77)*5);
    rect(x,y+3,1+i%4,12+28*hash(i),"#1f1c2c3f");
  }
  rect(0,464,W,244,"#393544");
  // Glazed tiles, shallow grout, faint drip stains and a reflective stripe.
  for(let row=0;row<10;row++){
    const y=465+row*23;
    for(let col=0;col<8;col++){
      const x=48*col,k=hash(row*131+col*7+style*41);
      const orange=row===4;
      rect(x+1,y,47,22,orange?(k>.7?"#df864e":"#c87049"):["#605568","#695968","#665867","#695967"][floor(k*4)]);
      rect(x+2,y,45,1,orange?"#ffcf7e":"#99838a");
      rect(x+1,y+1,1,19,"#fcd39e47");rect(x+3,y+21,44,1,"#251d394d");
      if(k<.3)rect(x+6,y+4,26,1,"#d3a69037");
    }
  }
  rect(0,551,W,2,"#dd9364");rect(0,583,W,3,"#692e38");
  for(let j=1;j<186;j++){
    const k=hash(j*123+style),v=hash(j*19);
    rect(k*W,686-v*23,1+k*4,2+v*26,"#271c3039");
  }
  for(const [y,t,col] of [[163,10,"#4a485e"],[179,9,"#937065"],[202,17,"#494657"],[226,7,"#403a50"],[239,7,"#454056"],[252,7,"#514758"],[447,12,"#625b69"],[695,10,"#686377"]])pipe(y,t,col);
  for(const x of [45,314]){
    metal(x-4,145,22,12,steel);
    metal(x,145,14,130,"#554e62");
    for(const y of [151,194,267])bolt(x+6,y);
    metal(x-4,439,18,24,steel);bolt(x+4,455);
  }
  rect(0,0,7,706,"#292436");rect(7,0,2,706,"#6c626d");
  rect(0,706,W,14,"#262132");rect(0,706,W,3,steel);

  if(style===1){
    metal(36,72,312,67,"#675762");
    rect(42,78,300,52,"#ae5e2d");rect(46,80,292,43,"#ffac46");
    for(const y of [85,97,110])rect(49,y,286,9,"#fff5af");
    for(let i=0;i<=4;i++)metal(44+i*72,78,5,48,"#94674d");
    light(c,192,105,192,411,"#ff963d",.66);
    light(c,192,524,188,450,"#ff9049",.14);
    metal(27,610,87,26,"#ab603a");rect(31,614,79,17,"#ffb358");
    for(let x=35;x<109;x+=8)rect(x,618,6,10,"#fff6be");
  }else if(style===2){
    metal(95,316,183,335,"#621d32");
    metal(103,323,166,315,"#b3323b","#ec6b58");
    rect(110,331,150,42,"#922439");rect(118,341,28,25,"#332739");
    rect(124,347,15,14,"#ee6e39");
    for(let x=159;x<255;x+=10)rect(x,346,7,14,"#ffc687");
    rect(109,384,153,2,"#702135");rect(109,386,153,2,"#ff6352");
    rect(125,411,96,104,"#441f33");rect(129,415,88,96,"#6e2535");
    for(let y=436;y<497;y++){
      const dx=round(Math.sqrt(31**2-(y-466)**2));
      rect(173-dx,y,dx*2,1,"#ffdbb1");
      if(dx>7)rect(180-dx,y,dx*2-14,1,"#a72236");
    }
    rect(169,447,9,42,"#ffd59d");rect(155,461,37,9,"#ffd59d");
    metal(233,446,21,60,"#662235");metal(238,455,9,40,rim);
    rect(124,525,100,12,"#ffdab5");rect(158,545,63,3,"#ffc884");
    for(let j=0;j<3;j++)metal(99,353+112*j,10,27,"#a8524b");
    slats(124,563,112,54);
    for(const x of [113,257])for(const y of [336,624])bolt(x,y);
    metal(144,296,86,20,steel);rect(156,277,60,25,"#db3136");
    rect(164,279,44,12,"#ffac65");light(c,187,288,132,126,"#ff412c",.88);
  }else if(style===3){
    metal(89,306,206,97,"#118068");rect(95,312,193,85,"#b7f0cb");rect(98,315,187,79,"#10756b");
    rect(115,326,37,58,"#d4f6bd");rect(120,331,27,53,"#067469");
    rect(158,329,10,10,"#fffdd3");rail(165,344,153,361,"#fffdd3",6);
    rail(158,356,176,374,"#fffdd3",6);rail(157,358,132,380,"#fffdd3",6);
    rail(162,346,181,354,"#fffdd3",5);rect(199,350,63,7,"#fffade");
    for(const y of [330,374])rail(258,352,237,y,"#fffade",7);
    light(c,188,360,192,120,"#34e27d",.3);
  }else if(style===4){
    slats(71,286,245,140);metal(187,286,8,140,steel);
    for(const x of [80,302])for(const y of [296,416])bolt(x,y);
  }else if(style===5){
    for(const u of [74,169,264])for(const v of [0,1]){
      rail(u+35*v,512,u+35*v+33,533,"#f8b06d",9);
      rail(u+35*v,554,u+35*v+33,533,"#f8b06d",9);
    }
  }
  return sheet;
}

// Select prefiltered tiles by projected size to keep small brackets from
// strobing as they approach. Allocate each set only when a tunnel is visible.
const levels=[];
function panel(style,f){
  const group=levels[style]??=[tile(style)];
  const index=f>60?0:f>27?1:f>14?2:3;
  while(group.length<=index){
    const source=group.at(-1),next=document.createElement("canvas");
    next.width=source.width/2;next.height=source.height/2;
    next.getContext("2d").drawImage(source,0,0,next.width,next.height);
    group.push(next);
  }
  return group[index];
}

export function cladding(c,p,q,side,m,d,z,end){
  const a=p.x+side*4.72*p.f,b=q.x+side*4.72*q.f;
  const lo=max(leftEdge,round(min(a,b))),hi=min(rightEdge,round(max(a,b)));
  if(lo>=hi)return;
  const idx=wrap(m,48);
  const style=idx%12===0?1:idx===15?2:idx===33?3:idx===6||idx===27?4:idx===42?5:0;
  const texture=panel(style,p.f);
  for(let x=lo;x<hi;x++){
    const t=clamp((x+.5-a)/(b-a)),f=mix(p.f,q.f,t);
    const s=t*q.f/f;
    const u=wrap(floor((d+mix(z,end,s))*texture.width/3),texture.width);
    const y=round(mix(p.y,q.y,t)),h=round(5.6*f);
    c.drawImage(texture,side<0?u:texture.width-1-u,0,1,texture.height,x,y-h,1,h);
  }
}

// Strip fixtures stay at their surveyed metre even when a vehicle divides
// the section. Shallow cable trays follow the ceiling down to the exit.
export function soffit(c,cam,s,item,p,q,wall) {
  const {z,end,m}=item,first=max(.82,z),start=m-s.distance;
  if(z>=90||q.y-5.6*q.f< -12)return;
  const strip=(a,b,h,color)=>wall(color,[
    [p.x+a*p.f,p.y-h*p.f],[p.x+b*p.f,p.y-h*p.f],
    [q.x+b*q.f,q.y-h*q.f],[q.x+a*q.f,q.y-h*q.f]
  ]);
  if(z<49)for(const side of [-1,1]){
    for(const [u,w,col] of [[3.88,.36,ink],[3.92,.057,steel],[4.1,.04,"#b46947"],[1.87,.58,"#141425"],[1.93,.046,"#5a556a"]])
      strip(side*u,side*(u+w),5.53,col);
  }
  if(m%6===0&&start>=first-.001){
    const y=p.y-5.6*p.f;
    box(c,p.x-4.72*p.f,y,9.44*p.f,max(1,p.f*.13),"#111228");
    box(c,p.x-4.72*p.f,y,9.44*p.f,max(1,p.f*.044),"#595267");
  }
  if(m%12!==0)return;
  const from=max(first,start+.41),to=min(end,start+2.59);
  if(to<=from)return;
  const a=cam.project(from),b=cam.project(to);
  for(const side of [-1,1]){
    const u=a.x+2.16*side*a.f,v=b.x+2.16*side*b.f;
    const tube=(w,col,h)=>{
      const y=a.y-a.f*h,t=b.y-b.f*h;
      wall(col,[[u-w*a.f,y],[u+w*a.f,y],[v+w*b.f,t],[v-w*b.f,t]]);
      if(t-y<1.7)box(c,v-w*b.f,t,max(1,w*b.f*2),1,col);
    };
    tube(.33,"#13121e",5.46);tube(.25,"#b06947",5.41);
    tube(.18,"#ffc270",5.37);tube(.108,"#fffad0",5.36);
    const at=start+1.5;
    if(at>=first&&at<end){
      const t=cam.project(at),k=t.f,x=t.x+2.16*side*k,y=t.y-5.4*k;
      light(c,x,y,k*2,k*2.15,"#ff7b2d",.54);
      light(c,x,y,k*1.63,k*.22,"#ffcf82",.61);
      const ux=t.x+4.65*side*k;
      light(c,ux,t.y-4.74*k,k*1.8,k*2.41,"#ff7327",.36);
      light(c,ux,t.y-1.18*k,k*.64,k*1.83,"#ff883e",.24);
    }
  }
}
