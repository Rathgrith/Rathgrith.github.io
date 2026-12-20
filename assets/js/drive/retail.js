// Store identity is shared by the projecting sign, fascia, display and lighting.
// Names and emblems are pixel art so the layout stays identical without a font.
import {box,line} from "./sky.js";

const {round,floor}=Math;
export const shops=[
  {name:"ラーメン",blade:"ラーメン",trim:"#ac342f",ink:"#512535",lamp:"#ff6438",light:"#ffca69"},
  {name:"MART 24",blade:"24H",trim:"#156ca2",ink:"#133756",lamp:"#5adcff",light:"#bcffda"},
  {name:"ORBIT CAFE",blade:"CAFE",trim:"#30766e",ink:"#213548",lamp:"#6cf4bf",light:"#ffdc91"},
  {name:"ARCADE",blade:"GAME",trim:"#8d3560",ink:"#2a224d",lamp:"#ff5eae",light:"#64e3ff"},
  {name:"TIDE SURF",blade:"SURF",trim:"#2b7893",ink:"#204264",lamp:"#49dcea",light:"#ffbe73"},
  {name:"BAKERY",blade:"BAKE",trim:"#a05239",ink:"#522f40",lamp:"#ff9b47",light:"#fff3b6"}
];

const letters={
  A:"0e11111f111111",B:"1e11111e11111e",C:"0f10101010100f",D:"1e11111111111e",
  E:"1f10101e10101f",F:"1f10101e101010",G:"0e11101711110e",H:"1111111f111111",
  I:"0e04040404040e",J:"0702020212120c",K:"11121418141211",L:"1010101010101f",
  M:"111b1515111111",N:"11191513111111",O:"0e11111111110e",P:"1e11111e101010",
  R:"1e11111e141211",S:"0f10100e01011e",T:"1f040404040404",U:"1111111111110e",
  V:"11111111110a04",W:"11111115151b11",Y:"11110a04040404","0":"0e11131519110e",
  "1":"040c040404040e","2":"0e11010204081f","4":"02060a121f0202","7":"1f010204080808",
  ラ:"0e001f01020408",ー:"0000001f000000",メ:"0101120a040a10",ン:"00180101020618"
};
export function label(c,text,x,y,size,color) {
  for(const ch of text){
    if(letters[ch])for(let row=0;row<7;row++){
      const bits=parseInt(letters[ch].slice(2*row,2*row+2),16);
      for(let col=0;col<5;col++)if(bits&(16>>col))box(c,x+col*size,y+row*size,size,size,color);
    }
    x+=size*6;
  }
}

// Centred, 13 by 11 grid. Two colours let the enamel and neon versions
// share a silhouette even when only a dozen screen pixels are available.
const logos=[
  [0x0224,0x0448,0x0224,0,0x1fff,0x0ffe,0x07fc,0x03f8,0x01f0,0x00e0,0x01f0],
  [0x0e00,0x1f00,0x0f80,0x07c0,0x03e3,0x01f7,0x00ff,0x007e,0x003c,0x0018,0],
  [0x0240,0x0480,0x0240,0,0x0ffc,0x0fa2,0x0fa2,0x0ffc,0x07c0,0,0x1ffc],
  [0x0120,0x01e0,0x07f8,0x0ffc,0x1fff,0x1bfb,0x1ddb,0x1ffb,0x0c0e,0x060c,0],
  [0x00f8,0x01fc,0x03c0,0x0780,0x0f80,0x0fc0,0x1fe3,0x1fff,0,0x0e38,0x11c7],
  [0x0078,0x00fc,0x01be,0x03cf,0x07e7,0x0cf6,0x0e7c,0x1f38,0x1fb0,0x0fe0,0x03c0]
];
export function emblem(c,i,x,y,n,col){
  logos[i].forEach((row,v)=>{
    for(let u=0;u<13;u++)if(row&(4096>>u))box(c,x+n*(u-6),y+n*(v-5),n,n,col);
  });
}

