import { frame, leftEdge, rightEdge, windscreen } from "./frame.js";
import { makeObjects } from "./objects.js";
import { drawCockpit } from "./cockpit.js";
import { carCenter, lens } from "./cabin.js";
import { drawAtmosphere } from "./atmosphere.js";
import { box, line, sky, shade, tint } from "./sky.js";
import { area, sectorAt, centre, incline, slope, height, tunnel, hash, clamp, ease, mix, wrap, LENGTH } from "./road.js";

const { sin, cos, round, floor, abs, min, max } = Math;
const F=lens.f;
const vanishing=lens.x-windscreen;
const shapes=makeObjects();
const sizes={pine:10,tree:7,maple:7,sakura:6,snowpine:9,palm:10,cactus:4.5,grass:.85,hydrangea:1.2,
  sunflower:1.6,pole:9,lamp:7,house:6,shrine:8,torii:6.3,tower:19,shop:5,vending:2.25,post:1.4,wind:29,
  ferry:13,sign:4.6,busstop:3.5,lighthouse:20,car:1.46,taxi:1.48,van:1.96,cone:.82,crossing:5,
  sandbags:1.2,convoy:2.6,ruin:11,bunker:5};

function camera(s) {
  const d=s.distance, rise=incline(d), dir=slope(d), x0=centre(d)+s.x-carCenter, y0=height(d)+1.34;
  const jolt=s.hit*4*sin(s.time*34)+(s.offroad?1.8:.4)*sin(d*2.8)*clamp(s.speed/45);
  const h=lens.y+rise*F*.63+s.bump+jolt;
  const pan=-F*(dir+s.yaw*.55);
  function project(z) {
    const f=F/z;
    return {x:vanishing+pan+(centre(d+z)-x0)*f,y:h+(y0-height(d+z))*f,f};
  }
  return {project,pan,h};
}

