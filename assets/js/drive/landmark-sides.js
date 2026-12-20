// Fixed side elevations for the five inland landmarks. Each material uses
// its own scale, tuned for the span of the windows, tiles or stone course.
import {box,line} from "./sky.js";
import {hash} from "./road.js";
import {label} from "./retail.js";

const ink="#201e38",navy="#34304e",blue="#494f73",slate="#717a9a";
const copper="#ae4944",wood="#633646",sand="#bc775a",gold="#ffb45f";
const glass="#3e5673",steel="#98a5bb",snow="#d5ecf3",cream="#ffeac0";
const cache=new Map();

export function sideArt(name){
  if(cache.has(name))return cache.get(name);
  const image=document.createElement("canvas"),c=image.getContext("2d");
  function size(w,h){image.width=w;image.height=h;}
  const rect=(...args)=>box(c,...args);
  const rule=(...args)=>line(c,...args);
  function frame(x,y,w,h,col,trim=steel){
    rect(x,y,w,h,ink);rect(x+1,y+1,w-3,h-3,col);
    rect(x,y,w,1,trim);rect(x,y,1,h-1,trim);
  }
  function window(x,y,w,h,lit=false){
    frame(x,y,w,h,lit?gold:glass);
    rect(x+3,y+4,w-6,h*.44,lit?cream:"#7896b2");
    if(!lit)rule(x+4,y+h*.56,x+.43*w,y+3,"#d7fff957",3);
    for(const a of [.33,.67])rect(x+a*w,y+2,3,h-3,navy);
    rect(x+1,y+h*.34,w-2,3,navy);
    frame(x-3,y+h-2,w+6,5,blue);
  }
  function slats(y,h){
    for(let x=2;x<image.width;x+=8){
      rect(x,y,6,h,wood);rect(x,y,1,h,sand);
    }
  }
  function railing(y,height){
    for(let x=3;x<image.width;x+=12)frame(x,y,4,height,blue);
    frame(0,y,image.width,5,blue);
    frame(0,y+height-2,image.width,5,navy);
  }
  switch(name){
    case "course0":case "course1":case "course2":
    case "course3":case "course4":case "course5":{
      size(448,20);
      rect(0,0,448,20,navy);
      for(let x=1,k=+name[6]*37+1;x<448;k++){
        const w=18+Math.floor(hash(k)*33);
        const col=[blue,slate,"#5f607e","#43425f"][Math.floor(4*hash(k*13))];
        rect(x,1,w-2,17,col);rect(x,1,w-3,2,steel);rect(x,2,1,13,slate);
        rect(x+2,17,w-6,1,navy);rect(x+4,5,w*.25,2,"#c7bac52f");
        if(k%3===0)rule(x+3,1,x+w*.44,14,"#2a234653");
        x+=w;
      }
      break;
    }
    case "keep":{
      size(304,60);
      rect(0,0,304,60,"#bfaca1");rect(0,3,304,47,"#d6cabb");
      rect(0,1,304,11,"#30203955");
      for(let x=10;x<298;x+=38){
        frame(x,18,18,23,glass,sand);
        for(let k=4;k<17;k+=5)rect(x+k,19,2,21,ink);
        rect(x-2,41,23,3,wood);
      }
      for(const x of [0,294])frame(x,0,10,60,navy);
      rect(0,51,304,9,navy);rect(0,52,304,2,slate);
      break;
    }
    case "temple":{
      size(240,78);
      rect(0,0,240,78,navy);slats(4,71);
      for(let x=14;x<230;x+=54){
        window(x,17,43,38,x%5<3);
        for(let u=x+5;u<x+43;u+=5)rect(u,18,2,36,wood);
      }
      for(let x=3;x<238;x+=55){
        frame(x,0,8,77,copper,sand);rect(x,58,8,5,gold);
      }
      rect(0,0,240,12,wood);rect(0,11,240,3,copper);
      for(let x=0;x<240;x+=13)rect(x,0,6,6,sand);
      break;
    }
    case "templeRail":{
      size(240,25);
      for(let x=0;x<240;x+=13)rect(x,3,5,20,copper);
      frame(0,0,240,5,copper,gold);frame(0,17,240,8,wood,sand);
      break;
    }
    case "tile":case "templeTile":{
      size(320,40);
      const temple=name==="templeTile";
      // Upturned corners, copper drip edge and the rafter ends below.
      for(let i=0;i<320;i++){
        const v=2*Math.abs(i-160)/320;
        const y=12-Math.round(11*v**7);
        rect(i,y,1,16,ink);rect(i,y+2,1,9,i%8?blue:slate);
        rect(i,y+11,1,2,temple?gold:steel);
        rect(i,y+15,1,9,temple?wood:navy);
        if(i%12<7)rect(i,y+16,1,6,temple?copper:blue);
      }
      break;
    }
    case "wings":{
      size(300,132);
      railing(1,24);
      rect(0,26,300,106,navy);rect(0,31,300,91,blue);
      for(let x=11;x<290;x+=47)window(x,51,34,50,x<170);
      frame(0,28,300,10,blue);
      for(const x of [5,146,287])frame(x,33,6,93,slate);
      break;
    }
    case "tower":{
      size(228,194);
      rect(0,0,228,194,"#a5867d");
      for(let x=8;x<220;x+=42){
        window(x,45,32,42,x<130);
        window(x,124,32,40,x>62);
        frame(x-4,0,4,184,slate);
      }
      for(const y of [0,97,183])frame(0,y,228,10,blue);
      break;
    }
    case "deck":{
      size(256,54);
      rect(0,0,256,25,ink);frame(0,4,256,16,blue,snow);
      railing(23,24);
      for(let x=4;x<256;x+=28)rect(x,45,8,3,cream);
      break;
    }
    case "lodge":{
      size(360,191);
      rect(0,0,360,191,navy);slats(0,177);
      for(let x=15;x<330;x+=67){
        window(x,19,51,43,x<120);window(x,109,51,51,x>90&&x<250);
        frame(x-12,0,7,173,wood,sand);
      }
      rect(0,0,360,15,"#20173078");
      frame(0,85,360,10,navy);
      frame(0,174,360,17,slate);
      for(let x=3;x<360;x+=7)rect(x,168+hash(x)*10,10,11,snow);
      break;
    }
    case "frost":{
      size(400,48);
      rect(0,0,400,23,navy);rect(0,5,400,9,slate);
      rect(0,0,400,8,snow);
      for(let x=0;x<400;x+=6){
        const h=4+Math.round(25*hash(x));
        rect(x,6,6,7,snow);rect(x,11,3,h,steel);rect(x,11,2,h,snow);
      }
      break;
    }
    case "balcony":{
      size(338,40);
      railing(0,28);frame(0,28,338,12,blue,snow);rect(0,28,338,4,snow);
      break;
    }
    case "garage":{
      size(300,167);
      rect(0,0,300,167,"#d69d71");rect(0,111,300,16,"#a03845");
      for(let y=25;y<139;y+=10)rect(3,y,294,1,"#48213336");
      frame(0,0,300,14,wood,copper);frame(0,144,300,23,blue);
      for(const x of [13,149]){
        frame(x,41,130,111,slate);
        for(let y=46;y<148;y+=5)rect(x+3,y,123,2,blue);
        for(let j=0;j<4;j++)window(x+6+j*30,56,26,19);
        rect(x+6,34,113,3,cream);
      }
      rect(48,8,200,27,copper);label(c,"AUTO SERVICE",78,14,2,cream);
      break;
    }
    case "awning":{
      size(356,58);
      rect(0,0,356,58,ink);rect(0,3,356,46,"#b93939");
      rect(0,5,356,6,"#ef7250");rect(0,29,356,11,cream);rect(0,43,356,5,gold);
      for(let i=0;i<356;i+=59)rect(i,3,2,45,"#793045");
      rect(107,12,136,29,wood);label(c,"OIL",151,16,3,cream);
      for(let x=12;x<356;x+=74)rect(x,53,40,4,cream);
      break;
    }
    case "pump":{
      size(48,124);
      frame(0,0,48,124,"#9b3341",gold);
      frame(4,9,40,25,cream,copper);
      for(let i=0;i<7;i++)rect(6,54+i*5,33,2,ink);
      rule(8,37,8,104,ink,5);rule(36,38,36,104,ink,5);
      rect(8,103,31,5,ink);rect(23,23,16,29,navy);
      rect(25,24,4,20,steel);
      break;
    }
  }
  cache.set(name,image);
  return image;
}
