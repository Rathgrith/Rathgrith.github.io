import { frame, leftEdge, rightEdge, windscreen } from "./frame.js";
import { animateLandmarks, makeObjects, vehicleLights, vehicleSprite, vehicleWidth } from "./objects.js";
import { drawCockpit } from "./cockpit.js";
import { carCenter, lens } from "./cabin.js";
import { drawAtmosphere } from "./atmosphere.js";
import { box, line, sky, shade, tint, color as blendRGB } from "./sky.js";
import { checkpointAt, pulloutWidth, area, sectorAt, branchAt, seasonAt, warAt, centre, incline, slope, height, tunnel, hash, clamp, ease, wrap, LENGTH } from "./road.js";

import { addRails, railSpan, addWires, wireSpan, toned, depthOrder } from "./layers.js";
import { onWindshield, wipeAge } from "./wipers.js";
import { lanterns } from "./shopfront.js";
import { isBuilding, building } from "./architecture.js";
import { portalFacade, hillside } from "./portal.js";
import { encounters, drawEncounter, railwaySetback } from "./encounters.js";
import { drawCheckpoint } from "./checkpoint.js";
import { cladding } from "./tunnel-wall.js";
import { refineTraffic } from "./coachwork.js";
import { refineFixtures } from "./fixtures.js";
import { refineTrees, verges, vergeHeights } from "./verge.js";
import { passingSide } from "./passing.js";
import { surface, roadLighting } from "./surface.js";
import { light } from "./light.js";
import { seaPass, isCoast } from "./sea.js";
import { createStreetLife, lifeHeights, streetLife, cityCorner } from "./street-life.js";
import { subjects } from "./landmarks.js";

const { sin, cos, round, floor, abs, min, max } = Math;
const F=lens.f;
const vanishing=lens.x-windscreen;
export const shapes=Object.assign(makeObjects(),createStreetLife());
refineTrees(shapes);
refineFixtures(shapes);
refineTraffic(shapes);
const projectedScale=(z,u,f)=>F/Math.hypot(z,(u-vanishing)/f);
const sizes={...vergeHeights,...lifeHeights,pine:10,tree:7,maple:7,sakura:6,snowpine:9,palm:10,cactus:4.5,grass:.85,hydrangea:1.2,
  sunflower:1.6,pole:9,lamp:7,torii:6.3,vending:2.25,post:1.4,wind:29,
  sign:4.6,busstop:3.5,cone:.82,crossing:5,
  sandbags:1.2};

function camera(s) {
  const d=s.distance, rise=incline(d), dir=slope(d), x0=centre(d)+s.x-carCenter, y0=height(d)+1.34;
  const jolt=s.reducedMotion?0:s.hit*4*sin(s.time*34)+(s.offroad?1.8:.4)*sin(d*2.8)*clamp(s.speed/45);
  const h=lens.y+rise*F*.63+s.bump+jolt;
  const pan=-F*(dir+s.yaw*.55);
  function project(z) {
    const f=F/z;
    return {x:vanishing+pan+(centre(d+z)-x0)*f,y:h+(y0-height(d+z))*f,f};
  }
  return {project,pan,h};
}