function drawGround(c,s,cam,portal) {
  const water=kind=>kind==="water"||kind==="tropical"||kind==="bridge";
  const next=area(s,s.index+1).kind;
  const dry=s.area.kind==='desert';
  const urban=s.area.kind==='city';
  const d=s.distance, snow=s.frost, dark=max(s.night,Number(s.inside));
  const verge=dry?0xd39b69:urban?0x666377:snow>.4?0xdee5f2:s.season==='autumn'?0xaf7448:0x739355;
  const road=shade(s,0x686a78,0x655566,0x22243d,0x374057);
  const shoulder=tint(road,0x10142a,.36);
  const ground=shade(s,verge,snow>.4?0xc69fb3:dry?0xd99050:urban?0x746277:0x927053,snow>.4?0x444d6c:0x26243f,0x4b5666);
  const dirt=[tint(ground,0x28243d,.13),tint(ground,0xdfb681,.06)];
  const lane=tint(0xffffff,0x8987a6,dark*.67), yellow=tint(0xffcb6e,0xec7441,dark*.52);
  const asphalt=[tint(road,0x171729,.045),tint(road,0xa9b9c9,.025)];
  const reflect=[tint(road,0xffb783,.12),tint(road,0x89cddd,.13),tint(road,0xf79a95,.23)];
  const stripe=(x,u,y,n,col)=>{const a=round(x),b=round(u);box(c,a,y,max(1,b-a),n,col);};
  // Walk from the bumper to the horizon. The nearest rise owns its pixels
  // even if the floor behind it projects lower on screen. Remember that
  // skyline per metre so that buried sprite bases cannot show through it.
  const floorClip=new Int16Array(241);
  let bottom=270, recorded=0;
  if(!water(s.area.kind))box(c,leftEdge,round(cam.h)-3,frame.width,170,dirt[0]);
  for(let z=3.6;z<236;z+=min(2,z*z*.8/(F*1.34))){
    const metre=Math.ceil(z);
    if(metre>recorded) {
      floorClip.fill(bottom,recorded,metre);
      recorded=metre;
    }
    const at=z+d, {x,y,f}=cam.project(z), prev=round(y);
    if(prev>=bottom)continue;
    const n=bottom-prev, mark=floor(at/5)&1, k=floor(at*5);
    bottom=prev;
    const ix=sectorAt(at), branch=wrap(at,LENGTH);
    const kind=ix===s.index?s.area.kind:next, coast=water(kind), bridge=kind==='bridge';
    const inside=tunnel(at);
    const left=x-3.55*f,right=x+3.55*f;
    if(!coast)box(c,leftEdge,prev,frame.width,n,dirt[mark]);
    else {
      if(!bridge)stripe(left-1.38*f,rightEdge,prev,n,dirt[mark]);
      else stripe(left-f,right+f,prev,n,shoulder);
    }
    if(!bridge&&!inside) {
      const extra=hash(k)*15+5.1;
      for(const side of [-1,1])if(!coast||side===1)
        box(c,x+extra*side*f,prev,1+f*1.7,1,dirt[1-mark]);
    }
    if(inside&&portal){c.save();c.clip(portal.opening);}
    // At the pass fork the unchosen branch peels away from the carriageway.
    if(wrap(ix,5)===2 && branch<93) {
      const alt=x+(s.forks[ix]===1?-1:1)*branch*.47*f;
      stripe(alt-2.7*f,alt+2.7*f,prev,n,shoulder);
      stripe(alt-2.52*f,alt+2.52*f,prev,n,asphalt[mark]);
    }
    if(inside)stripe(left-1.25*f,right+1.25*f,prev,n,"#282636");
    stripe(left-.74*f,right+.74*f,prev,n,inside?"#353146":shoulder);
    stripe(left,right,prev,n,inside?"#262534":asphalt[mark]);
    if(n>0&&f>5) {
      c.globalAlpha=.26;
      for(let i=1;i<=6;i++)box(c,x+(hash(k*11+i)-.5)*f*6.6,prev,f*.027+1,1,hash(i*k)>.5?"#baa6ab":"#241d3e");
      c.globalAlpha=1;
    }
    if(s.wet>.12 && f>1.8 && !inside) {
      c.globalAlpha=s.wet*.87;
      for(const side of [-1,1]) {
        const off=side*(2.45+hash(k)*.32);
        box(c,x+(off-.8)*f,prev,f*hash(k*3)*1.23,n,reflect[wrap(floor(at/10),3)]);
      }
      c.globalAlpha=1;
    }
    if(s.lights) {
      c.globalAlpha=(inside?.19:.10+.1*dark)*ease((85-z)/52);
      for(const side of [-1,1]) {
        const w=(.58+z*.057)*f;
        box(c,vanishing+(side*.65+carCenter-s.yaw*z*.25)*f-w,prev,2*w,n,"#ffe299");
      }
      c.globalAlpha=1;
    }
    if(z<147){
      stripe(left+.04*f,left+.16*f,prev,n,lane);
      stripe(right-.16*f,right-.04*f,prev,n,lane);
      if(inside||bridge||kind==='mountain')stripe(x-.065*f,x+.065*f,prev,n,yellow);
      else if(mark)stripe(x-.075*f,x+.075*f,prev,n,lane);
      if(wrap(at,10)<.22) {
        box(c,x-.065*f,prev,.14*f+1,n,"#ffcb77");
        for(const side of [-1,1])box(c,x+side*3.86*f,prev,.1*f+1,n,"#ef956c");
      }
      if(urban&&wrap(at,125)<4.5)for(let j=-6;j<=6;j++)box(c,x+(j*.49-.15)*f,prev,.31*f,n,lane);
    }
    if(inside&&portal)c.restore();
  }
  floorClip.fill(bottom,recorded);
  return floorClip;
}

