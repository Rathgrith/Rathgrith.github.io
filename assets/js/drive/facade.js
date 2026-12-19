// Close-range architectural textures. Both faces are painted at ~50 texels
// per metre. Dimensions in this file refer to texels, not screen pixels.
import {box,line} from "./sky.js";
import {hash} from "./road.js";

const {floor,round,min,max}=Math;
const trims=["#af4143","#366988","#317970","#975165"];
const lights=["#ff9c62","#76e7ff","#68ffcd","#ff8eb2"];
const letters={
  A:"0e11111f111111",B:"1e11111e11111e",C:"0f10101010100f",D:"1e11111111111e",
  E:"1f10101e10101f",F:"1f10101e101010",G:"0e11101711110e",H:"1111111f111111",
  I:"0e04040404040e",J:"0702020212120c",K:"11121418141211",L:"1010101010101f",
  M:"111b1515111111",N:"11191513111111",O:"0e11111111110e",P:"1e11111e101010",
  R:"1e11111e141211",S:"0f10100e01011e",T:"1f040404040404",U:"1111111111110e",
  V:"11111111110a04",W:"11111115151b11",Y:"11110a04040404","0":"0e11131519110e",
  "1":"040c040404040e","2":"0e11010204081f","4":"02060a121f0202","7":"1f010204080808"
};
function label(c,text,x,y,size,color) {
  for(const ch of text){
    if(letters[ch])for(let row=0;row<7;row++){
      const bits=parseInt(letters[ch].slice(2*row,2*row+2),16);
      for(let col=0;col<5;col++)if(bits&(16>>col))box(c,x+col*size,y+row*size,size,size,color);
    }
    x+=size*6;
  }
}

