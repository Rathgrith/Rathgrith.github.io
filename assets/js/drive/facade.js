// Close-range architectural textures. Both faces are painted at ~50 texels
// per metre. Dimensions in this file refer to texels, not screen pixels.
import {box,line} from "./sky.js";
import {hash} from "./road.js";
import {paintStore,label} from "./retail.js";

const {floor,round,min}=Math;
const trims=["#af4143","#366988","#317970","#975165","#376a89","#35736f"];

export function streetWalls(key,style,night){
  const tower=key==="tower",shop=key==="shop";
  const trim=trims[style],coast=style>=4&&!tower&&!shop;
  const inn=tower?style>=4:!shop&&(style===2||style===3);
  const edge=night?"#141526":"#312c43",shadow=night?"#242340":"#53445b";
  const steel=night?"#595875":"#9a909a",lip=night?"#9086a0":"#eee0c6";
  const wall=night?["#61404f","#444567","#3d4a5a","#57405b","#525375","#3b5068"][style]:
    ["#c99578","#9694a8","#a8a390","#b68787","#f1d8b8","#bed1cd"][style];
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
    const floors=tower?(style===2?6:8):2, pitch=h/floors;
    for(let level=0;level<floors;level++){
      const y=round(level*pitch);
      const height=round(pitch);
      rect(0,y,w,12,"#25172875");bevel(0,y,w,7,shadow,steel);
      const columns=tower?(style===2?3:4):side?2:3, step=floor((w-43)/columns);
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
      if(!occupied&&(!side||level%3===0)){
        balcony(15,y+height-32,w-32);
        if(tower&&style===2){
          rect(16,y+height-26,w-34,12,wall);
          rect(16,y+height-26,w-34,3,steel);
        }
      }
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
  // Timber inns and cottages have a dark central entrance, broad plaster
  // panels and low screens. On taller inns the upper storey has shutters.
  function timberHouse(w,h,side){
    const levels=tower?(style===4?3:4):2;
    const timber=night?"#422236":"#743e3b",grain=night?"#966054":"#b27050";
    const plaster=night?(style%2?"#624551":"#535068"):(style%2?"#dcaf84":"#dfcdb2");
    const posts=side?3:4,span=floor((w-14)/posts);
    rect(0,0,w,h,plaster);
    for(let j=0;j<levels;j++){
      const y=round(j*h/levels),pitch=round(h/levels),base=y+pitch-9;
      const low=j===levels-1;
      for(let i=0;i<posts;i++){
        const x=7+i*span,width=span-7;
        const door=low&&!side&&i===(style%2?2:1);
        const lit=door||rand(7)<(night?low?6:3:2);
        const top=y+(low?19:24),th=door?base:base-12;
        rect(x,y,span,10,"#25172947");
        rect(x+3,top-2,width+2,th-top+4,edge);
        rect(x+5,top,width-2,th-top,lit?(night?"#ffefac":cream):night?"#373e62":"#80919a");
        rect(x+5,top+10,width-2,th-top-10,lit?(night?low?"#ff952d":"#ffa951":"#ffb45d"):"#39233869");
        if(lit){
          rect(x+4,top+12,width-2,low?21:12,night?"#ffef9fe3":"#ffefbf91");
          if(low&&night){
            rect(x+6,top+29,width-5,12,"#ffda61b0");
            rect(x+8,top+39,width-9,8,"#ffb7428a");
          }
          rect(x+5,th-13,width-2,13,"#64243750");
        }
        // Shoji paper panels and narrow wooden lattice on the ground floor.
        const step=low&&!door&&i%2===0?6:12;
        for(let a=6;a<width;a+=step)rect(x+a,top,2,th-top,timber);
        for(let a=top+9;a<th;a+=13)rect(x+4,a,width-1,2,timber);
        rect(x+3,top+8,width,4,edge);
        rect(x+round(span/2),top,4,th-top,edge);
        if(door){
          const cloth=style%2?"#294660":"#952f37";
          for(let a=0;a<3;a++){
            const sx=x+4+round(width*a/3);
            rect(sx,top+11,floor(width/3)-1,22,cloth);
            rect(sx,top+30,floor(width/3)-1,1,cream);
          }
          const mid=x+round(span/2);
          rect(mid-5,top+18,10,8,cream);
          rect(mid-2,top+16,4,12,cream);
          rect(mid-2,top+20,4,4,cloth);
          bevel(x-1,base-3,width+9,9,steel);
        }else if(!low&&i%2===(style%2)){
          rect(x+3,top-1,width,22,"#704234b0");
          for(let j=0;j<21;j+=4)rect(x+4,top+j,width-1,2,grain);
        }
        rect(x,y,6,pitch,timber);rect(x+1,y,1,pitch,grain);
        rect(x+5,th,width-2,base-th,timber);
        if(!door)for(let a=5;a<width;a+=5)rect(x+a,th,1,base-th,grain);
      }
      for(const x of [0,w-9])bevel(x,y,9,pitch,timber,grain);
      rect(0,y,w,16,"#160e2d44");
      rect(0,y,w,7,edge);rect(0,y+6,w,2,grain);
      for(let x=3;x<w;x+=12)rect(x,y+5,6,5,timber);
      rect(0,base,w,9,edge);
      if(!low){
        for(let x=0;x<w;x+=9){
          rect(x,base+1,8,4,shadow);rect(x+1,base+1,6,1,steel);
        }
      }
    }
    pipe(w-12,0,h);
    if(!tower||style===4){
      // Paper lantern with dark ribs and brass caps.
      for(const x of side?[32]:[24,w-33]){
        const y=h-61;
        rect(x,y-19,2,14,edge);
        rect(x-7,y-8,15,34,edge);
        rect(x-10,y,21,18,"#c63424");rect(x-8,y-4,17,25,"#ff3825");
        rect(x-6,y-3,11,23,night?"#ffc340":"#ff7241");
        rect(x-4,y,4,16,"#ffd487");
        for(let j=0;j<6;j++)rect(x-9,y-2+j*4,19,1,"#85282f77");
      }
    }
  }

  function beachHouse(w,h,side){
    const board=night?"#5b5871":style===4?"#f7dec0":"#c1d3cf";
    const paint=night?"#35476a":style===4?"#357d98":"#317477";
    const white=night?"#b0a0a4":"#fff3d4";
    rect(0,0,w,h,board);
    for(let y=1;y<h;y+=9){
      rect(0,y,w,1,"#2f325d54");rect(0,y+1,w,1,"#ffefd648");
    }
    for(const x of [0,w-9])bevel(x,0,9,h,white);
    for(let j=0;j<2;j++){
      const y=j*h/2,pitch=h/2;
      const cols=side?2:3,span=floor((w-20)/cols);
      for(let i=0;i<cols;i++){
        const mid=10+round((i+.5)*span),door=j&&!side&&i===(style===4?0:1);
        if(door){
          bevel(mid-26,y+12,52,pitch-15,paint,white);
          windowPane(mid-18,y+18,36,30,true);
          for(let i=0;i<2;i++)bevel(mid-18+19*i,y+57,17,26,paint,steel);
          rect(mid+15,y+49,7,5,"#e7b358");
        }else{
          windowPane(mid-31,y+16,62,53,rand(9)<(night?5:2));
          for(const x of [mid-51,mid+34]){
            bevel(x,y+15,17,54,paint,steel);
            for(let k=0;k<8;k++)rect(x+1,y+17+6*k,14,2,"#1a3b6173");
          }
          if(j){
            bevel(mid-32,y+68,65,9,paint);
            for(let k=0;k<11;k++){
              const u=mid-28+rand(52);
              rect(u,y+62+rand(5),7,5,night?"#374756":"#59784f");
              rect(u+2,y+62+rand(3),3,3,k%2?"#ff8769":"#ffcf79");
            }
          }
        }
      }
      rect(0,y,w,12,"#28305a4c");rect(0,y,w,4,white);
      if(!j&&(!side||style===5)){
        for(let x=9;x<w;x+=9){
          rect(x,y+69,4,27,paint);rect(x,y+69,2,27,white);
        }
        bevel(0,y+67,w,5,paint,white);
      }
      bevel(0,y+pitch-9,w,9,paint,white);
    }
    pipe(w-12,0,h);
  }

  // Curtain-wall towers read as large shapes at a distance. The reflection
  // crosses adjacent panes and carries a second skyline of shaded buildings.
  function offices(w,h,side){
    const ribbed=style===3;
    const floors=ribbed?8:7,cols=ribbed?5:7;
    const width=w-45,step=width/cols;
    const sky=night?["#383764","#2b3458","#252d50"]:["#88bfd1","#668ca7","#506881"];
    const steel=night?"#474567":ribbed?"#bfa694":"#7d8aa2";
    const beam=night?"#25243d":ribbed?"#7e6670":"#43556d";
    rect(0,0,w,h,beam);
    for(let j=0;j<floors;j++){
      const y=round(h*j/floors),pitch=round(h/floors),lobby=j===floors-1;
      const wh=pitch-(lobby?9:ribbed?26:14);
      rect(0,y,width,wh,sky[j<2?0:j<4?1:2]);
      const lit=rand(7)<(night?2:1);
      for(let i=0;i<cols;i++){
        const x=round(i*step),ww=round(step);
        const inside=lobby||lit||rand(7)<(night?2:0);
        if(inside){
          rect(x,y,ww,wh,night?i%2?"#d89368":"#ffbe71":"#b2c8ca");
          rect(x,y,ww,round(wh*.32),night?"#ffce89":"#dbe3da");
          rect(x+5,y+9,ww-10,4,night?"#fff9b6":"#faf4d2");
          const blinds=rand(3)?rand(5)+2:0;
          for(let a=0;a<blinds;a++)rect(x+1,y+4+a*5,ww-2,2,"#57385475");
          rect(x+3,y+wh-19,ww-11,19,"#42284765");
          rect(x+9,y+wh-28,12,9,"#30253c62");
          if(lobby&&i%3===0){
            const base=y+wh-6,mid=x+round(ww*.5);
            rect(mid-7,base-13,15,13,beam);rect(mid-8,base-14,17,3,steel);
            rect(mid-1,base-37,3,24,edge);
            for(let k=0;k<8;k++)rect(mid-10+rand(14),base-42+rand(18),8,7,k%2?"#4e6664":"#607950");
          }
        }else{
          const level=13+rand(22);
          rect(x,y+wh-level,ww,level,"#35284155");
          rect(x+6,y+wh-level-7,12,7,"#35284155");
          if(night)for(let k=0;k<3;k++)rect(x+6+rand(ww-14),y+wh-rand(level),4,3,"#e6b48e77");
        }
        rect(x,y,4,wh,edge);rect(x,y,1,wh,steel);
      }
      rect(0,y,width,5,edge);
      rect(0,y+wh-4,width,4,edge);
      rect(0,y+wh,width,ribbed?19:6,steel);
      rect(0,y+wh,width,2,lip);
    }
    for(const d of [0,67]){
      for(let y=0;y<h;y++){
        const x=round(w*.94-y*.56)-d;
        if(x<width&&x>0)rect(x,y,min(width-x,d?6:34),1,"#cff2ff21");
      }
    }
    for(const x of [0,width,w-7])bevel(x,0,8,h,steel);
    for(let y=4;y<h;y+=16)rect(width+8,y,29,2,edge);
    if(!side){
      const mid=round(width/2);
      bevel(mid-44,h-81,88,80,edge);
      for(let i=0;i<2;i++){
        rect(mid-39+41*i,h-75,37,66,night?"#e79c76":"#436080");
        rect(mid-39+41*i,h-43,37,4,lip);
      }
      bevel(mid-61,h-93,122,15,beam,steel);
      for(const x of [mid-47,mid+24])rect(x,h-80,24,4,cream);
      bevel(mid+53,h-73,33,47,edge,steel);
      rect(mid+56,h-70,27,7,night?"#79aff2":"#6e94b0");
      for(let k=0;k<6;k++)rect(mid+56,h-59+5*k,15+rand(10),2,lip);
    }
    rect(0,0,w,12,beam);rect(0,0,w,3,lip);
  }
  function build(side){
    const image=document.createElement("canvas");
    // Preserve the lot's proportions, including the gable on the end wall.
    const w=image.width=tower?(side?320:312):shop?(side?300:480):(side?294:400);
    const h=tower?(inn?style===4?300:400:720):200;
    const gable=side&&!tower&&!shop?62:0;
    image.height=h+gable;
    c=image.getContext("2d");
    if(gable){
      for(let y=0;y<gable;y++){
        const x=round((1-y/gable)*w/2);
        rect(x,y,w-2*x,1,y%7?wall:shadow);
        for(const u of [x,w-x])rect(u-4,y,9,3,edge);
      }
      if(coast){
        bevel(w/2-24,18,48,40,trim);
        for(let j=0;j<2;j++)rect(w/2-19+20*j,23,18,30,night?"#ffcc76":"#557998");
        rect(w/2-19,37,38,3,trim);
      }else for(let j=0;j<6;j++)bevel(w/2-19,28+j*4,38,4,steel);
      c.translate(0,gable);
    }
    if(shop)paintStore(c,style,night,w,h,side,rand,bevel,poster);
    else if(inn)timberHouse(w,h,side);
    else if(coast)beachHouse(w,h,side);
    else if(tower&&(style===1||style===3))offices(w,h,side);
    else apartments(w,h,side);
    // The long wall is recessed under the eave and around the corner.
    if(!side)rect(0,0,w,h,night?(inn||shop?"#17113009":"#17113021"):"#201f403b");
    return image;
  }
  return {face:build(false),end:build(true)};
}