function roadside(s) {
  const items=[];
  const add=(key,d,offset,scale=1)=>items.push({key,z:d-s.distance,offset,scale});
  const first=floor(s.distance/8)+1;
  const season=s.season, blossom=season==='spring'?'sakura':season==='autumn'?'maple':season==='winter'?'snowpine':'tree';
  for(let i=first;i<first+30;i++){
    const d=i*8;
    if(tunnel(d))continue;
    const region=area(s,sectorAt(d)), kind=region.kind;
    const coastal=kind==='water'||kind==='tropical'||kind==='bridge';
    const forest=kind==='forest'||kind==='mountain'||kind==='snow';
    const urban=kind==='city';
    const war=s.war>hash(i+5);
    const tree=kind==='snow'||s.frost>.5?'snowpine':kind==='tropical'?'palm':kind==='desert'?'cactus':blossom;
    if(kind==='bridge'){
      if(wrap(i,3)===0)for(const side of [-1,1])add('lamp',d,side*5.45);
      if(wrap(i,11)===0)add('arch',d,0);
      continue;
    }
    if(coastal) {
      if(wrap(i,23)===7)add(war?'ruin':'lighthouse',d,-42,.66);
      if(wrap(i,37)===16)add('ferry',d,-38-5*sin(s.time*.046));
      if(wrap(i,11)===6)add('busstop',d,-4.65);
    }
    if(wrap(i,4)===1 && !urban)add('pole',d,5.1);
    if(abs(i)>2 && wrap(i,4)===2 && !forest && !war)add('lamp',d,-5.7);
    if(abs(i)>5 && wrap(i,13)===4)add('sign',d,-5.38);
    if(wrap(i,20)===0)add(war?'sandbags':'vending',d,5.45);
    if(wrap(i,27)===11)add('crossing',d,5.6);
    for(const side of [-1,1]) {
      const q=hash(i*620+side), j=hash(i+side*27);
      if(war && wrap(i,3)===1)add(i%2?'sandbags':'cone',d,4.12*side);
      if(side===-1&&coastal)continue;
      if(war && q>.44) {
        add(wrap(i,3)===0?'bunker':'ruin',d,(10+q*9)*side);
        continue;
      }
      if(urban){
        add('tower',d,(14+q*16)*side,.87+q*.75);
        if(wrap(i,3)===1)add(q<.53?'shop':'house',d,10*side);
        if(wrap(i,3)===2)add(q<.55?'post':'vending',d,4.92*side);
        if(wrap(i,3)===0)add('lamp',d,5.7*side);
      } else if(kind==='fields'||kind==='desert'){
        if(wrap(i,5)===0)add('wind',d,(23+j*55)*side,.76+q*.66);
        if(j>.64)add(tree,d,(9+q*10)*side,.7+j*.45);
        if(wrap(i,17)===1)add('house',d,(14+q*6)*side);
      } else {
        const species=forest&&q>.46&&s.frost<.48?'pine':tree;
        if(forest||j>.51)add(species,d,(12+q*9)*side,1.04+q*.6);
        if(forest||wrap(i,3)===2)add(species,d,(7.1+q*2.1)*side,.84+j*.27);
        else if(wrap(i,3)===1)add(wrap(i,9)===1?'shop':'house',d,(10+q*5)*side);
        if(wrap(i,21)===5 && kind!=='snow' && kind!=='tropical') {
          if(!tunnel(d+9))add('shrine',d+9,13*side);
          add('torii',d,8.2*side,.93);
        }
      }
      if(!urban && s.frost<.5 && kind!=='desert') {
        add(season==='summer'&&kind==='fields'?'sunflower':j<.36?'hydrangea':'grass',d,(4.9+q)*side);
      }
    }
  }
  for(const car of s.traffic) if(car.d-s.distance>1.95 && car.d-s.distance<240)
    add(s.war>.52&&car.v>0?'convoy':car.type,car.d,car.x);
  // Tunnel strips share the same painter order as vehicles. Keep the ends
  // at the actual portals even when they fall between three-metre ribs.
  let strip;
  for(let m=floor(s.distance)-2;m<s.distance+162;m++){
    if(!tunnel(m)){strip=null;continue;}
    if(!strip||m%3===0) {
      strip={key:'tunnel',z:m-s.distance,end:0,m,front:!tunnel(m-1)};
      items.push(strip);
    }
    strip.end=m+1-s.distance;
  }
  return items.sort((a,b)=>b.z-a.z);
}

