import {depthPainter} from "./relief.js";
import {area, branchAt, ease, hash, sectorAt, tunnel, warAt, wrap} from "./road.js";

// Every pose is a small, immutable cutout. The route supplies the actual
// height in metres so that companions and younger animals can share poses.
const clips = [
  "Walk","Hike","Parasol","Rain","Wait","Shelter","Cycle","Ride","Angler",
  "Doe","DoeRight","Fox","FoxRight","Cat","CatRight"
];
const frameKey = (name, i) => "life"+name+i;
export const lifeHeights = {};
for (const name of clips) {
  for (let i=0;i<4;i++) lifeHeights[frameKey(name,i)]=1;
}

export function createStreetLife() {
  const sprites={};
  const ink="#211e35", navy="#34324e", blue="#535881", grey="#878aad";
  const red="#dc4249", scarlet="#ff7257", wine="#85344d", pink="#ffaaa0";
  const lemon="#ffce59", cream="#ffebb3", white="#fff9dd", ice="#c7ebed";
  const teal="#267488", mint="#64cbb7", pine="#1c495c", sage="#77a583";
  const skin="#ffbd82", tan="#cc7957", hair="#573241", chestnut="#97534a";
  const reflectionBlue="#5d98b8";
  let c;
  const painter=depthPainter();
  function layer(d){c=painter.layer(d);}
  function frame(name,i,w,h,flip=false) {
    const image=document.createElement("canvas");
    // Keep the original stride and anchor coordinates. Half-unit seams,
    // stray hairs and other small details are now single physical pixels.
    image.width=w*2;
    image.height=h*2;
    sprites[frameKey(name,i)]=image;
    c=painter.start(image);
    c.scale(2,2);
    c.translate(w/2,0);
    if(flip)c.scale(-1,1);
  }
  function rect(x,y,w,h,color) {
    c.fillStyle=color;
    c.fillRect(x,y,w,h);
  }
  function line(x,y,u,v,color,size=1) {
    const count=Math.max(1,Math.abs(u-x)*2,Math.abs(v-y)*2);
    for(let i=0;i<=count;i++) {
      rect(Math.round(2*(x+(u-x)*i/count))/2,Math.round(2*(y+(v-y)*i/count))/2,size,size,color);
    }
  }
  function oval(x,y,w,h,color) {
    for(let i=-h;i<=h;i+=.5) {
      const r=Math.round(2*w*Math.sqrt(1-i*i/(h*h)))/2;
      rect(x-r,y+i,r*2+1,.5,color);
    }
  }
  function lamp(x,y,color) {
    oval(x,y,5,4,color+"2a");
    oval(x,y,3,2,color+"47");
    rect(x-1,y-1,3,2,color);
    rect(x,y-1,1,1,white);
  }

  // The same basic figure carries a rucksack, a folding umbrella or a
  // travel case. At native size the contrasting scarf reads at a distance.
  function head(y,back,cap) {
    oval(0,y,5,6,ink);
    oval(-1,y-1,4,5,hair);
    oval(-1.5,y-4,2.5,1.5,chestnut);
    line(-4,y-3,-2.5,y-4.5,tan,.5);
    for(let x=-2;x<4;x+=1.5)line(x,y-5,x-1,y-2,hair,.5);
    if(!back) {
      oval(0,y+1,3.5,3.5,tan);
      oval(-.5,y+1,3,3,skin);
      rect(-3,y+.5,1,2,cream);
      for(const x of [-2,1]) {
        rect(x-.5,y,2,.5,hair);
        rect(x,y,1,2,ink);
        rect(x,y+.5,.5,.5,white);
        rect(x-.5,y+2,1.5,.5,pink);
      }
      rect(-.5,y+3,1.5,.5,chestnut);
      line(-4,y+1,-1,y-3,hair,1.5);
      line(-.5,y-3,3.5,y-1,ink,1.5);
      line(2,y-1,4,y+3,hair);
      line(-3.5,y+1,-4,y+4,chestnut,.5);
      rect(4,y+1,1,2,tan);
    } else {
      rect(-4,y-1,1,4,chestnut);
      rect(2,y+1,1,3,navy);
      for(let x=-3;x<=3;x+=2)line(x,y+1,x+.5,y+4,ink,.5);
    }
    if(cap) {
      oval(0,y-3,5,3,ink);
      oval(0,y-3,4,2,red);
      rect(-3,y-5,4,2,scarlet);
      rect(-5,y-3,10,2,red);
      rect(-5,y-3,5,1,pink);
      line(1,y-5.5,2,y-2.5,wine,.5);
      rect(-1,y-6,2,.5,wine);
      if(!back) {
        rect(-6,y-2,10,1,cream);
        rect(-5,y-2,8,.5,white);
        rect(-1,y-5,1.5,1.5,white);
      } else {
        rect(-2,y-2,5,1.5,wine);
        rect(-1.5,y-1.5,3,.5,lemon);
      }
    }
  }

  function umbrella(back) {
    const top=back?teal:red, shade=back?pine:wine,rim=back?mint:scarlet;
    rect(0,0,2,3,ink);
    for(let x=-16;x<=16;x+=.5) {
      const y=12-Math.round(20*Math.sqrt(1-x*x/275))/2;
      const bottom=12-.5*Math.round(2*Math.abs(Math.sin(x*Math.PI/8)));
      rect(x,y,.5,bottom-y+1.5,ink);
      if(y<bottom)rect(x,y+.5,.5,bottom-y+.5,x>6?shade:top);
      rect(x,bottom,.5,.5,back?ice:pink);
    }
    for(const dx of [-9,8]) {
      line(0,3,dx,11,shade);
      line(-1,3,dx-1,10,rim);
    }
    line(-13,8,-5,4,rim,2);
    line(-10,6,-4,4,white);
    for(const x of [-14,-6,2,10])rect(x,10,4,1,back?ice:pink);
    for(const x of [-12,-4,4,12])rect(x,8,1,1,cream);
    for(const x of [-14,-7,2,6,12])line(x,7,x-.5,8,white,.5);
    for(let x=-16;x<=16;x+=8)rect(x,12.5,1,1,grey);
  }

  function walker(name,i,back=false,rain=false,waiting=false) {
    const bob=waiting?Number(i===2):i%2;
    frame(name,i,rain?36:24,rain?50:44);
    if(rain)c.translate(0,6);
    const coat=waiting?teal:back?lemon:red;
    const shadow=waiting?pine:back?tan:wine;
    const lit=waiting?mint:back?cream:scarlet;
    for(const side of [-1,1]) {
      const step=waiting?0:side*[1,0,-1,0][i];
      const x=side===1?1:-4;
      if(side===1)layer(-step*.042);
      const lift=step<0?4:0;
      const dx=side*(step>0?1:0);
      rect(x-1,24,5,8,ink);
      line(x-1,29,x+dx-1,38-lift,ink,4);
      line(x,28,x+dx,39-lift,step>0?blue:navy,2);
      if(!back)rect(x+dx,35-lift,2,4,ice);
      // The sole of the planted foot touches the very last sprite row.
      rect(x+dx-1,40-lift,5,4,ink);
      rect(x+dx-1,42-lift,5,1,back?tan:blue);
      rect(x+dx-1,40-lift,3,1,grey);
      rect(x+dx,40-lift,1.5,.5,white);
      rect(x+dx-1,42-lift,4,.5,back?cream:grey);
      rect(x+dx,35-lift,2,.5,back?blue:grey);
    }
    layer(-.012);
    c.translate(0,bob);
    rect(-6,13,13,14,ink);
    rect(-5,13,11,13,shadow);
    rect(-5,14,8,11,coat);
    rect(-4,14,2,10,lit);
    rect(-5,25,9,1,lit);
    if(!back) {
      rect(-6,25,12,4,navy);
      for(let x=-5;x<6;x+=3)rect(x,26,1,3,blue);
      rect(-6,29,13,1,ink);
      rect(0,15,1,9,shadow);
      for(let y=17;y<25;y+=3)rect(0,y,1,1,cream);
    }
    for(const side of [-1,1]) {
      const dy=waiting?0:side*[2,0,-2,0][i];
      const x=side<0?-8:5;
      line(x,14,x+side,22+dy,ink,4);
      line(x+1,15,x+1+side,22+dy,side<0?coat:shadow,3);
      if(side<0)line(x+1,15,x,21+dy,lit);
      rect(x+1+side,25+dy,2,2,skin);
      rect(x+side,23.5+dy,4,.5,ink);
      rect(x+side+.5,24+dy,3,.5,lit);
      line(x+1,16,x+side+1,20+dy,lit,.5);
      rect(x+1+side,25+dy,.5,1.5,cream);
    }
    layer(-.064);
    if(back) {
      rect(-5,14,10,11,pine);
      rect(-4,15,8,9,teal);
      rect(-4,15,7,3,mint);
      rect(-3,19,6,1,ink);
      rect(-3,21,5,2,pine);
      rect(1,21,1,2,cream);
      rect(-4,17,2,1,white);
      for(const x of [-3,1.5]) {
        rect(x,15,1,5,navy);
        rect(x,17.5,1,.5,lemon);
      }
      rect(-3,20,6,.5,mint);
      rect(-2.5,23,5,.5,reflectionBlue);
    } else if(waiting) {
      rect(-9,23,5,9,ink);
      rect(-8,26,3,5,skin);
      rect(-11,30,10,12,ink);
      rect(-10,31,8,9,tan);
      rect(-9,31,5,8,lemon);
      rect(-9,32,1,7,cream);
      rect(-10,34,8,1,chestnut);
      rect(-7,35,2,1,white);
      for(const x of [-10,-4]) {
        rect(x,31,1,9,chestnut);
        rect(x,35,1,1,cream);
        rect(x,41,1,1.5,ink);
      }
      rect(-8,37,2,1.5,teal);
      rect(-7,37,1,.5,white);
      if(i===1||i===2) {
        line(6,21,1,17,shadow,3);
        rect(0,17,4,4,skin);
        rect(0,15,3,4,navy);
        rect(0,15,2,3,ice);
      }
    } else {
      line(4,14,-5,24,ink,2);
      rect(-8,23,7,7,ink);
      rect(-7,24,5,5,chestnut);
      rect(-7,24,5,2,tan);
      rect(-5,26,1,1,cream);
      rect(-7,24,5,.5,skin);
      rect(-7,28,5,.5,hair);
    }
    layer(-.028);
    head(7,back,back&&!rain);
    rect(-5,12,10,3,back?red:cream);
    rect(-5,12,7,1,back?pink:white);
    rect(2,14,2,5,back?scarlet:cream);
    rect(-4,14.5,7,.5,back?wine:tan);
    for(const y of [15.5,17.5])rect(2,y,2,.5,back?red:tan);
    rect(2,19,.5,1,back?pink:white);
    rect(3,19,.5,.5,back?pink:white);
    if(rain) {
      line(5,5,5,23,ink);
      rect(4,20,3,3,skin);
      rect(5,23,3,1,tan);
      c.translate(0,-6);
      layer(-.079);
      umbrella(back);
    }
  }

  function cyclist(i,back) {
    frame(back?"Ride":"Cycle",i,28,46);
    oval(0,42,7,2,"#16142755");
    rect(-1,29,3,17,ink);
    rect(0,32,1,13,grey);
    for(const x of [-2.5,2.5]) {
      line(x,29,x*.6,39,navy,1);
      line(x,30,x*.6,38,ice,.5);
    }
    for(let y=35;y<44;y+=2)rect(0,y+i%2,1,.5,blue);
    // The projected bicycle frame replaces the narrow wheel in close views.
    layer(0);
    for(const side of [-1,1]) {
      const x=side===1?5:-8;
      const knee=24+side*[3,0,-3,0][i];
      line(side===1?2:-5,20,x+side,knee,navy,4);
      line(x+side,knee,x,7+knee,ink,4);
      line(x+side,knee,x+1,knee+6,blue,2);
      rect(x,knee+8,4,2,white);
      rect(x-1,knee+10,6,1,ink);
      rect(x,knee+9,4,.5,grey);
      rect(x,knee+8,2,.5,lemon);
      line(x+1,knee+10,0,34,grey);
    }
    const bob=i%2;
    c.translate(0,bob);
    layer(-.018);
    rect(-6,12,13,12,ink);
    rect(-5,13,10,10,back?teal:tan);
    rect(-5,14,8,7,back?mint:lemon);
    for(const side of [-1,1]) {
      line(4*side-2,12,side*10-2,20,ink,4);
      line(4*side-1,13,side*10-1,20,back?teal:lemon,2);
      line(4*side-1,13,side*10-1,20,back?mint:cream,.5);
      line(2*side,13,4*side,19,navy,.5);
    }
    head(7,back,true);
    c.translate(0,-bob);
    layer(-.095);
    if(back) {
      rect(-4,15+bob,9,9,pine);
      rect(-3,16+bob,6,7,navy);
      rect(-3,16+bob,6,3,blue);
      rect(-2,20+bob,4,1,lemon);
      rect(-11,21,23,2,ink);
      for(const x of [-10,8])rect(x,20,3,2,skin);
      rect(-6,25,13,7,ink);
      rect(-5,26,11,5,chestnut);
      rect(-5,26,10,2,skin);
      rect(-4,30,8,1,tan);
      rect(-4,26,9,.5,cream);
      for(const x of [-3,3])rect(x,26,1,5,hair);
      rect(-1,28.5,3,1,lemon);
      rect(-3,32,7,3,ink);
      lamp(0,33,red);
    } else {
      rect(-11,20,23,2,ink);
      rect(-10,20,21,1,grey);
      rect(-7,22,15,10,ink);
      rect(-6,23,13,8,tan);
      for(let x=-5;x<=5;x+=3)rect(x,23,1,8,cream);
      for(let y=24;y<31;y+=3)rect(-6,y,13,1,chestnut);
      rect(-6,22,13,2,lemon);
      rect(-6,22.5,13,.5,cream);
      for(let x=-5;x<=4;x+=2)line(x,24,x+1,30,hair,.5);
      for(let y=25.5;y<31;y+=2)rect(-6,y,13,.5,skin);
      rect(-3,30,7,5,navy);
      lamp(0,32,cream);
    }
  }


  function angler(i) {
    frame("Angler",i,50,55);
    const lift=[1,0,1,3][i];
    // The rod bends towards the water while the fisher winds in the line.
    line(-3,31,-15,9+lift,ink,2);
    line(-15,9+lift,-21,2+lift,ink);
    line(-20,2+lift,-24,43-lift,ice,.5);
    line(-15,9+lift,-21,2+lift,grey,.5);
    line(-14,10+lift,-4,30,grey,.5);
    rect(-25,42-lift,3,3,red);
    rect(-25,42-lift,3,1,white);
    line(-13,14+lift,-8,23,lemon);
    rect(-7,25,4,5,skin);
    layer(-.018);
    for(const x of [-4,2]) {
      rect(x,36,5,18,ink);
      rect(x+1,35,3,13,blue);
      rect(x-2,52,6,3,ink);
      rect(x,46,5,2,sage);
      rect(x+.5,40,.5,6,grey);
      rect(x+.5,46,3,.5,mint);
      rect(x+.5,48,1,4,pine);
      rect(x-1,52,2,.5,blue);
    }
    rect(-5,24,12,15,ink);
    rect(-4,25,10,13,sage);
    rect(-2,26,8,11,teal);
    rect(0,26,6,8,lemon);
    rect(2,29,3,4,tan);
    rect(-1,29,2,9,pine);
    rect(-6,36,14,4,pine);
    rect(-6,36,12,.5,mint);
    for(const x of [0,4]) {
      rect(x,29,1,5,chestnut);
      rect(x,31,1,1,cream);
      rect(x,37,2,2,sage);
    }
    rect(.5,27,4,.5,white);
    rect(1,33,3,.5,cream);
    line(0,26,-5,31,ink,4);
    line(0,26,-5,31,sage,3);
    line(-5,31,-9,26+lift,skin,3);
    rect(-8,28+lift,3,3,grey);
    oval(-7,29+lift,1.5,1.5,ink);
    oval(-7,29+lift,1,1,reflectionBlue);
    rect(-7,29+lift,1,1,ice);
    line(-5,31,0,26,mint,.5);
    layer(-.041);
    oval(1,19,5,6,ink);
    rect(-4,19,4,4,skin);
    rect(-5,20,2,2,cream);
    rect(-3,19,1,1,ink);
    oval(0,16,6,4,chestnut);
    oval(-1,16,5,3,lemon);
    rect(-5,16,11,2,hair);
    rect(-8,18,17,2,ink);
    rect(-8,17,15,2,cream);
    for(let x=-4;x<=4;x+=1.5)line(x,14,x-.5,16,tan,.5);
    rect(-5,14,7,.5,cream);
    rect(-8,17,12,.5,white);
    rect(-3,18.5,5,.5,tan);
    rect(-2,19.5,1,1,ink);
    rect(0,20,1,2,skin);
    rect(-4,22,2,.5,hair);
    rect(-2,24,5,1,scarlet);
    layer(-.129);
    rect(-16,47,9,8,navy);
    rect(-17,46,11,2,white);
    rect(-15,48,7,5,reflectionBlue);
    rect(-15,48,2,4,ice);
    rect(-15,49,7,.5,mint);
    rect(-11,48,1,5,teal);
    rect(-15,53,6,.5,ice);
    line(-16,46,-12,42,navy);
    line(-12,42,-8,46,navy);
  }

  function deer(i,right) {
    frame(right?"DoeRight":"Doe",i,44,38,right);
    const dip=[0,0,5,14][i];
    for(const x of [-7,-4,7,10]) {
      const dx=x===-7?-3:x===10?2:0;
      line(x,24,x+dx,35,hair,2);
      line(x,24,x+dx,33,tan);
      rect(x+dx-1,36,3,2,ink);
    }
    layer(-.059);
    line(11,20,15,15+i%2,hair,4);
    line(12,21,15,15+i%2,cream,2);
    oval(2,21,13,7,hair);
    oval(2,21,12,6,tan);
    oval(4,23,8,4,cream);
    oval(3,20,10,4,"#e58b4b");
    oval(-7,22,4,5,chestnut);
    for(let x=-4;x<10;x+=3)rect(x,17+(x%2?2:0),2,2,cream);
    layer(-.105);
    line(-10,17,-15,8+dip,hair,7);
    line(-10,17,-14,9+dip,tan,5);
    line(-9,16,-14,9+dip,"#e58b4b",3);
    c.translate(i===3?-1:0,dip);
    line(-14,7,-18,3,hair,3);
    line(-13,7,-7,i===1?5:1,hair,3);
    line(-11,6,-7,i===1?5:2,pink);
    oval(-13,9,5,5,hair);
    oval(-13,9,4,4,tan);
    rect(-16,8,3,2,ink);
    rect(-15,8,1,1,white);
    rect(-19,11,6,4,cream);
    rect(-20,11,3,2,ink);
  }

  function animal(i,right,cat) {
    frame((cat?"Cat":"Fox")+(right?"Right":""),i,42,24,right);
    const body=cat?navy:"#d85c37",light=cat?blue:"#ff9a43";
    const tail=cat?1:4, dy=[0,1,3,1][i];
    for(const x of [-9,-5,3,7]) {
      rect(x,16,3,8,ink);
      rect(x,18,2,3,body);
      rect(x-1,22,3,2,cat?cream:ink);
    }
    line(5,12,12,8+dy,ink,tail+2);
    line(12,8+dy,15,3+dy,ink,tail+2);
    line(6,13,13,9+dy,body,tail);
    line(13,9+dy,16,4+dy,cream,tail);
    layer(-.075);
    oval(0,15,10,5,ink);
    oval(0,14,9,4,body);
    oval(-2,12,7,2,light);
    oval(-8,16,3,4,cream);
    layer(-.135);
    c.translate(0,i===2?1:0);
    for(const x of [-16,-9]) {
      line(x,2,x+1,5,ink,4);
      line(x+1,4,x+2,6,pink,2);
    }
    oval(-11,10,7,5,ink);
    oval(-11,9,6,4,body);
    rect(-15,9,3,2,lemon);
    rect(-10,9,3,2,lemon);
    rect(-14,9,1,2,ink);
    rect(-9,9,1,2,ink);
    rect(-16,12,8,3,cream);
    rect(-14,11,3,2,hair);
  }
  for(let i=0;i<4;i++) {
    walker("Walk",i);
    walker("Hike",i,true);
    walker("Parasol",i,false,true);
    walker("Rain",i,true,true);
    walker("Wait",i,false,false,true);
    walker("Shelter",i,false,true,true);
    cyclist(i,false);
    cyclist(i,true);
    angler(i);
    for(const right of [false,true]) {
      deer(i,right);
      animal(i,right,false);
      animal(i,right,true);
    }
  }
  painter.finish();
  return sprites;
}