function drawGround(c,s,cam,portal,piers,gate) {
  let waterLimit=rightEdge;
  const shore=new Path2D();
  shore.moveTo(leftEdge,270);
  const next=area(s,s.index+1).kind;
  const d=s.distance, dark=max(s.night,s.shadeTunnel);

  const road=blendRGB(shade(s,0x686a78,0x655566,0x22243d,0x374057),0x151729,s.wet*.22);
  const shoulder=tint(road,0x10142a,.36);
  function soil(kind) {
    const dry=kind==="desert", urban=kind==="city", alpine=kind==="snow";
    const verge=dry?0xd39b69:urban?0x666377:alpine?0xdee5f2:s.season==="autumn"?0xaf7448:0x739355;
    const ground=shade(s,verge,alpine?0xc69fb3:dry?0xd99050:urban?0x746277:0x927053,alpine?0x444d6c:0x26243f,0x4b5666);
    const frost=shade(s,0xdee5f2,0xc69fb3,0x444d6c,0x4b5666);
    const base=blendRGB(ground,frost,s.frost*(urban?.63:1));
    return [tint(base,0x28243d,.13),tint(base,0xdfb681,.06)];
  }
  const soilHere=soil(s.area.kind),soilAhead=next===s.area.kind?soilHere:soil(next);
  const lane=tint(0xffffff,0x8987a6,dark*.67), yellow=tint(0xffcb6e,0xec7441,dark*.52);
  const asphalt=[tint(road,0x171729,.045),tint(road,0xa9b9c9,.025)];
  const reflect=[tint(road,0xffb783,.12),tint(road,0x89cddd,.13),tint(road,0xf79a95,.23)];
  const stripe=(x,u,y,n,col)=>{const a=round(x),b=round(u);box(c,a,y,max(1,b-a),n,col);};
  // Walk from the bumper to the horizon. The nearest rise owns its pixels
  // even if the floor behind it projects lower on screen. Remember that
  // skyline per metre so that buried sprite bases cannot show through it.
  const floorClip=new Int16Array(241);
  let bottom=270, recorded=0;
  let lastKind=s.area.kind;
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
    const ix=sectorAt(at), branch=branchAt(s,at);
    const kind=ix===s.index?s.area.kind:next, coast=isCoast(kind), bridge=kind==='bridge';
    lastKind=kind;
    const dirt=ix===s.index?soilHere:soilAhead;
    const inside=tunnel(at);
    const left=x-3.55*f,right=x+3.55*f;
    const width=pulloutWidth(s,at),edge=left-width*f;
    const gateGap=gate?gate.d-at:Infinity;
    const depot=ease((18-abs(gateGap))/7);
    const shoreEdge=min(edge-1.96*f,left-(1.96+depot*4.2)*f);
    const bank=coast?max(leftEdge,round(bridge?left-f:shoreEdge)):leftEdge;
    shore.lineTo(bank,prev+n);
    shore.lineTo(bank,prev);
    if(prev<=round(cam.h)+38)waterLimit=min(waterLimit,bank);
    if(!coast)box(c,leftEdge,prev,frame.width,n,dirt[mark]);
    else {
      if(!bridge)stripe(shoreEdge,rightEdge,prev,n,dirt[mark]);
      else stripe(left-f,right+f,prev,n,shoulder);
    }
    if(!bridge&&!inside) {
      const extra=hash(k)*15+5.1;
      for(const side of [-1,1])if(!coast||side===1)
        box(c,x+(extra+(side<0?width:0))*side*f,prev,1+f*1.7,1,dirt[1-mark]);
    }
    if(inside&&portal){c.save();c.clip(portal.opening);}
    // At the pass fork the unchosen branch peels away from the carriageway.
    if(branch!==null) {
      c.globalAlpha=1-ease((abs(branch)-27)/16);
      const alt=x+branch*f;
      stripe(alt-2.7*f,alt+2.7*f,prev,n,shoulder);
      stripe(alt-2.52*f,alt+2.52*f,prev,n,asphalt[mark]);
      for(const side of [-1,1])stripe(alt+(side*2.3-.055)*f,alt+(side*2.3+.055)*f,prev,n,lane);
      c.globalAlpha=1;
    }
    if(inside)stripe(left-1.25*f,right+1.25*f,prev,n,"#282636");
    stripe(edge-.74*f,right+.74*f,prev,n,inside?"#353146":shoulder);
    if(depot)stripe(left-5.5*f*depot,left,prev,n,shoulder);
    if(width>0){
      stripe(edge,left,prev,n,asphalt[1-mark]);
      stripe(edge+.04*f,edge+.16*f,prev,n,lane);
      if(width<2.45&&wrap(at,3)<.65){
        stripe(edge+.16*f,left,prev,n,shoulder);
      }
    }
    stripe(left,right,prev,n,inside?"#262534":asphalt[mark]);
    surface(c,s,at,z,x,prev,n,f,edge,right,kind,inside,branch,coast);
    if(s.wet>.12 && f>1.8 && !inside) {
      c.globalAlpha=s.wet*.87;
      for(const side of [-1,1]) {
        const off=side*(2.45+hash(k)*.32);
        box(c,x+(off-.8)*f,prev,f*hash(k*3)*1.23,n,reflect[wrap(floor(at/10),3)]);
      }
      c.globalAlpha=1;
    }
    if(inside){
      const glow=ease(1-abs(wrap(at+4.5,12)-6)/5.6);
      c.globalAlpha=glow*.18;
      stripe(left,right,prev,n,"#ffb066");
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
      if(width>0?wrap(at,4)<1.6:branch===null||branch>=0||branch< -6.1||mark)stripe(left+.04*f,left+.16*f,prev,n,lane);
      if(branch===null||branch<=0||branch>6.1||mark)stripe(right-.16*f,right-.04*f,prev,n,lane);
      if(inside||bridge||kind==='mountain')stripe(x-.065*f,x+.065*f,prev,n,yellow);
      else if(mark)stripe(x-.075*f,x+.075*f,prev,n,lane);
      if(wrap(at,10)<.22) {
        box(c,x-.065*f,prev,.14*f+1,n,"#ffcb77");
        for(const side of [-1,1])box(c,x+side*(3.86+(side<0?width:0))*f,prev,.1*f+1,n,"#ef956c");
      }
      if(gateGap>3.8&&gateGap<4.22)stripe(left+.2*f,x-.19*f,prev,n,lane);
      if(gateGap>17&&gateGap<47&&wrap(gateGap,7)<.32){
        for(let j=0;j<3;j++)stripe(left+(.38+j*1.03)*f,left+(.98+j*1.03)*f,prev,n,yellow);
      }
      if(kind==="city"&&!inside&&wrap(at,125)<4.5)for(let j=-6;j<=6;j++)box(c,x+(j*.49-.15)*f,prev,.31*f,n,lane);
    }
    if(inside&&portal)c.restore();
  }
  // Fill only the land behind the final visible scanline. Pre-filling the
  // whole view here would paint the next sector's grass over the sea.
  const horizon=round(cam.h)-2;
  if(!isCoast(lastKind)&&bottom>horizon){
    const dirt=lastKind===s.area.kind?soilHere:soilAhead;
    const mist=tint(0xffdecb,0x433854,s.night);
    for(let y=horizon;y<bottom;y+=2){
      const h=min(2,bottom-y);
      box(c,leftEdge,y,frame.width,h,dirt[(y>>2)&1]);
      c.globalAlpha=.66*(bottom-y)/(bottom-horizon);
      box(c,leftEdge,y,frame.width,h,mist);
    }
    c.globalAlpha=1;
  }
  floorClip.fill(bottom,recorded);
  // The road surface may rise above sea level. Clip *everything* offshore
  // to the same dry edge so a pier never stands on a lane or a pullout.
  shore.lineTo(rightEdge,bottom);
  shore.lineTo(rightEdge,0);shore.lineTo(leftEdge,0);
  shore.closePath();
  c.save();c.clip(shore);
  seaPass(c,s,cam,shapes,waterLimit,piers);
  const offshore=drawObjects(c,s,cam,floorClip,piers,null);
  c.restore();
  return {floorClip,offshore};
}