function drawObjects(c,s,cam,floorClip,items,portal) {
  const night=min(1,s.night+s.war*.48);
  const haze=s.inside?1:1+s.rain*.72+s.fog*5+s.dust*2+s.snow*1.85;
  // From outside, a turning tunnel must not project its interior through
  // the hillside or out over open water beside the entrance.
  let lastPole, inPortal=false;
  for(const item of items) {
    const {key,z,offset,scale}=item;
    if(portal && !inPortal && z>portal.z && (key==='tunnel'||tunnel(s.distance+z))) {
      c.save(); c.clip(portal.opening);
      inPortal=true;
    }
    if(item===portal&&inPortal){c.restore();inPortal=false;}
    if(key==='tunnel') {
      c.globalAlpha=1;
      lastPole=null;
      if(item.end>.82)tunnelStrip(c,cam,item,floorClip[max(0,floor(z))]);
      continue;
    }
    if(z<1.95 || z>232)continue;
    const {x,y,f}=cam.project(z),u=x+offset*f;
    const fade=clamp(1-(z*(tunnel(s.distance+z)?1:haze)/254)**1.25);
    if(fade<.04)continue;
    c.globalAlpha=fade;
    // A roadside sprite faces the eye. Use its range for apparent size
    // while keeping its base on the projected ground. Otherwise a ferry
    // abeam of the car can swell to fill the entire passenger window.
    const scaleAtEye=F/Math.hypot(z,(u-vanishing)/f);
    if(key==='lighthouse'){
      const f=scaleAtEye;
      for(let k=0;k<5;k++)box(c,u-f*(4+k*.75),y-f*(.65-k*.23),f*(8+1.5*k),f*.3+1,k<2?"#48334b":"#6c5265");
    }
    if(key==='arch'){
      const metal=night>.5?"#5d3045":"#b44847";
      for(const side of [-1,1]) {
        box(c,x+side*f*4.88-f*.28,y-f*15,.56*f,f*15,metal);
        box(c,x+side*f*4.88,y-f*15,.1*f,f*15,"#ffd192");
        box(c,x+side*f*4.88,y-f*15,2,2,"#fe8068");
      }
      for(const h of [6.5,12.5,14.2])box(c,x-f*4.94,y-f*h,9.9*f,.42*f,metal);
      for(const j of [-1,1])line(c,x+j*f*4.62,y-f*12.5,x-j*f*4.62,y-f*6.2,metal,max(1,round(.16*f)));
      continue;
    }
    const image=shapes[key];
    const rh=sizes[key]*scaleAtEye*scale, rw=rh*image.width/image.height;
    if(key==='pole'){
      if(lastPole){
        for(const k of [-.32,0,.32]){
          const ax=lastPole.u+k*lastPole.w,ay=lastPole.y,bx=u+rw*k,by=y-rh*.94;
          if(min(ax,bx)<rightEdge&&max(ax,bx)>leftEdge){
            let px=ax,py=ay;
            for(let a=1;a<=8;a++) {
              const t=a/8,xx=mix(ax,bx,t),yy=mix(ay,by,t)+sin(t*Math.PI)*f*.58;
              line(c,px,py,xx,yy,"#332538");px=xx;py=yy;
            }
          }
        }
      }
      lastPole={u,w:rw,y:y-rh*.94};
    }
    if(u+rw/2<leftEdge||u-rw/2>rightEdge)continue;
    const w=max(1,round(rw)), h=max(1,round(rh)),xx=round(u-w/2),yy=round(y)-h;
    const limit=floorClip[floor(z)], clipped=limit<yy+h;
    if(clipped){
      if(yy>=limit)continue;
      c.save();c.beginPath();c.rect(leftEdge,0,frame.width,limit);c.clip();
    }
    if(key!=='ferry'&&!clipped&&y<250) {
      c.globalAlpha=.33*fade;
      box(c,xx+rw*.02,y-2,Math.max(2,.9*rw),max(1,f*.19),"#111226");
    }
    c.globalAlpha=fade;
    if((key==='lamp'||key==='wind')&&offset>0) {
      c.save();c.translate(xx+w,yy);c.scale(-1,1);c.drawImage(image,0,0,w,h);c.restore();
    } else c.drawImage(image,xx,yy,w,h);
    if(key==='lamp'&&s.war<.45 && s.night>.25){
      const lx=u-(offset>0?1:-1)*rw*.27, ly=yy+rh*.10;
      c.globalAlpha=fade*.12;
      for(let i=1;i<=4;i++)box(c,lx-i*f*.23,ly-i*f*.23,.46*i*f,.46*i*f,"#ffcf76");
      c.globalAlpha=fade;box(c,lx-.2*f,ly,.5*f,.11*f+1,"#fff5be");
    }
    if(clipped)c.restore();
  }
  c.globalAlpha=1;
}