// Paint a shop at 50 texels/metre. Both faces share a continuous window
// head, but only the street-facing one has an entrance.
export function paintStore(c,i,night,w,h,side,rand,bevel,poster){
  const {name,trim,ink,lamp,light}=shops[i];
  const ramen=i===0,mart=i===1,cafe=i===2,arcade=i===3,surf=i===4,baker=i===5;
  const edge=night?"#10122b":"#2c263c",paper=night?"#fffacc":"#fff3d4";
  const gold=night?"#ff9b31":"#f1aa53";
  const metal=night?"#697397":"#c8bdb1",timber=night?"#763e3b":"#99543d";
  const rect=(...args)=>box(c,...args);
  const base=h-13,top=62,panes=side?3:5,step=floor((w-30)/panes);
  const center=side?-1:mart?3:2;
  function shelter(x,y){
    rect(x-1,y,3,20,edge);
    for(let k=0;k<7;k++)rect(x-k-3,y+11+k,7+2*k,1,trim);
    rect(x-9,y+18,19,3,paper);
    for(let j=1;j<20;j++)rect(x-9-j,y+20+j,18+2*j,1,"#ffcf651e");
  }
  function stock(x,y,width){
    // Backlit bread racks and coolers in the grocery.
    for(let k=0;k<3;k++){
      const sy=y-17-19*k;
      for(let u=x+6;u<x+width-15;u+=baker?17:7){
        const col=[trim,"#edb54d","#d8574c","#5084aa",paper][rand(5)];
        if(baker){
          rect(u,sy-6,15,6,timber);rect(u+2,sy-9,11,6,"#e8a05c");
          rect(u+4,sy-9,4,2,paper);rect(u+10,sy-8,2,3,light);
        }else{
          const rh=8+rand(7);
          rect(u,sy-rh,5,rh,col);rect(u+1,sy-rh-2,3,2,paper);
          rect(u,sy-rh+3,5,2,paper);
        }
      }
      rect(x+4,sy,width-9,4,edge);rect(x+4,sy,width-9,1,paper);
      rect(x+7,sy,width*.23,3,light);
    }
  }
  function cabinets(x){
    for(let j=0;j<2;j++){
      const u=x+9+36*j,y=base-81+(j?5:0),neon=j?lamp:light;
      rect(u,y,33,79,edge);rect(u,y,33,3,neon);
      rect(u+3,y+5,27,6,trim);rect(u+5,y+7,17,2,paper);
      rect(u+5,y+16,23,21,j?"#763667":"#375585");
      if(rand(3))emblem(c,3,u+16,y+26,1,neon);
      else {
        for(let t=0;t<8;t++)rect(u+6+rand(18),y+17+rand(16),2,2,paper);
        rect(u+12,y+32,11,2,neon);rect(u+16,y+30,3,2,neon);
      }
      rect(u-1,y+44,35,6,trim);rect(u-1,y+44,35,2,neon);
      rect(u+7,y+39,3,5,metal);rect(u+6,y+38,5,4,"#ff6448");
      rect(u+17,y+52,10,14,ink);rect(u+20,y+56,4,3,light);
    }
  }
  function boards(x){
    for(let n=0;n<3;n++){
      const u=x+17+24*n,paint=[paper,trim,"#ed8554"][n];
      for(let j=-44;j<44;j++){
        const r=round(10*Math.sqrt(1-j*j/1936));
        rect(u-r,base-54+j,2*r,1,paint);
      }
      rect(u-1,base-97,2,83,ink);
      rect(u-8,base-76,17,5,light);rect(u-8,base-69,17,2,lamp);
    }
    rect(x+2,base-17,step-6,8,timber);
  }
  function diner(x,j){
    const mid=x+round(step/2);
    const wood=cafe?"#623e42":timber;
    // One continuous back wall. The fittings change from pane to pane.
    rect(x+4,top+59,step-9,55,wood);
    for(let u=7;u<step-8;u+=8)rect(x+u,top+62,2,46,"#351b3066");
    rect(x+4,top+58,step-9,4,light);
    if(cafe&&j%2===1){
      bevel(mid-25,top+20,50,34,ink,timber);
      rect(mid-16,top+24,31,2,paper);
      for(let k=0;k<5;k++){
        rect(mid-20,top+29+4*k,14+rand(12),2,metal);rect(mid+12,top+29+4*k,6,2,light);
      }
    }else if(ramen){
      for(let u=10;u<step-9;u+=16){
        const y=top+25+rand(5);
        rect(x+u,y,11,24,paper);rect(x+u+2,y+2,7,5,trim);
        for(let k=0;k<4;k++)rect(x+u+4,y+9+3*k,2+rand(4),2,ink);
      }
    }else shelter(mid,top+6);
    if(cafe){
      rect(mid-27,base-45,54,5,timber);rect(mid-27,base-45,54,1,light);
      rect(mid+6,base-53,8,8,trim);
      for(let t=0;t<9;t++)rect(mid+rand(16),base-56-rand(9),5,5,t%2?"#729449":"#426247");
      rect(mid-3,base-40,6,32,edge);rect(mid-11,base-10,22,3,edge);
      rect(mid-8,base-54,10,9,paper);rect(mid-10,base-47,15,2,metal);
      rect(mid-12,base-53,4,6,paper);rect(mid-11,base-52,3,3,ink);
      rect(mid-6,base-54,6,2,timber);
    }else{
      rect(x+3,base-53,step-7,46,timber);
      for(let u=8;u<step-8;u+=6)rect(x+u,base-51,2,42,"#482537a8");
      rect(x+2,base-52,step-5,5,light);
      rect(mid-7,base-68,5,15,edge);rect(mid-6,base-73,3,6,ink);
      rect(mid+1,base-66,7,13,paper);
    }
    for(const u of [mid-24,mid+24]){
      rect(u-10,base-31,21,6,ramen?trim:edge);
      if(cafe){
        rect(u-10,base-51,21,19,ink);rect(u-8,base-49,17,16,trim);
        rect(u-5,base-47,11,3,ink);rect(u-10,base-31,21,2,metal);
      }
      for(const v of [-7,5])rect(u+v,base-25,3,19,edge);
    }
  }
  rect(0,44,w,h-44,arcade?ink:ramen?timber:edge);
  for(let j=0;j<panes;j++){
    const x=15+j*step,mid=x+round(step/2),door=j===center;
    bevel(x,top,step-1,base-top,edge,metal);
    rect(x+4,top+5,step-9,base-top-10,arcade?"#502873":night?mart?"#4395b0":"#c7612d":"#79616b");
    rect(x+4,top+6,step-9,52,arcade?"#312044":light);
    rect(x+4,top+6,step-9,19,night?"#19163416":"#19163433");
    if(!arcade&&!surf){
      // Recessed transom and fittings behind the front plate glass.
      rect(x+5,top+22,step-10,3,ramen?timber:metal);
      for(let u=12;u<step-10;u+=24){
        rect(x+u,top+30,13,3,night?paper:light);
        rect(x+u,top+34,9,7,"#83414b50");
      }
    }
    if(door){
      rect(x+5,top+12,step-11,106,ink);
      rect(x+4,base-19,step-9,14,metal);
      rect(x+4,base-71,step-9,6,trim);
      rect(mid-3,top+9,6,base-top-12,edge);
      for(const dir of [-1,1])bevel(mid+dir*8-2,base-58,4,21,metal);
      rect(mid-16,base-91,32,14,trim);label(c,"OPEN",mid-11,base-88,1,paper);
    }else if(mart||baker){
      stock(x,base,step);rect(x+7,top+12,step-16,4,paper);
    }else if(arcade)cabinets(x);
    else if(surf)boards(x);
    else diner(x,j);
    rect(x+4,base-8,step-9,4,ink);
    rect(x+4,top+5,step-9,base-top-12,night?"#ffc3630d":"#80d5f937");
    // Broken streaks span panes rather than repeating in each one.
    if(j%3!==2){
      const start=j%3?37:13;
      line(c,x+6,top+72+start,x+step-28,top+start,"#fffbed2d",5);
      line(c,x+8,top+81+start,x+step-19,top+start,"#fffbed39",2);
    }
    rect(x+4,top+5,step-9,8,"#1615325c");
    if(!door&&(mart||arcade||baker)&&j%3===0)poster(x+9,top+32,j+i);
    if(mart||arcade){
      rect(x+2,top+24,step-5,4,edge);rect(x+2,top+28,step-5,1,metal);
      if(mart)rect(x+4,base-23,step-9,5,trim);
    }
    if(ramen&&!door){
      for(let k=0;k<3;k++){
        rect(x+1+29*k,58,28,32,trim);rect(x+1+29*k,83,28,2,light);
      }
      emblem(c,i,mid,74,1,paper);
    }
  }
  // Large fascia, outlined cap and lower valance. Keep the type broad
  // enough to survive the first two reductions of the perspective texture.
  const board=ramen?(night?"#f53721":trim):mart||surf?(night?"#d9ffff":paper):arcade||cafe?ink:night?"#ffdb6a":light;
  const text=ramen?paper:mart||surf||baker?(night?ink:trim):night?lamp:paper;
  rect(0,0,w,60,edge);
  rect(1,4,w-2,47,board);
  rect(0,1,w,2,metal);
  const size=ramen?5:4,tx=round((w-(6*name.length-1)*size+44)*.5);
  const margin=tx-55;
  if(ramen||cafe||baker){
    for(let x=4;x<w;x+=18)rect(x,4,1,46,"#48223533");
    for(const y of [6,47])rect(6,y,w-12,2,ramen?light:trim);
  }
  for(const x of [0,w-margin])for(let k=0;k<3;k++){
    const col=arcade?k%2?light:lamp:mart?k%2?"#389969":trim:ramen||cafe?light:trim;
    rect(x,17+k*9,margin,arcade?3:5,col);
  }
  emblem(c,i,tx-28,26,3,arcade?light:ramen?light:text);
  const ty=28-floor(7*size*.5);
  if(arcade||ramen)label(c,name,tx+2,ty+2,size,arcade?trim:ink);
  label(c,name,tx,ty,size,text);
  rect(0,53,w,6,mart?"#168e63":trim);
  rect(0,60,w,3,night?light:metal);
  if(arcade||ramen||baker){
    const bulbs=arcade?"#ff4fbd":gold;
    for(let x=3;x<w;x+=12){
      rect(x,53,9,6,bulbs);rect(x+2,54,5,3,paper);
    }
  }
  if(night){
    rect(0,4,w,2,arcade?lamp:light);
    rect(0,49,w,2,arcade?lamp:light);
    for(const x of [2,w-10]){
      rect(x,65,8,base-64,trim);rect(x+2,66,4,base-67,lamp);
      rect(x+3,66,1,base-67,paper);
    }
  }
  rect(0,h-12,w,12,metal);rect(0,h-12,w,2,paper);
  for(let x=0;x<w;x+=32)rect(x,h-11,1,11,ink);
  if(side&&i!==4){
    bevel(16,h-54,43,47,trim);poster(24,h-50,i);
  }
}