function roadside(s,gate) {
  const items=[], poles=[];
  const landmarks=subjects(s);
  const add=(key,d,offset,scale=1)=>{
    offset=railwaySetback(s,d,offset);
    if(gate&&offset<0&&d>gate.d-22&&d<gate.d+17)return;
    // Keep the fork mouth and its shoulders clear on either route.
    const branch=branchAt(s,d);
    if(branch!==null&&abs(offset-branch)<(abs(offset)>7?7:3.8))return;
    if(d<=s.distance && !isBuilding(key))return;
    const bay=offset<0?pulloutWidth(s,d):0;
    if(bay>0){
      if(isBuilding(key)){
        // Use one setback for the entire lot as it spans a taper.
        offset=min(offset,-10);
      } else {
        offset-=bay;
        if(offset>-4.2-bay)offset=-4.2-bay;
      }
    }
    // Leave a line of sight through the near trees where the overlook opens.
    if(offset<0 && landmarks.some(p=>d<=p.d+27 && d>=p.d-116)){
      if(key==="tower")offset-=13;
      else if(["tree","pine","sakura","maple","snowpine","palm"].includes(key))offset-=16;
      else if(!key.startsWith("life")&&!["lamp","pole","cone","grass","hydrangea","post"].includes(key))return;
    }
    const item={key,z:d-s.distance,offset,scale,d};
    if(key==="pole")poles.push(item);
    items.push(item);
  };
  const first=floor(s.distance/8)+1;
  for(let i=first-2;i<first+30;i++){
    const d=i*8;
    if(tunnel(d))continue;
    const region=area(s,sectorAt(d)), kind=region.kind;
    const coastal=kind==='water'||kind==='tropical'||kind==='bridge';
    const forest=kind==='forest'||kind==='mountain'||kind==='snow';
    const urban=kind==='city';
    const war=warAt(s,d)>hash(i+5);
    const season=seasonAt(s,d);
    const frosty=kind==='snow'||season==="winter"||s.frost>.12+hash(i*41)*.8;
    const blossom=season==='spring'?'sakura':season==='autumn'?'maple':'tree';
    const tree=frosty?'snowpine':kind==='tropical'?'palm':kind==='desert'?'cactus':blossom;
    if(kind==='bridge'){
      if(wrap(i,3)===0)for(const side of [-1,1])add('lamp',d,side*4.46);
      if(wrap(i,11)===0)add('arch',d,0);
      continue;
    }
    const bus=coastal&&wrap(i,11)===6;
    const sign=abs(i)>5&&wrap(i,13)===4&&!bus;
    if(urban&&!war&&wrap(i,region.name==="town"?6:12)===0)add("lanterns",d,0);
    if(bus)add('busstop',d,-5.0);
    if(wrap(i,4)===1 && !urban)add('pole',d,5.1);
    if(abs(i)>2 && wrap(i,4)===2 && !urban && !forest && !war && !bus && !sign)add('lamp',d,coastal?-4.96:-5.7);
    if(sign)add('sign',d,-5.12);
    if(!urban&&wrap(i,20)===0)add(war?'sandbags':'vending',d,5.45);
    if(wrap(i,27)===11&&!urban&&wrap(i,4)!==1)add('crossing',d,5.6);
    for(const side of [-1,1]) {
      const q=hash(i*620+side), j=hash(i+side*27);
      if(war && wrap(i,3)===1)add(i%2?'sandbags':'cone',d,4.12*side);
      if(side===-1&&coastal)continue;
      if(war && q>.44) {
        add(wrap(i,3)===0?'bunker':'ruin',d,(10+q*9)*side);
        continue;
      }
      if(urban){
        add('tower',d,(16.2+q*7)*side,.73+q*.90);
        if(wrap(i,3)===1)add(q<.53?'shop':'house',d,7.6*side);
        if(!war&&!sign&&wrap(i,3)===2)cityCorner(i,side,season,frosty,add);
        if(wrap(i,3)===0)add('lamp',d,5.7*side);
      } else if(kind==='fields'||kind==='desert'){
        if(wrap(i,5)===0)add('wind',d,(23+j*55)*side,.76+q*.66);
        if(j>.64)add(tree,d,(9+q*10)*side,.7+j*.45);
        if(wrap(i,17)===1)add('house',d,(14+q*6)*side);
      } else {
        const species=forest&&q>.46&&!frosty?'pine':tree;
        if(forest||j>.51)add(species,d,(12+q*9)*side,1.04+q*.6);
        if(forest||wrap(i,3)===2)add(species,d,(7.1+q*2.1)*side,.84+j*.27);
        else if(wrap(i,3)===1)add(wrap(i,9)===1?'shop':'house',d,(10+q*5)*side);
        if(wrap(i,21)===5 && kind!=='snow' && kind!=='tropical') {
          if(!tunnel(d+9))add('shrine',d+9,13*side);
          add('torii',d,8.2*side,.93);
        }
      }
      if(!urban && !frosty && kind!=='desert') {
        add(season==='summer'&&kind==='fields'?'sunflower':j<.36?'hydrangea':'grass',d,(4.9+q)*side);
      }
    }
  }
  // The branch disappears around a low bluff instead of ending in the
  // middle of the landscape. Its screen position follows the chosen fork.
  for(const ix of [s.index,s.index+1]){
    const offset=branchAt(s,ix*LENGTH+91);
    if(offset!==null)for(let j=-2;j<=2;j++){
      const z=ix*LENGTH+94+abs(j)*1.3-s.distance;
      if(z>1.95&&z<232)items.push({key:"pine",offset:offset+j*3.3,z,scale:.7+hash(ix+j)*.46});
    }
  }
  for(const subject of landmarks) {
    if(subject.d-s.distance<=232)items.push({key:subject.key,subject,z:subject.d-s.distance,offset:subject.offset,width:subject.width});
  }
  for(const car of s.traffic) {
    const z=car.d-s.distance;
    if(z< -6.1 || z>=234)continue;
    const type=car.type||"car";
    items.push({key:vehicleSprite(type,car.dir??car.v),car,z,offset:car.x,width:vehicleWidth[type]});
  }
  verges(s,add);
  streetLife(s,add);
  if(gate)items.push({key:"checkpoint",z:gate.d-s.distance,offset:-3.82,checkpoint:gate});
  encounters(s,items);
  addRails(items,s,gate);
  addWires(items,poles);
  // Tunnel strips share the same painter order as vehicles. Keep the ends
  // at the actual portals even when they fall between three-metre ribs.
  let strip;
  for(let m=floor(s.distance)-2;m<s.distance+236;m++){
    if(!tunnel(m)){strip=null;continue;}
    if(!strip||m%3===0) {
      strip={key:'tunnel',z:m-s.distance,end:0,m,front:!tunnel(m-1)};
      items.push(strip);
    }
    strip.end=m+1-s.distance;
  }
  return depthOrder(items);
}