// Low guard rails carry the perspective through turns and across open water.
function guardrails(c,s,cam) {
  const kind=s.area.kind;
  for(const side of [-1,1]) {
    if(kind!=='bridge'&&kind!=='mountain'&&!(side<0&&['water','tropical','snow'].includes(kind)))continue;
    let last=null;
    for(let i=19;i>=0;i--) {
      const z=4.2*(i+1)-wrap(s.distance,4.2);
      if(z<1)break;
      if(tunnel(s.distance+z)){last=null;continue;}
      const {x,y,f}=cam.project(z);
      const u=x+side*4.26*f,v=y-f*.69;
      if(last) {
        const n=round(abs(last.u-u))+1;
        if(n<1400) for(let j=0;j<=n;j++){
          const t=j/n, a=mix(u,last.u,t),b=mix(v,last.v,t),w=mix(f,last.f,t);
          if(a<leftEdge||a>rightEdge)continue;
          box(c,a,b,2,w*.18+1,"#423e56");
          box(c,a,b,2,max(1,w*.105),"#bda5a0");
          box(c,a,b,2,1,"#ffe1ac");
        }
      }
      if(u>leftEdge-8&&u<rightEdge+8) {
        box(c,u-.045*f,v,.1*f+1,f*.7,"#575167");
        box(c,u,v,.04*f+1,f*.68,"#b5a6aa");
        box(c,u-.06*f,v-.03*f,.13*f+1,.1*f+1,"#ffb472");
      }
      last={u,v,f};
    }
  }
}

function tunnelStrip(c,cam,{z,end,m,front},clip) {
  const p=cam.project(max(.82,z)),far=cam.project(end+.08);
  c.save(); c.beginPath(); c.rect(leftEdge,0,frame.width,clip); c.clip();
  const ink=m%12?"#353142":"#3a3549";
  const nextY=p.y-p.f*5.6;
  const left=p.x-4.72*p.f,right=p.x+4.72*p.f;
  if(front&&z>0){
    for(const edge of [left-2*p.f,right])box(c,edge,nextY-2*p.f,2*p.f,7.65*p.f,"#716576");
    box(c,left-2*p.f,nextY-2*p.f,13.44*p.f,2*p.f,"#877583");
    box(c,left,nextY-.45*p.f,right-left,.45*p.f,"#47384e");
  }
  function wall(color,points) {
    c.fillStyle=color;c.beginPath();
    for(const [x,y] of points)c.lineTo(round(x),round(y));
    c.closePath();c.fill();
  }
  wall("#211e2b",[[left,nextY],[right,nextY],[far.x+4.72*far.f,far.y-5.6*far.f],[far.x-4.72*far.f,far.y-5.6*far.f]]);
  for(const side of [-1,1]){
    const u=p.x+4.72*p.f*side,v=far.x+4.72*far.f*side;
    const strip=(color,a,b)=>wall(color,[[u,p.y-a*p.f],[u,p.y-b*p.f],[v,far.y-b*far.f],[v,far.y-a*far.f]]);
    strip(ink,0,5.6);strip("#584959",.1,1.65);strip("#c6744e",1.12,1.24);
    if(m%12===0) {strip("#ffb152",4.47,4.86);strip("#ffeb9b",4.55,4.75);}
  }
  c.restore();
}

export function drawView(c,s) {
  const cam=camera(s);
  c.save();
  c.translate(windscreen+frame.inset,0);
  c.imageSmoothingEnabled=false;
  sky(c,s,cam.h,cam.pan);
  drawAtmosphere(c,s,cam.h,cam.pan);
  const items=roadside(s);
  const portal=items.find(item=>item.front&&item.z>.82);
  if(portal) {
    const {x,y,f}=cam.project(portal.z);
    portal.opening=new Path2D();
    portal.opening.rect(round(x-4.72*f),round(y-5.6*f),round(9.44*f),round(5.6*f));
  }
  const floorClip=drawGround(c,s,cam,portal);
  drawObjects(c,s,cam,floorClip,items,portal);
  guardrails(c,s,cam);

  if(!s.inside) {
    c.globalAlpha=clamp(.30*s.night+.10*s.rain+.22*s.war);
    box(c,leftEdge,0,frame.width,270,"#080c2e");
    c.globalAlpha=1;
    weather(c,s,cam);
  }
  c.restore();
  c.save();c.translate(frame.inset,0);
  drawCockpit(c,s);
  c.restore();
}


