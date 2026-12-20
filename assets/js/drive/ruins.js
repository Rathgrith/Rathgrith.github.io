// Roadside reliefs for the abandoned district. One texel is two centimetres.
// The seeded pattern stays attached to each building when the light changes.
import { hash } from "./road.js";
import { box, line } from "./sky.js";

const ink="#201e38", shade="#39334b", slate="#64627a", ochre="#be926c";
const rust="#794353", deep="#16172a", stone="#938479", light="#d3af8d";
const { floor, round, abs, min, max }=Math;

function wall(key,style,night,front) {
  const ruin=key==="ruin";
  const w=ruin?(front?385:290):(front?390:250), h=ruin?510:200;
  const canvas=document.createElement("canvas");
  canvas.width=w;canvas.height=h;
  const c=canvas.getContext("2d");
  const r=(x,y,width,height,color)=>box(c,x,y,width,height,color);
  const l=(x,y,u,v,color,size)=>line(c,x,y,u,v,color,size);
  let seed=style*4973+(front?172:2935);
  const rand=n=>floor(hash(++seed)*n);
  const pick=colors=>colors[rand(colors.length)];
  const bolt=(x,y)=>{
    r(x,y,4,4,ink);r(x+1,y,3,3,slate);r(x+1,y,2,1,light);
  };
  function crack(x,y,n) {
    const bias=rand(2)?1:-1;
    for(let i=0;i<n;i++){
      const u=x+(rand(13)-5)*bias,v=y+rand(7)+3;
      l(x+2,y,u+2,v,"#eac09a68");
      l(x,y,u,v,shade,i<4?2:1);
      if(i===3||i===7)l(u,v,u-10*bias,v+7,shade,1);
      x=u;y=v;
    }
  }
  function beam(x,y,u,v,size=7){
    l(x,y,u,v,ink,size);
    l(x+1,y+1,u+1,v+1,"#6d4651",size-3);
    l(x+1,y,u+1,v,"#b67b63",1);
    bolt(x+1,y+1);bolt(u+1,v+1);
  }
  function conduit(x,y,bottom) {
    r(x+4,y,10,bottom-y,"#1c163867");
    r(x,y,9,bottom-y,ink);r(x+1,y,6,bottom-y,"#704d58");
    r(x+2,y,2,bottom-y,"#c3886b");
    for(let j=y+12;j<bottom-10;j+=43){
      r(x-3,j,15,6,shade);r(x-3,j,12,2,"#ac8976");bolt(x+7,j+1);
    }
  }
  function sacks(x,y,count,rows){
    for(let j=rows-1;j>=0;j--)for(let i=0;i<count-j;i++){
      const u=x+j*18+i*36+rand(4),v=y-j*15-rand(3);
      r(u,v+3,37,12,ink);r(u+3,v,32,18,"#6f5352");
      r(u+1,v+3,34,9,"#a38265");r(u+4,v+1,29,10,"#b59c71");
      r(u+6,v+1,20,2,"#e3bd83");r(u+4,v+11,24,2,"#90705c");
      l(u+4,v+3,u+9,v+7,"#8e6d57");l(u+29,v+8,u+34,v+4,"#785759");
      for(let k=0;k<7;k++)r(u+5+rand(22),v+rand(9)+3,2,1,"#856b5c");
    }
  }
  function bunker() {
    // Cast panels, seams, drain streaks and exposed aggregate.
    r(0,0,w,h,stone);
    for(let y=0;y<h;y+=42)for(let x=0;x<w;x+=78){
      r(x,y,77,40,pick(["#9d8877","#938479","#a28c7c","#958177"]));
      r(x,y+1,77,2,"#c3a388");r(x+76,y,2,42,"#6b5d65");
      for(let j=0;j<2;j++){
        const u=x+6+j*56;
        r(u,y+9,4,5,shade);r(u+1,y+12,3,1,light);
        r(u+1,y+14,2,4+rand(19),"#7548546b");
      }
    }
    r(0,0,w,49,"#5d5460");r(0,1,w,34,"#b19981");r(0,0,w,6,light);
    r(0,34,w,3,"#6c5858");r(0,48,w,9,"#42344459");
    for(let i=0;i<55;i++){
      const x=rand(w),y=rand(3)?36:4;
      r(x,y,2+rand(10),rand(17)+3,"#52415047");r(x,y,2,rand(43),"#5f4b574d");
    }
    for(let i=0;i<w*2;i++)r(rand(w),rand(h),1+rand(6),1+rand(4),
      pick(["#5f516153","#ecd6b675","#4d435734","#b1846c91"]));
    r(0,176,w,24,"#635762");r(0,176,w,3,"#ad8b72");
    const slit=front?218:154;
    r(20,57,slit,48,shade);r(24,64,slit-8,36,deep);
    r(20,104,slit,7,"#684954");r(17,101,slit+6,5,ochre);r(17,101,slit+6,2,light);
    for(let i=0;i<slit-28;i+=20)r(31+i,84+rand(7),11,7,"#29273b");
    for(let x=56+style*5;x<slit+6;x+=58){
      r(x,57,9,44,slate);r(x,57,3,44,stone);r(x+7,60,3,41,ink);bolt(x+1,63);
    }
    conduit(w-18,37,193);
    if(front){
      // Recessed entrance. Hinges and an inset louvre catch the sky.
      r(278,56,85,144,"#6c5a61");r(283,62,76,138,ink);
      r(291,66,60,127,"#424756");r(293,67,55,3,"#848189");
      for(const y of [75,113,154]) {
        r(296,y,50,31,"#777078");r(297,y,49,29,"#303044");
        r(298,y+2,46,25,"#515464");r(291,y-2,12,6,shade);bolt(295,y-2);
      }
      for(let y=80;y<101;y+=5){r(303,y,36,4,ink);r(303,y,36,1,"#87838a");}
      r(330,119,6,21,ink);r(320,124,15,4,light);r(320,127,14,2,shade);
      r(309,45,24,10,ink);r(312,47,18,5,"#df9662");
      for(let x=314;x<330;x+=5)r(x,46,2,8,trimColor);
      crack(258,38,13);crack(83,108,7);
      sacks(0,183,5,4);sacks(w-107,184,3,2);
      r(182,150,9,50,rust);r(144,135,92,37,ink);r(147,138,86,31,"#d0a95e");
      for(let i=0;i<4;i++)l(150+i*19,161,163+i*19,139,ink,6);
      bolt(148,139);bolt(227,161);
    } else {
      for(let i=0;i<3;i++){
        const x=24+i*49;
        r(x,118,42,33,shade);r(x+2,120,37,28,ink);
        for(let j=0;j<4;j++)r(x+3,120+6*j,36,2,"#87726d");
      }
      crack(192,29,15);crack(64,0,5);
      sacks(144,183,3,3);sacks(1,184,3,2);
    }
  }

  function brokenWindow(x,y,wide,tall){
    r(x-4,y-8,wide+10,tall+13,"#643c48");
    r(x-6,y-10,wide+13,8,"#bc8062");r(x-6,y-10,wide+13,2,light);
    r(x,y,wide,tall,deep);r(x+3,y+6,wide-5,tall-8,"#26253d");
    const mid=floor(wide/2);
    for(let k=0;k<2;k++){
      const u=x+3+k*mid,v=y+3;
      const depth=rand(19)+6;
      for(let i=0;i<mid-5;i++){
        const n=max(1,depth-floor(i*.57)+rand(5));
        r(u+i,v,1,n,"#536078");r(u+i,v,1,min(4,n),"#8793a2");
      }
    }
    r(x+mid-2,y,4,tall-rand(39),rust);
    r(x+mid-2,y,1,tall*.58,ochre);
    r(x,y+26,wide-3,4,shade);r(x,y+26,wide-3,1,stone);
    if(rand(3)===0)beam(x-2,y+tall-18,x+wide-4,y+36,6);
    else l(x+3,y+32,x+mid+6,y+51,slate,2);
    r(x-5,y+tall,wide+11,9,shade);r(x-5,y+tall,wide+11,3,ochre);
    r(x-6,y+tall+9,wide+13,7,"#36223a62");
  }

  function ruinWall() {
    const mirrored=(style%2===1)!==front;
    const columns=front?4:3;
    const width=round(w/columns);
    const hole=front?180+rand(42):117+rand(32);
    const tops=[];
    for(let x=0;x<w;x+=10) {
      const u=mirrored?w-x:x;
      const breach=max(0,1-abs(u-hole)/104);
      const top=(u<hole?30:114)+breach*247+(x%50===0?17:0)+rand(25);
      tops.push(10*floor(top/10));
    }
    const roof=x=>tops[floor(max(0,min(w-1,x))/10)];
    // Broken uprights and concrete decks are visible through the lost bays.
    for(let x=12;x<w;x+=31){
      const y=roof(x), tip=max(5,y-21-rand(48));
      l(x,y+17,x,tip,ink,3);l(x,tip,x+rand(29)-14,tip+rand(18),rust,2);
      if(rand(3)===1)l(x-5,tip+13,x+6,tip+13,shade,2);
    }
    for(let x=0;x<w;x+=10){
      const y=max(101,roof(x)-67-rand(23));
      r(x,y,10,h-y,pick(["#353349","#302e46","#2c2b41"]));
    }
    for(const y of [173,333]){
      r(0,y,w,21,ink);r(0,y,w,9,slate);r(0,y,w,2,"#a38e83");
      for(let x=12;x<w;x+=34)r(x,y+11,9,7,"#513d51");
    }
    const centre=mirrored?w-hole:hole;
    beam(centre-78,243,centre+63,304,10);
    beam(centre+42,162,centre-14,290,9);
    for(let i=0;i<12;i++)r(centre-26+i*5,230+i*7,22,5,"#766678");
    // Individual brick faces, dark mortar courses and chipped edges.
    const brick=["#9c6054","#ae705c","#925852","#a66a60","#bb7860"];
    for(let x=0;x<w;x+=10){
      const y=roof(x);
      r(x,y,10,h-y,"#683f49");r(x,y,10,2,"#d39b72");
    }
    for(let y=0;y<h;y+=10)for(let x=y%20?-10:0;x<w;x+=20){
      if(y<max(roof(x),roof(x+19)))continue;
      const chipped=rand(7)===0;
      r(x,y+1,19,8,pick(brick));r(x+1,y+1,15+rand(4),1,"#d18c6d");
      r(x+1+rand(12),y+3+rand(4),2+rand(4),1,"#864c4e");
      if(chipped)r(x+15,y+1,4,rand(4)+2,"#754653");
    }
    for(let x=0;x<w;x+=10) {
      const y=roof(x);
      r(x,y,10,2,"#d99a70");
      r(x,y+3,3+rand(7),8+rand(46),"#35253955");
      if(rand(7)===1)crack(x,y,5+rand(6));
    }
    for(let j=0;j<columns;j++){
      const x=round(j*width+width*.22);
      for(let level=0;level<3;level++){
        const y=84+level*149;
        if(y<max(roof(x-3),roof(x+57),roof(x+25))+13)continue;
        if(level===2 && j===(mirrored?columns-2:1)){
          r(x-6,y-7,67,136,shade);r(x,y,57,130,deep);
          r(x-11,y-11,76,8,stone);r(x-11,y-11,76,2,light);
          for(let k=0;k<5;k++)r(x+6+k*9,y+4,7,18+rand(61),"#453547");
          beam(x-4,y+94,x+53,y+57);
        }else brokenWindow(x,y,53,85);
      }
    }
    for(const y of [178,328])for(let x=0;x<w;x+=10)if(roof(x)<y-8){
      r(x,y,10,13,shade);r(x,y,10,4,"#9c796e");r(x,y,10,1,light);
    }
    const drain=mirrored?w-15:7;
    conduit(drain,roof(drain)+6,475);
    crack(mirrored?24:w-28,212,12);
    beam(centre-55,331,centre+34,391,11);
    // Rubble fills the space below the collapsed slab, with a few
    // reinforcing bars still projecting out of the pile.
    r(0,489,w,21,"#493747");
    beam(centre+8,457,centre+61,436,7);
    for(let i=0;i<235;i++){
      const x=rand(w), mound=max(0,65-abs(x-centre)*.52);
      const y=483+rand(25)-rand(1+floor(mound));
      const sw=6+rand(21), sh=4+rand(10);
      r(x,y+3,sw,sh,ink);r(x+1,y,sw-3,sh,pick([shade,stone,"#88544e","#73505a"]));
      r(x+2,y,sw-6,2,pick([slate,ochre,"#bd7662"]));
    }
  }

  const trimColor="#534552";
  if(ruin)ruinWall();else bunker();
  if(!front||night){
    c.globalCompositeOperation="source-atop";
    if(!front)r(0,0,w,h,"#1a1b4038");
    if(night)r(0,0,w,h,"#10153894");
    c.globalCompositeOperation="source-over";
  }
  if(night && front && !ruin){
    for(let i=3;i>0;i--)r(308-i*6,44-i*4,26+i*12,12+i*8,"#ff974812");
    r(312,47,18,5,"#ffb563");r(314,48,14,2,"#ffedab");
    for(let x=314;x<330;x+=5)r(x,46,2,8,trimColor);
  }
  return canvas;
}

export function warWalls(key,style,night) {
  return { face:wall(key,style,night,true), end:wall(key,style,night,false) };
}