function vehicleLight(c,s,item,xx,yy,w,h,beam,visibility) {
  const car=item.car, front=(car.dir??car.v)<0;
  const turn=s.time%1<.55?car.indicator:0;
  const size=max(1,round(.072*w));
  for(const [sx,sy] of vehicleLights[item.key]){
    const side=Math.sign(sx-.5);
    const flash=turn&&(side===0||side===turn*(front?-1:1));
    const brake=!front&&car.brake;
    const power=visibility*(flash||brake?1:beam);
    if(power<.05)continue;
    const x=xx+sx*w+(side?0:turn||0)*size,y=yy+sy*h;
    const color=flash?"#ff960d":front?"#fff4bc":"#ff342a";
    if(s.wet>.04&&!item.covered){
      const reach=h*s.wet*.58;
      for(let k=0;k<7;k++){
        c.globalAlpha=power*(7-k)*.07;
        const wid=size*(.5+hash(k+floor(s.time*12))*1.4);
        box(c,x-wid,yy+h+k*reach/7,wid*2,max(1,reach/10),color);
      }
    }
    light(c,x,y,size*(flash||brake?5:4),size*3,color,power*(brake||flash?.98:.61));
    c.globalAlpha=power;
    box(c,x-size,y-size*.39,2*size,max(1,size*.8),flash?"#ffbd19":front?"#fffce0":brake?"#ff3827":"#ff9472");
    if(brake||flash)box(c,x-size*.55,y,1+size,max(1,size*.34),flash?"#fff690":"#ffb873");
  }
}