// Beads collect only after a blade has passed their position in its elliptical arc.
function weather(c,s,cam) {
  const mist=s.fog*.84+s.dust*.7+s.snow*.29+s.rain*.2;
  if(mist>.01) {
    const col=s.dust>.01?"#c88c54":tint(0xd5d9e6,0x515576,s.night);
    for(let y=0;y<270;y+=3) {
      c.globalAlpha=mist*(.32+.68*ease(1-abs(y-cam.h)/92));
      box(c,leftEdge,y,frame.width,3,col);
    }
  }
  if(s.storm>.3 && s.time%13<.47){
    c.globalAlpha=s.storm*.19*sin(s.time%13/.47*Math.PI);
    box(c,leftEdge,0,frame.width,236,"#e4e5ff");
    for(let k=0;k<7;k++)line(c,420+hash(k)*22,k*13,420+hash(k+1)*22,k*13+13,"#fff");
  }
  const petal=s.season==="spring",leaf=s.season==="autumn";
  const breeze=(petal||leaf)&&["forest","fields","mountain"].includes(s.area.kind)||(s.area.name==="bay"&&petal);
  c.globalAlpha=1;
  if(s.snow>.05||s.dust>.05||breeze) {
    const amount=round(362*s.snow+220*s.dust+(breeze?39:0));
    const t=s.time+s.distance*.02;
    for(let i=1;i<=amount;i++) {
      const near=hash(i);
      const x=wrap(hash(31*i)*frame.width+t*(15+near*31+s.dust*102)+cam.pan,frame.width)+leftEdge;
      const y=wrap(hash(i*43)*265+t*(7+near*26),265)-20;
      const color=s.snow?"#fbf7f3":s.dust?"#f3c592":leaf?"#e68044":petal?"#ffc4c6":"#fae57c";
      c.globalAlpha=.4+near*.47;
      box(c,x+8*sin(t*1.8+i),y,1+near*2,1+near*abs(cos(t*5+i)),color);
    }
  }
  if(s.rain>.05){
    c.globalAlpha=.52;
    for(let i=1;i<222*s.rain;i++) {
      const x=hash(31*i)*frame.width+leftEdge,y=(hash(i*43)*270+s.time*(125+hash(i)*180))%270;
      const len=2+hash(i)*5;
      line(c,x,y,x-1+(x-320)*s.speed*.0001,y+len,"#c3d2ef");
    }
    for(let i=1;i<312*s.rain;i++) {
      const x=hash(i*713)*796-114, y=(hash(i*19)*244+s.time*(1+hash(i)*10))%244;
      const dx=((x<314?462:793)-x-windscreen),dy=(222-y)/.82;
      const r=Math.hypot(dx,dy)/(x<314?331:344), a=Math.atan2(dy,dx);
      if(r<1&&r>.23&&a>.03&&a<1.23){
        const t=Math.acos(1-2*clamp((a-.035)/1.18))/(2*Math.PI);
        const age=s.wipe>=1-t?s.wipe-1+t:s.wipe>=t?s.wipe-t:s.wipe+t;
        if(s.wiperMode!==2 && age<hash(i)*.83+.09)continue;
      }
      box(c,x,y,2,3,"#242946");box(c,x,y,2,1,"#d8dff7");
    }
    // The defogger and fan clear the condensation along the bottom of the glass.
    c.globalAlpha=s.rain*(s.ac?.02:.21)*(1-s.fan/3);
    for(let i=0;i<4;i++)box(c,-75,182+i*11,760,46-i*11,"#bdc3db");
  }
  c.globalAlpha=1;
  if(s.spark>0){
    const col=["#ff8285","#ffe893","#caa2ff"][s.charm];
    for(let i=0;i<31;i++) {
      const p=(4.6-s.spark)*.19+hash(i)*.5;
      const x=200+80*sin(i+p*5)+p*208,y=235-190*p+cos(i+p*7)*46;
      c.globalAlpha=clamp(s.spark)*clamp(1.3-p);
      box(c,x-2,y,5,1,col);box(c,x,y-2,1,5,col);
    }
    c.globalAlpha=1;
  }
}