// Routes stay within a fixed 64 m block. A walker or rider changes direction
// at its ends, so no one teleports across the view or walks into a tunnel.
// Set aside one shop corner on just one side of a 216 m block. Anchor
// it to the road so looking back, parking or reversing never repopulates it.
export function cityCorner(i,side,season,frosty,add,coats) {
  const lot=Math.floor(i/3), block=Math.floor(lot/9), d=i*8;
  const corner=2+Math.floor(hash(779*block+5)*5);
  if(wrap(lot,9)===corner&&side===(hash(433*block+10)<.5?-1:1)){
    add("vending",d,5.28*side,.91);
    return;
  }
  const n=hash(lot*347+side*81);
  if(n<.1)add("post",d,5.12*side);
  else if(n<.28){
    if(!coats)add(frosty?"snowpine":season==="autumn"?"maple":season==="spring"?"sakura":"tree",d,6.4*side,.65);
    else {
      add("snowpine",d,6.4*side,.65,coats.winter);
      add("maple",d,6.4*side,.65,coats.autumn);
      add("sakura",d,6.4*side,.65,coats.spring);
      add("tree",d,6.4*side,.65,coats.summer);
    }
  }else if(n<.48){
    if(coats){
      add("hydrangea",d,5.5*side,1,coats.summer);
      add("grass",d,5.5*side,1,coats.spring+coats.autumn);
    }else if(!frosty)add(season==="summer"?"hydrangea":"grass",d,5.5*side);
  }
  // Leave some clear pavement for passers-by and shop entrances.
}

