// Side elevation, 3 pixels per logical texel. The belt line is row 60.
// Mirrors and the taxi lamp are projected separately from the body.
import { carFinish } from "./coachwork.js";
import { box, line } from "./sky.js";

const cache = new Map();
const silver={body:"#c7bdd0",dark:"#817a9b",light:"#efe4dd",trim:"#cac5cc",style:"chrome"};
const cab={body:"#ef9a37",dark:"#a54832",light:"#ffd798",trim:"#ffe6bc",style:"taxi"};
const ink="#19192e",rubber="#29293e",steel="#535772",chrome="#b4b8cd",sun="#fff2d8";

export function sedanSide(type,phase,car) {
  const finish=type==="taxi"?cab:carFinish(car)||silver;
  const {body,dark,light,trim,style}=finish;
  const key=(finish.id??style)+":"+phase;
  if(cache.has(key))return cache.get(key);
  const image=document.createElement("canvas");
  image.width=426;image.height=126;
  const c=image.getContext("2d");
  const r=(x,y,w,h,color)=>box(c,x,y,w,h,color);
  const l=(x,y,u,v,color,n=1)=>line(c,x,y,u,v,color,n);
  function disc(x,y,radius,color){
    for(let j=-radius;j<=radius;j++){
      const width=Math.floor(Math.sqrt(radius*radius-j*j));
      r(x-width,y+j,width*2+1,1,color);
    }
  }

  // Enamel roof, painted pillars and a pair of deep-set side windows.
  for(let y=15;y<60;y++){
    const d=Math.round((y-15)*51/45),x=150-d;
    r(x,y,145+2*d,1,ink);
    if(y>=17)r(x+3,y,139+2*d,1,y<=19?light:body);
    if(y<23)continue;
    const a=x+10,b=434-x;
    r(a-3,y,b-a+6,1,ink);
    if(y>=25&&y<=55){
      r(a,y,b-a,1,y<28?"#c6b8b5":y<45?"#6390b3":"#426083");
      const sky=Math.min(b,291-(y-25)*3);
      if(y>=28&&sky>a)r(a,y,sky-a,1,"#8cb0c6");
    }
  }
  l(104,58,148,19,light,2);l(296,19,341,58,dark,2);
  r(154,18,66,1,sun);
  // Silhouettes remain behind the reflected clouds.
  for(const x of [195,285]){
    r(x,43,11,11,rubber);r(x+2,41,8,2,ink);
    r(x-6,51,17,5,ink);r(x+2,42,6,1,steel);
  }
  function occupant(x){
    disc(x,42,8,ink);r(x-7,41,5,7,"#6b5c6e");r(x-8,43,2,2,steel);
    r(x-4,47,8,5,rubber);r(x-7,50,18,6,ink);r(x-9,53,7,3,rubber);
  }
  occupant(182);
  if(style==="taxi"||finish.id===3)occupant(273);
  l(175,51,155,53,rubber,3);l(151,47,157,55,ink,2);
  for(const x of [172,181,269,275]){
    l(x,28,x-23,51,"#d7edf346",x===172||x===269?4:1);
  }
  r(144,27,92,1,"#fff6d488");r(255,29,30,2,"#b3d7d9");
  r(219,23,12,35,ink);r(221,25,7,30,rubber);r(221,25,1,26,steel);
  l(293,24,304,55,ink,3);l(296,24,307,55,steel);
  r(110,56,222,2,ink);r(111,58,220,1,chrome);

  // Stamped shoulders, sill, rubbing strip and the lock recesses.
  r(0,60,426,54,ink);r(0,61,426,46,dark);
  r(0,61,426,24,body);r(1,61,424,3,light);
  r(12,61,79,1,sun);r(115,61,171,1,sun);
  r(0,65,426,3,"#fff4db28");r(1,81,424,4,"#16122b34");
  r(0,87,426,8,rubber);r(0,88,426,2,style==="sport"?steel:trim);
  r(0,95,426,2,"#16122b66");r(2,103,422,3,body);
  r(1,108,424,2,steel);
  if(style==="taxi"){
    for(let i=0;i<54;i++)r(104+i*4,77+i%2*4,4,4,ink);
  }else if(style==="stripe")r(2,79,422,2,trim);
  if(style==="sport"){
    r(109,105,207,4,rubber);r(110,105,206,1,light);
    r(20,67,19,3,trim);r(25,67,3,3,dark);
  }
  for(const x of [116,225]){
    r(x,60,2,44,dark);r(x+1,61,1,42,ink);r(x+2,68,1,17,"#fff0c860");
  }
  l(307,60,313,72,ink);l(313,72,298,104,ink);
  for(const x of [193,279]){
    r(x,69,23,7,dark);r(x+1,70,21,5,ink);
    r(x+2,70,19,2,chrome);r(x+3,70,12,1,sun);r(x+4,76,15,1,light);
  }
  r(217,76,3,3,steel);r(218,76,1,2,sun);
  r(369,66,19,12,dark);r(370,67,17,10,body);r(370,66,16,1,light);
  // Wraparound lenses meet the face art. Front is on the left.
  r(0,69,20,17,ink);r(0,70,17,14,"#ffac46");r(0,70,9,14,"#ffe199");
  r(0,72,14,3,sun);r(12,76,2,6,"#d98441");
  r(99,72,10,4,dark);r(100,72,8,3,"#ffac46");r(100,72,6,1,sun);
  r(398,69,28,17,ink);r(400,70,26,14,"#b42b45");r(400,70,26,8,"#ef4541");
  r(400,70,10,8,"#ffac46");r(401,72,25,2,"#ffb489");r(412,81,14,2,"#ff7561");
  r(0,98,11,5,rubber);r(0,99,8,2,sun);r(409,99,16,3,"#e44e48");

  // A fixed rolled lip and tread surround the rotating alloy spokes.
  for(const x of [78,348]){
    for(let j=-31;j<=31;j++){
      const dy=Math.round(Math.sqrt(31*31-j*j));
      const top=99-dy;
      r(x+j,top,1,114-top,ink);
      r(x+j,top,1,3,dark);r(x+j,top-1,1,1,j<5?light:body);
    }
    r(x+27,99,5,19,ink);r(x+30,104,2,11,steel);
    disc(x,100,25,ink);disc(x,100,23,rubber);disc(x,100,20,ink);
    disc(x,100,17,chrome);disc(x,100,15,steel);disc(x,100,13,ink);
    const count=style==="sport"?5:7;
    for(let i=0;i<count;i++){
      const angle=(i+phase/3)*Math.PI*2/count;
      const a=13*Math.cos(angle),b=13*Math.sin(angle);
      l(x-2,98,x+a-2,98+b,steel,5);
      l(x-1,99,x+a-1,99+b,chrome,3);
      l(x,100,x+a,100+b,b<0?sun:"#8e91ac");
    }
    disc(x,100,6,steel);disc(x,100,4,chrome);disc(x,100,2,ink);
    r(x-5,83,11,1,sun);
  }
  cache.set(key,image);
  return image;
}