export function streetWalls(key,style,night){
  const tower=key==="tower",shop=key==="shop";
  const trim=trims[style],lamp=lights[style];
  const edge=night?"#141526":"#312c43",shadow=night?"#242340":"#53445b";
  const steel=night?"#595875":"#9a909a",lip=night?"#9086a0":"#eee0c6";
  const wall=night?["#61404f","#444567","#3d4a5a","#57405b"][style]:
    ["#c99578","#9694a8","#a8a390","#b68787"][style];
  const cream=night?"#ffd992":"#fff0c8";
  let seed=17+style*19;
  const rand=n=>floor(hash(++seed)*n);
  let c;
  const rect=(x,y,w,h,color)=>box(c,x,y,w,h,color);
  const rule=(x,y,u,v,color,n=1)=>line(c,x,y,u,v,color,n);
  function bevel(x,y,w,h,base,shine=lip,rim=edge){
    rect(x,y,w,h,rim);rect(x+1,y+1,w-2,h-2,base);
    rect(x,y,w,1,shine);rect(x,y,1,h-1,shine);
  }
  function pipe(x,y,h){
    rect(x,y,9,h,"#18162862");rect(x,y,6,h,shadow);
    rect(x+1,y,3,h,steel);rect(x+2,y,1,h,lip);
    for(let j=y+8;j<y+h-5;j+=49)bevel(x-2,j,10,4,steel);
  }
  function condenser(x,y){
    rect(x+4,y+4,45,31,"#0e102963");
    bevel(x,y,44,30,steel);
    rect(x+2,y+2,40,26,night?"#8c8491":"#dfc9b3");
    for(let k=-11;k<=11;k++){
      const r=round(Math.sqrt(126-k*k));
      rect(x+16-r,y+15+k,r*2,1,k%2?edge:shadow);
    }
    for(let j=0;j<5;j++)rect(x+7+j*4,y+10,1,11,steel);
    rect(x+14,y+13,5,5,lip);rect(x+31,y+5,9,4,trim);
    for(let j=0;j<5;j++)rect(x+32,y+13+j*2,8,1,shadow);
    for(const u of [4,32])rect(x+u,y+30,7,3,edge);
  }
  // Each window has an interior, a reflected sky, sliding tracks and a sill.
  function windowPane(x,y,w,h,lit){
    rect(x+3,y+4,w,h,"#1e172c73");rect(x-2,y-2,w+4,h+4,shadow);
    bevel(x,y,w,h,edge,steel);
    const glow=lit?(night?"#ffb45e":"#ffe0a2"):(night?"#30355c":"#4f657e");
    rect(x+4,y+3,w-8,h-6,glow);
    rect(x+4,y+3,w-8,round(h*.48),lit?cream:night?"#535484":"#a1b9c6");
    if(lit){
      const blind=rand(4);
      if(!blind)for(let v=5;v<h*.68;v+=4)rect(x+4,y+v,w-8,2,"#91545483");
      else {
        rect(x+6,y+3,round(w*.2),h-7,"#b247484c");
        for(let u=8;u<w*.2;u+=4)rect(x+u,y+3,2,h-8,"#9b44404d");
        rect(x+w-16,y+4,12,h-8,"#b34c415c");
        rect(x+round(w*.55),y+h-19,round(w*.24),15,"#54304453");
      }
    }else{
      for(let u=5;u<w-12;u+=10)rect(x+u,y+h*.49-rand(9),10,round(h*.36),"#2625405c");
      rule(x+7,y+h*.59,x+round(w*.43),y+5,"#fffad236",3);
      rule(x+13,y+h*.58,x+round(w*.43)+6,y+5,"#fffad249");
    }
    for(let u=1;u<=2;u++){
      const at=x+round(w*u/3);
      rect(at-2,y+2,4,h-5,edge);rect(at-2,y+3,1,h-7,steel);
    }
    rect(x+1,y+round(h*.27),w-2,3,edge);
    bevel(x-3,y+h-1,w+6,5,steel);
  }
  function cladding(w,h){
    rect(0,0,w,h,wall);
    for(let y=1;y<h;y+=10){
      rect(0,y,w,1,"#291c3638");rect(0,y+1,w,1,"#ffedbe24");
      for(let x=(y%20)*2;x<w;x+=40){
        rect(x,y,1,10,"#22152d2b");
        if(!rand(3))rect(x+1,y+1,38,8,rand(2)?"#17213b0e":"#ffe8a30f");
      }
    }
    for(let i=0;i<w*h/185;i++)rect(rand(w),rand(h),1+rand(3),1,"#190f2833");
    for(let x=0;x<w;x+=w-12)bevel(x,0,12,h,shadow,steel);
    rect(0,h-15,w,15,shadow);rect(0,h-14,w,1,steel);
    for(let x=0;x<w;x+=24)rect(x,h-12,1,11,edge);
  }
  function balcony(x,y,w){
    rect(x+2,y+9,w,26,"#17163056");
    rect(x,y+18,w,5,shadow);
    rect(x,y,w,21,"#20263b48");
    for(let i=1;i<w;i+=6){
      rect(x+i,y,2,21,edge);rect(x+i,y,1,19,steel);
    }
    bevel(x-2,y-2,w+4,5,shadow);
    bevel(x-2,y+18,w+4,9,shadow,steel);
  }
  function apartments(w,h,side){
    cladding(w,h);
    const floors=tower?8:2, pitch=h/floors;
    for(let level=0;level<floors;level++){
      const y=round(level*pitch);
      const height=round(pitch);
      rect(0,y,w,12,"#25172875");bevel(0,y,w,7,shadow,steel);
      const columns=tower?4:side?2:3, step=floor((w-43)/columns);
      const occupied=level===floors-1&&!side;
      for(let i=0;i<columns;i++){
        const x=22+i*step;
        if(i===1&&occupied){
          const width=step-12;
          const doorY=y+22, doorH=height-28;
          bevel(x,doorY,width,doorH,edge);
          for(let j=5;j<width-6;j+=5)rect(x+j,doorY+3,3,doorH-5,night?"#824a45":"#95534b");
          rect(x+7,doorY+6,width-14,19,cream);
          for(let j=10;j<width-7;j+=7)rect(x+j,doorY+6,2,19,shadow);
          rect(x+width-12,doorY+34,3,15,"#e6ab63");
          bevel(x-5,y+height-10,width+10,9,steel);
          bevel(x-12,y+13,width+24,9,shadow);
        }else{
          const wh=round(height*.54);
          windowPane(x,y+22,step-14,wh,rand(100)<(night?58:29));
          if(i===0&&level===floors-1)condenser(x+1,y+height-38);
          else if(side&&rand(2)) {
            rect(x+9,y+wh+22,26,5,trim);
            for(let j=0;j<8;j++)rect(x+10+rand(24),y+wh+15+rand(6),4,3,"#637453");
          }
        }
      }
      if(!occupied&&(!side||level%3===0))balcony(15,y+height-32,w-32);
      if(!tower&&!level){
        // Stepped tile courses above the lower storey.
        for(let v=0;v<13;v+=4){
          rect(0,y+height-6+v,w,4,edge);
          for(let x=0;x<w;x+=7)rect(x,y+height-6+v,6,3,steel);
        }
      }
    }
    pipe(side?14:w-18,0,h-8);
    if(side&&tower)pipe(w-23,0,h);
    if(!tower){
      for(let j=0;j<5;j++)bevel(w-56,h-47+j*4,22,3,steel,shadow);
      bevel(w-66,h-63,26,12,trim);
      label(c,"12",w-60,h-60,1,cream);
    }
  }

  function poster(x,y,i){
    const ink=["#ce4858","#216988","#cb813b","#598b79"][i%4];
    bevel(x,y,26,36,cream);rect(x+2,y+2,22,11,ink);
    rect(x+5,y+5,15,2,cream);rect(x+5,y+9,12,1,cream);
    rect(x+4,y+27,17,2,ink);rect(x+4,y+31,11,1,shadow);
    for(let j=0;j<9;j++)rect(x+7+rand(8),y+14+rand(7),6,4,ink);
  }
  function store(w,h,side){
    cladding(w,h);
    const panes=side?3:5, step=floor((w-32)/panes);
    const door=side?-1:2;
    for(let i=0;i<panes;i++){
      const x=16+i*step;
      const y=62,base=h-14;
      bevel(x,y,step-1,base-y,edge);
      rect(x+4,y+5,step-9,base-y-10,night?"#b75c45":"#716375");
      rect(x+4,y+8,step-9,36,"#ffc074");
      rect(x+8,y+11,step-17,4,"#fff8b8");
      rect(x+6,y+24,step-14,3,"#a55544");
      for(let k=0;k<3;k++){
        const sy=base-19-19*k;
        for(let j=6;j<step-11;j+=7){
          const rh=7+rand(8);
          rect(x+j,sy-rh,5,rh,[trim,"#ffcd64","#eb6b56","#6392aa","#fff0d0"][rand(5)]);
          rect(x+j,sy-rh+3,5,2,cream);
        }
        rect(x+4,sy,step-9,4,shadow);
        rect(x+4,sy,step-9,1,lip);
      }
      rect(x+4,y+5,step-8,base-y-12,night?"#ffe27824":"#7accf626");
      rule(x+6,y+72,x+step-28,y+6,"#fffbed48",5);
      rule(x+8,y+81,x+step-19,y+7,"#fffbed40",2);
      rect(x+3,y+33,step-6,4,edge);rect(x+2,y+36,step-4,1,steel);
      if(i===door){
        bevel(x,base-20,step,20,shadow);
        rect(x+4,base-71,step-8,6,trim);
        rect(x+step/2-3,y+36,6,base-y-36,edge);
        for(const dir of [-1,1])bevel(x+step/2+dir*8-2,base-58,4,21,steel);
        label(c,"OPEN",x+step/2-11,base-83,1,cream);
      }else if(i%2===0)poster(x+8,y+43,i+style);
      else if(!side)poster(x+step-37,y+48,i+style);
    }
    rect(0,43,w,34,"#17132c67");
    bevel(0,3,w,43,trim);
    rect(2,8,w-4,30,night?edge:"#fff0cd");
    for(let x=8;x<w;x+=22)rect(x,9,1,28,"#26182c24");
    const name=["COFFEE","MART 24","SUNRISE","GAMES"][style];
    const x=round((w-name.length*18)/2), ink=night?lamp:trim;
    label(c,name,x,12,3,ink);
    for(let k=0;k<3;k++){
      rect(9,14+k*7,x-20,3,ink);rect(w-x+10,14+k*7,x-20,3,ink);
    }
    for(let i=0;i<w;i+=14){
      const tone=i%28?cream:trim;
      rect(i,45,14,17,tone);rect(i,46,1,16,"#ecdebb");
      rect(i,62,14,6,tone);rect(i+2,68,10,2,tone);
      rect(i,61,14,2,"#39253a68");rect(i,66,14,2,"#4020374c");
    }
    rect(0,h-12,w,12,steel);rect(0,h-12,w,2,lip);
    for(let x=0;x<w;x+=32)rect(x,h-11,1,11,shadow);
    if(side){
      pipe(w-14,43,h-43);condenser(w-75,h-49);
      bevel(18,h-58,45,52,trim);
      poster(26,h-53,style);
    }
  }
  function build(side){
    const image=document.createElement("canvas");
    // Preserve the lot's proportions, including the gable on the end wall.
    const w=image.width=tower?(side?320:312):shop?(side?300:480):(side?294:400);
    const h=tower?720:shop?200:200;
    const gable=side&&!tower&&!shop?62:0;
    image.height=h+gable;
    c=image.getContext("2d");
    if(gable){
      for(let y=0;y<gable;y++){
        const x=round((1-y/gable)*w/2);
        rect(x,y,w-2*x,1,y%7?wall:shadow);
        for(const u of [x,w-x])rect(u-4,y,9,3,edge);
      }
      for(let j=0;j<6;j++)bevel(w/2-19,28+j*4,38,4,steel);
      c.translate(0,gable);
    }
    if(shop)store(w,h,side);
    else apartments(w,h,side);
    return image;
  }
  return {face:build(false),end:build(true)};
}