export function streetLife(s,add) {
  const near=s.distance+1.95, far=s.distance+232;
  const time=s.reducedMotion?0:s.time||0;
  const wet=ease((Math.max(s.rain,s.storm)-.04)/.22);
  function place(name,at,offset,height,hz,phase,weight=1) {
    if(!weight||at<near||at>far||tunnel(at))return;
    const alert=s.horn&&at-s.distance<44&&name.startsWith("Doe");
    const frame=alert?0:wrap(Math.floor(time*hz+phase),4);
    add(frameKey(name,frame),at,offset,height,weight*ease((at-near)/.8));
  }
  // Keep the same person and stride at both ends of a weather front.
  // Only their umbrella changes. Riders keep their speed and direction.
  function walker(name,at,offset,height,hz,phase,rainHeight){
    const covered=name==="Wait"?"Shelter":name==="Hike"?"Rain":"Parasol";
    place(name,at,offset,height,hz,phase,1-wet);
    place(covered,at,offset,rainHeight,hz,phase,wet);
  }

  // Match the actual 8 m grid of coastal bus signs, including reverse travel.
  for(let k=Math.ceil((near-48)/88);k<=(far+2-48)/88;k++) {
    const d=48+88*k;
    if(tunnel(d)||warAt(s,d)>.45)continue;
    const kind=area(s,sectorAt(d)).kind;
    if(kind!=="water"&&kind!=="tropical")continue;
    if(k!==0&&hash(k*101)>.52)continue;
    walker("Wait",d-1.6,-4.06,1.65,1.1,k,1.92);
  }

  for(let i=Math.floor(near/64);i<=Math.floor(far/64);i++) {
    const start=i*64, d=start+28;
    const kind=area(s,sectorAt(d)).kind;
    const coast=kind==="water"||kind==="tropical";
    if(kind==="bridge")continue;
    const urban=kind==="city";
    const forest=kind==="forest"||kind==="mountain"||kind==="snow";
    const rural=kind==="fields"||kind==="desert";
    const n=hash(i*155+91), q=hash(i*983+21), phase=hash(731*i+5)*4;
    if(tunnel(d)||tunnel(d-22)||tunnel(d+24)||branchAt(s,d-20)!==null)continue;
    const war=warAt(s,d)>.5;
    const side=coast?1:q>.5?1:-1;
    const look=side===1?"":"Right";
    if(i===0&&!war)place("Angler",11.5,-4.03,2.28,1.35,phase,1-wet);
    if(forest||rural||war) {
      if(n<.29) {
        const doe=kind!=="desert"&&n<.18;
        place((doe?"Doe":"Fox")+look,d,side*5.25,doe?1.26:.54,1.2,phase);
        if(doe&&q<.45)place("Doe"+look,d+2.1,side*5.49,.88,.8,phase+2);
        continue;
      }
      if(war||n>.76||kind==="desert")continue;
    }
    if(coast&&i!==0&&n<.24) {
      // The rod projects over the seaward rail. Keep clear of the bus stop.
      if(Math.abs(wrap(d-48+44,88)-44)>9)place("Angler",d,-4.03,2.28,1.35,phase,1-ease(s.storm/.35));
      continue;
    }
    if(!urban&&i!==0&&n>.81)continue;
    const ride=i===0||q<.24||q>.78;
    const speed=ride?3.6+q:1.1+q*.44;
    const travel=wrap((i===0?18:phase*22)+time*speed,88);
    const back=travel<44;
    const at=start+9+(back?travel:88-travel);
    const x=side*(urban?4.25:4.44);
    if(ride)place(back?"Ride":"Cycle",at,x,1.7,6,phase);
    else walker(back?"Hike":"Walk",at,x,1.65+q*.11,5,phase,1.95);
    // In town, a second traveller waits outside a shop or walks along
    // the opposite pavement. Don't synchronise their steps.
    if(urban) {
      if(n<.35) {
        walker("Wait",start+57.6,-side*4.52,1.61,.94,phase+1,1.9);
      } else {
        const route=wrap(n*91+time*(1+n*.26),88);
        walker(route<44?"Hike":"Walk",start+9+Math.min(route,88-route),-side*4.25,1.59,4.3,phase+2,1.86);
      }
    }
    if((urban||coast)&&q<.32) {
      place("Cat"+look,start+60,side*5.28,.41,1.6,phase);
    }
  }
}