function drawObjects(c,s,cam,floorClip,items,portal) {
  const night=min(1,s.night+s.war*.48);
  const haze=1+s.rain*.72+s.fog*3.8+s.dust*2+s.snow*1.65;
  // From outside, a turning tunnel must not project its interior through
  // the hillside or out over open water beside the entrance.
  let inPortal=false,visible=null;
  for(const item of items) {
    const {key,z,offset,scale}=item;
    c.globalAlpha=1;
    if(portal && !inPortal && z>portal.z && (key==='tunnel'||tunnel(s.distance+z))) {
      c.save(); c.clip(portal.opening);
      inPortal=true;
    }
    if(item===portal&&inPortal){c.restore();inPortal=false;}
    if(key==='tunnel') {
      c.globalAlpha=1;

      if(item.end>.82)tunnelStrip(c,cam,s,item,floorClip[max(0,floor(z))]);
      continue;
    }
    if(key==="rail"){
      railSpan(c,cam,item,floorClip[floor(z)]);
      continue;
    }
    if((z<1.95&&!item.car&&!isBuilding(key))||z>232)continue;
    item.covered=tunnel(s.distance+z);
    const mist=(max(0,z)*(item.covered?1:haze)/254)**1.32;
    const fade=(1-ease((z-196)/36))*(item.covered?1:1-ease((mist-.69)/.58));
    if(key==="wire"){
      c.globalAlpha=fade*clamp(1-mist);
      wireSpan(c,cam,item,projectedScale);
      continue;
    }
    if(key==="checkpoint"||key==="encounter"){
      c.save();c.globalAlpha=fade;
      c.beginPath();c.rect(leftEdge,0,frame.width,floorClip[floor(z)]);c.clip();
      const draw=key==="checkpoint"?drawCheckpoint:drawEncounter;
      draw(c,s,cam,item,mist,night);c.restore();
      continue;
    }
    if(isBuilding(key)){
      c.globalAlpha=fade;
      building(c,s,cam,item,mist,night,floorClip[max(0,floor(z))]);
      continue;
    }
    const {x,y:floorY,f}=cam.project(max(z,1.95)),u=x+offset*f;
    const floating=item.subject?.pier;
    const y=floating?max(cam.h+f*.82,min(floorY,cam.h+2.25*f)):floorY;
    if(fade<.01)continue;
    c.globalAlpha=fade;
    const scaleAtEye=item.car?f:projectedScale(z,u,f);
    if(key==="lanterns"){
      lanterns(c,s,x,y,f,fade*clamp(1-mist));
      continue;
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
    if(!image)continue;
    const rh=item.width?item.width*scaleAtEye*image.height/image.width:sizes[key]*scaleAtEye*scale;
    const rw=rh*image.width/image.height;
    const w=max(1,round(rw)), h=max(1,round(rh)),xx=round(u-w/2),yy=round(y)-h;
    if(item.car){
      passingSide(c,s,cam,item,xx,yy,w,h,mist,night);
      if(z<1.95)continue;
    }
    if(xx+w<leftEdge||xx>rightEdge)continue;
    const limit=floating?270:floorClip[floor(z)], clipped=limit<yy+h;
    if(clipped){
      if(yy>=limit)continue;
      c.save();c.beginPath();c.rect(leftEdge,0,frame.width,limit);c.clip();
    }
    if(item.subject?.pier){
      box(c,xx-w*.09,y-2,w*1.18,4,"#4d465c");
      box(c,xx-w*.09,y-2,w*1.18,1,"#b58274");
      for(let i=0;i<8;i++)box(c,xx+i*w/7,y+1,2,max(2,f*.36),"#37374d");
    }
    if((key==="lamp"||key==="busstop"||key==="sign")&&y<271){
      // Plinths hide subpixel cracks at the base of the post on a steep bank.
      box(c,u-f*.24,y-f*.11,max(1,f*.48),max(1,f*.21),"#635468");
    }
    if(!floating&&!clipped&&y<250) {
      c.globalAlpha=.33*fade;
      box(c,xx+rw*.02,y-2,Math.max(2,.9*rw),max(1,f*.19),"#111226");
    }
    c.globalAlpha=fade;
    const sprite=toned(image,mist,night);
    if((key==='lamp'||key==='wind')&&offset>0) {
      c.save();c.translate(xx+w,yy);c.scale(-1,1);c.drawImage(sprite,0,0,w,h);c.restore();
    } else c.drawImage(sprite,xx,yy,w,h);
    if(item.subject && !s.inside && mist<.95 && z<155 && w>=39 &&
      onWindshield(u,max(14,yy+h*.45)))visible=item.subject;
    if(key==="vending"&&s.night>.1){
      light(c,u,yy+h*.33,w*.91,h*.48,"#9ad2ff",fade*s.night*.44);
      light(c,u,y,w*1.24,h*.13,"#f88b6b",fade*s.night*.4);
    }
    if(item.car) {
      const beam=item.covered?1:max(night,s.rain,s.fog,s.snow*.75);
      vehicleLight(c,s,item,xx,yy,w,h,beam,fade*clamp(1-mist*.64));
    }
    if(key==='lamp'&&s.war<.45 && s.night>.25){
      const lx=u-(offset>0?1:-1)*rw*.33, ly=yy+rh*.11;
      light(c,lx,ly,2.5*f,2.3*f,"#ffb84c",fade*s.night*.8);
      light(c,lx,ly,4*f,.36*f,"#ff843b",fade*s.night*.48);
      c.globalAlpha=fade;box(c,lx-.2*f,ly,.5*f,.11*f+1,"#fff5be");
    }
    if(clipped)c.restore();
  }
  if(inPortal)c.restore();
  c.globalAlpha=1;
  return visible;
}

function tunnelStrip(c,cam,s,{z,end,m,front},clip) {
  const d=s.distance;
  const p=cam.project(max(.82,z)),far=cam.project(end+.015);
  c.save(); c.beginPath(); c.rect(leftEdge,0,frame.width,clip); c.clip();
  const ink=m%12?"#353142":"#3a3549";
  const nextY=p.y-p.f*5.6;
  const left=p.x-4.72*p.f,right=p.x+4.72*p.f;
  if(front&&z>0){hillside(c,s,p,shapes);portalFacade(c,p,p.f);}
  function wall(color,points) {
    c.fillStyle=color;c.beginPath();
    for(const [x,y] of points)c.lineTo(round(x),round(y));
    c.closePath();c.fill();
  }
  wall("#211e2b",[[left,nextY],[right,nextY],[far.x+4.72*far.f,far.y-5.6*far.f],[far.x-4.72*far.f,far.y-5.6*far.f]]);
  if(z<53&&m%6===0){
    const rib=cam.project(min(end,max(.82,z)+.14));
    for(const [q,color] of [[rib,"#464054"],[p,"#242333"]]){
      const y=q.y-5.6*q.f;
      box(c,q.x-4.72*q.f,y,9.44*q.f,max(1,q.f*.074),color);
    }
  }
  if(z<44)for(const k of [-3.7,-2.6,2.6,3.7]){
    wall("#121327",[[p.x+k*p.f,nextY],[p.x+(k+.12)*p.f,nextY],[far.x+(k+.12)*far.f,far.y-5.6*far.f],[far.x+k*far.f,far.y-5.6*far.f]]);
  }
  for(const side of [-1,1]){
    const u=p.x+4.72*p.f*side,v=far.x+4.72*far.f*side;
    const strip=(color,a,b)=>wall(color,[[u,p.y-a*p.f],[u,p.y-b*p.f],[v,far.y-b*far.f],[v,far.y-a*far.f]]);
    strip(ink,0,5.6);strip("#584959",.1,1.65);strip("#c6744e",1.12,1.24);
    if(m%12===0) {strip("#ffb152",4.47,4.86);strip("#ffeb9b",4.55,4.75);}
    if(z<52)cladding(c,p,far,side,m,d,max(.82,z),end);
  }
  c.restore();
}

export function drawLandscape(c,s) {
  animateLandmarks(shapes,s);
  const cam=camera(s);
  c.save();
  c.translate(windscreen+frame.inset,0);
  c.imageSmoothingEnabled=false;
  sky(c,s,cam.h,cam.pan);
  drawAtmosphere(c,s,cam.h,cam.pan);
  const gate=checkpointAt(s),items=roadside(s,gate);
  const portal=items.find(item=>item.front&&item.z>.82);
  if(portal) {
    const {x,y,f}=cam.project(portal.z);
    portal.opening=new Path2D();
    portal.opening.rect(round(x-4.72*f),round(y-5.6*f),round(9.44*f),round(5.6*f));
  }
  const piers=items.filter(i=>i.subject?.pier);
  const {floorClip,offshore}=drawGround(c,s,cam,portal,piers,gate);
  roadLighting(c,s,cam,items,floorClip);
  hazeLayer(c,s,cam,.85);
  const sight=drawObjects(c,s,cam,floorClip,piers.length?items.filter(i=>!i.subject?.pier):items,portal)||offshore;
  c.globalAlpha=clamp(.30*s.night+.10*s.rain+.22*s.war)*(1-s.shadeTunnel*.6);
  box(c,leftEdge,0,frame.width,270,"#080c2e");
  c.globalAlpha=1;
  weather(c,s,cam);
  c.restore();
  return sight;
}
export function drawView(c,s) {
  const sight=drawLandscape(c,s);
  c.save();c.translate(frame.inset,0);
  drawCockpit(c,s,shapes);
  c.restore();
  return sight;
}


// Distant haze sits behind the roadside objects. Their own distance tint
// supplies the middle layer. Only light scatter reaches the near glass.
function hazeLayer(c,s,cam,weight) {
  const mist=(s.fog*.84+s.dust*.7+s.snow*.29+s.rain*.2)*(1-s.shadeTunnel)*weight;
  if(mist>.01) {
    const col=tint(blendRGB(0xd5d9e6,0x515576,s.night),0xc88c54,s.dust/max(.01,s.dust+s.snow+s.rain+s.fog));
    for(let y=0;y<270;y+=3) {
      c.globalAlpha=mist*(.32+.68*ease(1-abs(y-cam.h)/92));
      box(c,leftEdge,y,frame.width,3,col);
    }
  }
  c.globalAlpha=1;
}

function weather(c,s,cam) {
  const outside=1-s.shadeTunnel;
  hazeLayer(c,s,cam,.19);
  if(!s.reducedMotion && s.storm>.3 && outside>.3 && s.time%13<.47){
    c.globalAlpha=outside*s.storm*.19*sin(s.time%13/.47*Math.PI);
    box(c,leftEdge,0,frame.width,236,"#e4e5ff");
    for(let k=0;k<7;k++)line(c,420+hash(k)*22,k*13,420+hash(k+1)*22,k*13+13,"#fff");
  }
  const petal=s.season==="spring",leaf=s.season==="autumn";
  const breeze=(petal||leaf)&&["forest","fields","mountain"].includes(s.area.kind)||(s.area.name==="bay"&&petal);
  c.globalAlpha=1;
  function flecks(count,level,seed,wind,color){
    if(level<.001||outside<.001)return;
    const t=(s.reducedMotion?0:s.time)+s.distance*.02;
    const amount=count*level*outside;
    for(let j=0;j<amount;j++){
      const i=j+seed,near=hash(i);
      const x=wrap(hash(31*i)*frame.width+t*(15+near*31+wind)+cam.pan,frame.width)+leftEdge;
      const y=wrap(hash(i*43)*265+t*(7+near*26),265)-20;
      c.globalAlpha=clamp(amount-j)*(.4+near*.47);
      box(c,x+8*sin(t*1.8+i),y,1+near*2,1+near*abs(cos(t*5+i)),color);
    }
  }
  flecks(362,s.snow,1,0,"#fbf7f3");
  flecks(220,s.dust,410,102,"#f3c592");
  if(breeze)flecks(39,clamp(1-s.snow-s.dust),750,0,leaf?"#e68044":"#ffc4c6");
  // Beads reappear only after a blade has passed through its elliptical arc.
  if(s.rain>.003){
    c.globalAlpha=.52*outside*ease(s.rain/.16);
    for(let i=1;i<222*s.rain;i++) {
      const x=hash(31*i)*frame.width+leftEdge,y=(hash(i*43)*270+s.time*(125+hash(i)*180))%270;
      const len=2+hash(i)*5;
      line(c,x,y,x-1+(x-320)*s.speed*.0001,y+len,"#c3d2ef");
    }
    c.globalAlpha=.52*(.18+.82*outside)*ease(s.rain/.15);
    for(let i=1;i<312*s.rain;i++) {
      const x=hash(i*713)*796-114, y=(hash(i*19)*244+s.time*(1+hash(i)*10))%244;
      if(!onWindshield(x,y) || wipeAge(s,x,y)<hash(i)*.83+.09)continue;
      box(c,x,y,2,3,"#242946");box(c,x,y,2,1,"#d8dff7");
    }
    // The defogger and fan clear the condensation along the bottom of the glass.
    c.globalAlpha=s.rain*(s.ac?.02:.21)*(1-s.fan/3);
    for(let i=0;i<4;i++)box(c,-91+i*3,182+i*11,714-i*8,40-i*11,"#bdc3db");
  }
  c.globalAlpha=1;
  if(s.spark>0&&!s.reducedMotion){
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
