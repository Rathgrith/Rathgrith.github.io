import { frame, leftEdge, rightEdge, windscreen } from "./frame.js";
import { animateLandmarks, makeObjects, vehicleLights, vehicleSprite, vehicleWidth } from "./objects.js";
import { drawCockpit } from "./cockpit.js";
import { carCenter, lens } from "./cabin.js";
import { drawAtmosphere } from "./atmosphere.js";
import { box, line, sky, shade, tint, color as blendRGB } from "./sky.js";
import { checkpointAt, pullout, pulloutWidth, mergeArrow, area, sectorAt, branchAt, priorRouteOpacity, plantingAt, canopyWeights, warAt, centre, incline, slope, height, tunnel, sectorStart, coastWidth, groundBlend, hash, clamp, ease, wrap, LENGTH } from "./road.js";

import { addRails, railSpan, addWires, wireSpan, toned, depthOrder } from "./layers.js";
import { windscreenWeather } from "./glass.js";
import { lanterns } from "./shopfront.js";
import { drawWaterfront } from "./waterfront.js";
import { drawStreetProp } from "./street-props.js";
import { drawFerris } from "./ferris.js";
import { isBuilding, building, landmarkDepth } from "./architecture.js";
import { portalFacade, hillside } from "./portal.js";
import { addBridge, bridgeSpan } from "./bridge.js";
import { encounters, drawEncounter, railwaySetback } from "./encounters.js";
import { drawCheckpoint } from "./checkpoint.js";
import { cladding, soffit } from "./tunnel-wall.js";
import { refineTraffic, vehicleArt } from "./coachwork.js";
import { refineFixtures } from "./fixtures.js";
import { drawRelief } from "./relief.js";
import { refineTrees, verges, vergeHeights } from "./verge.js";
import { drawSedan, isSedan } from "./sedan.js";
import { passingSide } from "./passing.js";
import { groundLight, reflectedLayer, finishReflections, sunshafts } from "./lighting.js";
import { terrain, snowLine } from "./terrain.js";
import { surface, roadLighting, contact } from "./surface.js";
import { light } from "./light.js";
import { seaPass, isCoast, headland } from "./sea.js";
import { shoreline } from "./shore.js";
import { coastalHills } from "./coastal-hills.js";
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
  sunflower:1.6};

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
  let waterLimit=rightEdge,shoreRight=leftEdge;
  const shore=new Path2D();
  shore.moveTo(leftEdge,270);
  const next=area(s,s.index+1).kind;
  const boundary=sectorStart(s.index+1)-s.distance;
  const beach=k=>k==="water"||k==="tropical";
  const past=s.distance-sectorStart(s.index),previous=area(s,s.index-1).kind;
  const landing=(a,b)=>!isCoast(b)&&isCoast(a)?-1:a==="bridge"&&beach(b)?1:0;
  const side=boundary<290?landing(s.area.kind,next):past<100?landing(previous,s.area.kind):0;
  const coastBottom=beach(s.area.kind)||beach(next)&&boundary<236?new Int16Array(frame.width):null;
  const verge=coastBottom||side<0?new Path2D():null;
  if(verge)verge.moveTo(leftEdge,270);
  const bridgeExit=s.area.kind==="bridge"&&next!=="bridge"&&boundary<236;
  const channel=bridgeExit?new Path2D():null;
  let channelLeft=rightEdge;
  if(channel)channel.moveTo(rightEdge,270);
  const d=s.distance, dark=max(s.night,s.shadeTunnel);

  const road=blendRGB(shade(s,0x686a78,0x655566,0x22243d,0x374057),0x151729,s.wet*.22);
  const shoulder=tint(road,0x10142a,.36);
  const soils={},tones={};
  function soil(kind) {
    if(soils[kind]!==undefined)return soils[kind];
    const dry=kind==="desert", urban=kind==="city", alpine=kind==="snow";
    const verge=dry?0xd39b69:urban?0x666377:alpine?0xdee5f2:blendRGB(0x739355,0xaf7448,s.seasonal.autumn);
    const ground=shade(s,verge,alpine?0xc69fb3:dry?0xd99050:urban?0x746277:0x927053,alpine?0x444d6c:0x26243f,0x4b5666);
    const frost=shade(s,0xdee5f2,0xc69fb3,0x444d6c,0x4b5666);
    const base=blendRGB(ground,frost,s.frost*(urban?.63:1));
    return soils[kind]=base;
  }
  // At most one boundary can be in view. Share the interpolated palette
  // across the many near scanlines that fall in the same fraction of it.
  function groundColor(kind,blend){
    const slot=blend?round(blend.t*80):kind;
    if(!tones[slot]){
      const base=blend?blendRGB(soil(blend.from),soil(blend.to),slot/80):soil(kind);
      tones[slot]=[tint(base,0x28243d,.13),tint(base,0xdfb681,.06)];
    }
    return tones[slot];
  }
  const lane=tint(0xffffff,0x8987a6,dark*.67), yellow=tint(0xffcb6e,0xec7441,dark*.52);
  const asphalt=[tint(road,0x171729,.045),tint(road,0xa9b9c9,.025)];
  const spans=[];
  const stripe=(x,u,y,n,col)=>{const a=round(x),b=round(u);box(c,a,y,max(1,b-a),n,col);};
  // Walk from the bumper to the horizon. The nearest rise owns its pixels
  // even if the floor behind it projects lower on screen. Remember that
  // skyline per metre so that buried sprite bases cannot show through it.
  const floorClip=new Int16Array(241);
  let bottom=270, recorded=0;
  for(let z=3.6;z<236;z+=min(2,z*z*.8/(F*1.34))){
    const metre=Math.ceil(z);
    if(metre>recorded) {
      floorClip.fill(bottom,recorded,metre);
      recorded=metre;
    }
    const at=z+d, {x,y,f}=cam.project(z), prev=round(y);
    if(prev>=bottom)continue;
    const n=bottom-prev, mark=floor(at/5)&1;
    bottom=prev;
    const ix=sectorAt(at), branch=branchAt(s,at);
    const kind=ix===s.index?s.area.kind:next, coast=isCoast(kind), bridge=kind==='bridge';
    const blend=groundBlend(s,at);
    const dirt=groundColor(kind,blend);
    const inside=tunnel(at);
    const left=x-3.55*f,right=x+3.55*f;
    const bay=pullout(s,at),width=bay?.width??0,edge=left-width*f;
    const gateGap=gate?gate.d-at:Infinity;
    const depot=ease((18-abs(gateGap))/7);
    const shoreEdge=coast&&!bridge?x-coastWidth(s,at,width,gate)*f:left;
    const bank=coast?max(leftEdge,round(bridge?left-1.98*f:shoreEdge)):leftEdge;
    if(verge){
      const limit=max(leftEdge,round(bridge?bank:left-(.86+max(width,depot*5.5))*f));
      verge.lineTo(limit,prev+n);verge.lineTo(limit,prev);
    }
    if(coastBottom&&bank>shoreRight)coastBottom.fill(prev+n,shoreRight-leftEdge,bank-leftEdge);
    shoreRight=max(shoreRight,bank);
    shore.lineTo(bank,prev+n);
    shore.lineTo(bank,prev);
    if(channel){
      const e=bridge?min(rightEdge,round(right+1.98*f)):rightEdge;
      channelLeft=min(channelLeft,e);
      channel.lineTo(e,prev+n);channel.lineTo(e,prev);
    }
    if(prev<=round(cam.h)+38)waterLimit=min(waterLimit,bank);
    if(!coast)box(c,leftEdge,prev,frame.width,n,dirt[mark]);
    else {
      if(!bridge)stripe(shoreEdge,rightEdge,prev,n,dirt[mark]);
      else {
        stripe(bank,right+1.98*f,prev,n,shoulder);
        for(const side of [-1,1]){
          const q=x+side*f*5.33;
          stripe(q-.075*f,q+.075*f,prev,n,"#767083");
          if(wrap(at,4)<.12)stripe(x+side*f*4.88-.51*f,x+side*f*4.88+.51*f,prev,n,"#24213a");
        }
      }
    }
    if(!bridge&&!inside)terrain(c,s,z,at,x,prev,n,f,edge,right,kind,bank,blend);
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
    if(width>0)stripe(edge,left,prev,n,asphalt[1-mark]);
    stripe(left,right,prev,n,inside?"#262534":asphalt[mark]);
    surface(c,s,at,z,x,prev,n,f,edge,right,kind,inside,branch,coast,blend);
    if(!inside)snowLine(c,s,z,at,x,prev,n,f,edge);
    if(width>0){
      stripe(edge+.04*f,edge+.16*f,prev,n,lane);
      if(width<2.45&&wrap(at,3)<.65){
        stripe(edge+.16*f,left,prev,n,shoulder);
      }
      const arrow=z<58&&mergeArrow(bay);
      if(arrow)stripe(x+arrow.left*f,x+arrow.right*f,prev,n,lane);
    }
    if(z<78)spans.push({x,f,y:prev,n,z,at,kind,inside,a:round(edge),b:round(right),bank,blend});
    if(inside){
      const glow=ease(1-abs(wrap(at+4.5,12)-6)/5.6);
      c.globalAlpha=glow*.24;
      stripe(left,right,prev,n,"#ff9447");
      for(const side of [-1,1]){
        const u=x+side*2.07*f;
        c.globalAlpha=glow*(.035+.08*hash(floor(at*13)));
        stripe(u-f*.84,u+f*.84,prev,n,"#ffda83");
      }
      c.globalAlpha=1;
    }
    if(bridge&&wrap(at-8,32)<.28){
      stripe(left,right,prev,n,"#252538");
      if(wrap(at-8,32)<.1)stripe(left,right,prev,n,"#847c79");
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
    // Match the receding road to the ground behind the last visible
    // trees. Otherwise its dark cut end shows through snow and sea mist.
    if(!bridge&&!inside&&z>58){
      const cover=max(s.frost*.72,s.snow,s.fog,s.dust*.72);
      const mist=ease((z-108)/123);
      c.globalAlpha=mist+(1-mist)*cover*ease((z-58)/93);
      stripe(edge-.74*f,right+.74*f,prev,n,dirt[mark]);
      c.globalAlpha=1;
    }
    if(inside&&portal)c.restore();
  }
  // A crest can hide or reveal hundreds of metres in a single pixel. The
  // last visible row must never decide the colour of the whole valley.
  // Sample the distant foothills at a fixed depth and continue the ocean
  // on the open side of the road, including both sides of a bridge.
  const horizon=round(cam.h)-2;
  if(bottom>horizon){
    const far=cam.project(236);
    const t=ease((236+48-boundary)/96);
    const land=side=>{
      const dry=k=>Number(side<0?!isCoast(k):k!=="bridge");
      return (1-t)*dry(s.area.kind)+t*dry(next);
    };
    const west=land(-1),east=land(1);
    const soilFar=blendRGB(soil(s.area.kind),soil(next),t);
    const dirt=[blendRGB(soilFar,0x28243d,.13),blendRGB(soilFar,0xdfb681,.06)];
    const mist=blendRGB(0xffdecb,0x433854,s.night);
    const shoreInk=tint(soilFar,0x252646,.49);
    const foam=tint(mist,0xbedde0,.3);
    for(let y=horizon;y<bottom;y+=2){
      const h=min(2,bottom-y);
      const col=tint(dirt[(y>>2)&1],mist,.66*(bottom-y)/(bottom-horizon));
      if(west===east){
        c.globalAlpha=east;
        if(east)box(c,leftEdge,y,frame.width,h,col);
        continue;
      }
      // The last headland tapers away from the driver. Leave open
      // water beyond a bridge instead of a vertical strip of soil.
      const row=bottom-y;
      const u=clamp(round(far.x-5.52*far.f+row*2.3+sin(row*.49)*5+sin(row*.22)*9),leftEdge,rightEdge);
      if(west>0){c.globalAlpha=west;box(c,leftEdge,y,u-leftEdge,h,col);}
      c.globalAlpha=east;box(c,u,y,rightEdge-u,h,col);
      c.globalAlpha=east-west;
      box(c,u-2,y,4,h,shoreInk);
      box(c,u-4,y,3,1,foam);
    }
    c.globalAlpha=1;
  }
  floorClip.fill(bottom,recorded);
  if(verge){
    verge.lineTo(rightEdge,bottom);verge.lineTo(rightEdge,0);verge.lineTo(leftEdge,0);
    verge.closePath();
  }
  if(side){
    const gap=boundary<290?boundary:-past;
    // The tree line belongs behind the first row of shoreline buildings.
    const y=floorClip[floor(clamp(gap+26,65,236))];
    c.save();
    if(side<0)c.clip(verge);
    c.beginPath();c.rect(leftEdge,0,frame.width,y);c.clip();
    coastalHills(c,s,cam,gap,gap>0?next:s.area.kind,side,y);
    c.restore();
  }
  // The road surface may rise above sea level. Clip *everything* offshore
  // to the same dry edge so a pier never stands on a lane or a pullout.
  shore.lineTo(rightEdge,bottom);
  shore.lineTo(rightEdge,0);shore.lineTo(leftEdge,0);
  shore.closePath();
  c.save();c.clip(shore);
  seaPass(c,s,cam,shapes,waterLimit);
  if(isCoast(s.area.kind)&&!isCoast(next)&&boundary<236){
    headland(c,s,cam,boundary,floorClip[floor(boundary)],bottom,shoreRight,next);
  }else if(portal&&isCoast(area(s,sectorAt(portal.m)).kind)){
    headland(c,s,cam,portal.z,floorClip[floor(portal.z)],bottom,shoreRight,area(s,sectorAt(portal.m)).kind,"portal");
  }
  c.restore();
  if(coastBottom){
    c.save();c.clip(verge);
    shoreline(c,s,cam,gate,floorClip,coastBottom);
    c.restore();
  }
  c.save();c.clip(shore);
  const offshore=drawObjects(c,s,cam,floorClip,piers,null);
  c.restore();
  if(channel){
    channel.lineTo(rightEdge,bottom);channel.closePath();
    c.save();c.clip(channel);
    headland(c,s,cam,boundary,floorClip[floor(boundary)],bottom,channelLeft,next,"bridge");
    c.restore();
  }
  return {floorClip,offshore,spans};
}

function roadside(s,gate) {
  const items=[], poles=[];
  const landmarks=subjects(s);
  const add=(key,d,offset,scale=1,opacity=1)=>{
    if(opacity<.001)return;
    offset=railwaySetback(s,d,offset);
    if(gate&&offset<0&&d>gate.d-22&&d<gate.d+17)return;
    // Keep the fork mouth and its shoulders clear on either route.
    const branch=branchAt(s,d);
    if(branch!==null&&abs(offset-branch)<(abs(offset)>7?7:3.8))return;
    if(d<=s.distance && key!=="pole" && !isBuilding(key))return;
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
    const overlook=offset<0&&landmarks.find(p=>d<=p.d+27&&d>=p.d-116);
    if(overlook){
      if(key==="tower")offset-=13;
      else if(["tree","pine","sakura","maple","snowpine","palm"].includes(key))offset-=16;
      else if(!key.startsWith("life")&&!(vergeHeights[key]<.8)&&!["lamp","pole","cone","grass","hydrangea","post"].includes(key))return;
    }
    const item={key,z:d-s.distance,offset,scale,d,opacity};
    // Trees set back behind a landmark belong behind both of its walls.
    if(overlook&&offset<overlook.offset-2&&d>=overlook.d-18){
      item.sortZ=max(item.z,overlook.d-s.distance+landmarkDepth(overlook.key)+.1);
    }
    if(key==="pole")poles.push(item);
    if(key!=="pole"||item.z>0&&item.z<232)items.push(item);
  };
  const changing=s.seasonFade||s.snowPack>0&&s.snowPack<1;
  const first=floor(s.distance/8)+1;
  for(let i=first-4;i<first+33;i++){
    const d=i*8;
    if(tunnel(d))continue;
    const region=area(s,sectorAt(d)), kind=region.kind;
    // A visible wire can join poles outside both ends of the sprite list.
    if(wrap(i,4)===1&&kind!=="city"&&kind!=="bridge")add("pole",d,5.1);
    if(i<first-2||i>=first+30)continue;
    const coastal=kind==='water'||kind==='tropical'||kind==='bridge';
    const forest=kind==='forest'||kind==='mountain'||kind==='snow';
    const urban=kind==='city';
    const war=warAt(s,d)>hash(i+5);
    const season=plantingAt(s,d);
    const frosty=season==="winter";
    const blossom=season==='spring'?'sakura':season==='autumn'?'maple':'tree';
    const evergreen=kind==='tropical'?'palm':kind==='desert'?'cactus':null;
    const coats=changing?canopyWeights(s,d):null;
    function plant(offset,scale,fixed=evergreen){
      if(!coats)return add(frosty?"snowpine":fixed||blossom,d,offset,scale);
      if(fixed)add(fixed,d,offset,scale,1-coats.winter);
      else{
        add("sakura",d,offset,scale,coats.spring);
        add("tree",d,offset,scale,coats.summer);
        add("maple",d,offset,scale,coats.autumn);
      }
      add("snowpine",d,offset,scale,coats.winter);
    }
    if(kind==='bridge'){
      if(wrap(i,3)===0)for(const side of [-1,1])add('lamp',d,side*4.46);
      continue;
    }
    const bus=coastal&&wrap(i,11)===6;
    const sign=abs(i)>5&&wrap(i,13)===4&&!bus;
    if(urban&&!war&&wrap(i,region.name==="town"?6:12)===0)add("lanterns",d,0);
    if(bus)add('busstop',d,-5.0);
    if(abs(i)>2 && wrap(i,4)===2 && !urban && !forest && !war && !bus && !sign)add('lamp',d,coastal?-4.96:-5.7);
    if(sign)add('sign',d,-5.12);
    if(!urban&&wrap(i,20)===0)add(war?'sandbags':'vending',d,5.45);
    if(wrap(i,27)===11&&!urban&&wrap(i,4)!==1)add('crossing',d,5.6);
    for(const side of [-1,1]) {
      const q=hash(i*620+side), j=hash(i+side*27);
      if(war && wrap(i,3)===1)add(i%2?'sandbags':'cone',d,4.12*side);
      if(side===-1&&coastal){
        // Low stands on broad, dry shelves. Check the complete footprint
        // on both sides of each plant, including the roots on a bend.
        if(!pulloutWidth(s,d)&&branchAt(s,d)===null&&!tunnel(d-55)&&!tunnel(d+55)
          &&!landmarks.some(p=>d<=p.d+27&&d>=p.d-116)){
          const width=min(coastWidth(s,d-4,0),coastWidth(s,d,0),coastWidth(s,d+4,0));
          if(width>14){
            const x=-min(width-4,12+17*q);
            if(j>.56)plant(x,.34+.25*q,evergreen||"pine");
            const snow=coats?.winter??Number(frosty);
            const stones=kind==="tropical"?"sagebrush":j<.36?"scree":q<.4?"sedge":"meadow";
            add(stones,d,x+2,1.1+q*.78,.94*(1-snow));
            add("snowdrift",d,x+2,1.15+q,snow);
          }
        }
        continue;
      }
      if(war && q>.44) {
        add(wrap(i,3)===0?'bunker':'ruin',d,(10+q*9)*side);
        continue;
      }
      if(urban){
        add('tower',d,(16.2+q*7)*side,.73+q*.90);
        if(wrap(i,3)===1)add(q<.53?'shop':'house',d,7.6*side);
        if(!war&&!sign&&wrap(i,3)===2)cityCorner(i,side,season,frosty,add,coats);
        if(wrap(i,3)===0)add('lamp',d,5.7*side);
      } else if(kind==='fields'||kind==='desert'){
        if(wrap(i,5)===0)add('wind',d,(23+j*55)*side,.76+q*.66);
        if(j>.64)plant((9+q*10)*side,.7+j*.45);
        if(wrap(i,17)===1)add('house',d,(14+q*6)*side);
      } else {
        // The shrine approach occupies both rows of the usual tree line.
        if(wrap(i,21)===5 && kind!=='snow' && kind!=='tropical'){
          if(!tunnel(d+9))add('shrine',d+9,13*side);
          add('torii',d,8.2*side,.93);
        }else{
          const fixed=forest&&q>.46?'pine':evergreen;
          if(forest||j>.51)plant((12+q*9)*side,1.04+q*.6,fixed);
          if(forest||wrap(i,3)===2)plant((7.1+q*2.1)*side,.84+j*.27,fixed);
          else if(wrap(i,3)===1)add(wrap(i,9)===1?'shop':'house',d,(10+q*5)*side);
        }
      }
      if(!urban&&kind!=="desert") {
        const at=(4.9+q)*side;
        const sunflowers=kind==="fields"?(coats?.summer??Number(season==="summer")):0;
        if(sunflowers)add("sunflower",d,at,1,sunflowers);
        add(j<.36?"hydrangea":"grass",d,at,1,1-(coats?.winter??Number(frosty))-sunflowers);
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
    const z=subject.d-s.distance;
    if(z>232)continue;
    // Paint the long gallery before pedestrians and poles along its frontage.
    const sortZ=z+landmarkDepth(subject.key);
    items.push({key:subject.key,subject,d:subject.d,z,sortZ,offset:subject.offset,width:subject.width});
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
  addBridge(s,items);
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
    if(z>232)continue;
    item.covered=tunnel(s.distance+z);
    const mist=(max(0,z)*(item.covered?1:haze)/254)**1.32;
    const fade=(item.opacity??1)*(1-ease((z-196)/36))*(item.covered?1:1-ease((mist-.69)/.58));
    if(key==="ferris"){
      visible=drawFerris(c,s,cam,item,mist,night,fade)||visible;
      continue;
    }
    if(key==="harbor"||key==="waterwheel"){
      const limit=item.subject.pier?270:floorClip[max(0,floor(z))];
      visible=drawWaterfront(c,s,cam,item,mist,night,fade,limit)||visible;
      continue;
    }
    if(drawStreetProp(c,s,cam,item,shapes,mist,night,fade,floorClip[max(0,floor(z))]))continue;
    if(z<1.95&&!item.car&&!isBuilding(key))continue;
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
      const seen=building(c,s,cam,item,mist,night,floorClip[max(0,floor(z))],shapes[key]);
      if(seen)visible=item.subject;
      continue;
    }
    const {x,y,f}=cam.project(max(z,1.95)),u=x+offset*f;
    if(fade<.01)continue;
    c.globalAlpha=fade;
    const scaleAtEye=item.car?f:projectedScale(z,u,f);
    if(key==="lanterns"){
      lanterns(c,s,x,y,f,fade*clamp(1-mist));
      continue;
    }
    if(key==="cable"){
      bridgeSpan(c,s,cam,item,floorClip[floor(z)],fade*clamp(1-mist*.9),night);
      continue;
    }
    const image=item.car?vehicleArt(shapes,key,item.car):shapes[key];
    if(!image)continue;
    if(isSedan(item.car)){
      const limit=floorClip[floor(z)],clip=z>0&&limit<y;
      if(clip){c.save();c.beginPath();c.rect(leftEdge,0,frame.width,limit);c.clip();}
      const face=drawSedan(c,s,cam,item,image,mist,night);
      if(face){
        const beam=item.covered?1:max(night,s.rain,s.fog,s.snow*.75);
        vehicleLight(c,s,item,face.x,face.y,face.w,face.h,beam,fade*clamp(1-mist*.64));
      }
      if(clip)c.restore();
      continue;
    }
    const rh=item.width?item.width*scaleAtEye*image.height/image.width:sizes[key]*scaleAtEye*scale;
    const rw=rh*image.width/image.height;
    const w=max(1,round(rw)), h=max(1,round(rh)),xx=round(u-w/2),yy=round(y)-h;
    if(item.car){
      passingSide(c,s,cam,item,xx,yy,w,h,mist,night);
      if(z<1.95)continue;
    }
    if(xx+w<leftEdge||xx>rightEdge)continue;
    const limit=floorClip[floor(z)], clipped=limit<yy+h;
    if(clipped){
      if(yy>=limit)continue;
      c.save();c.beginPath();c.rect(leftEdge,0,frame.width,limit);c.clip();
    }
    if(!clipped&&y<250) {
      const actor=item.car||key.startsWith("life");
      contact(c,u,y,rw*(item.car?.68:actor?.55:.45),max(1,f*(actor?.14:.09)),fade*(actor?.79:.54));
    }
    c.globalAlpha=fade;
    if(drawRelief(c,cam,item,image,rh/scaleAtEye,mist,night)){
      if(clipped)c.restore();
      continue;
    }
    c.drawImage(toned(image,mist,night),xx,yy,w,h);
    if(item.car) {
      const beam=item.covered?1:max(night,s.rain,s.fog,s.snow*.75);
      vehicleLight(c,s,item,xx,yy,w,h,beam,fade*clamp(1-mist*.64));
    }
    if(clipped)c.restore();
  }
  if(inPortal)c.restore();
  c.globalAlpha=1;
  return visible;
}

function tunnelStrip(c,cam,s,item,clip) {
  const {z,end,m,front}=item;
  const d=s.distance;
  const p=cam.project(max(.82,z)),far=cam.project(end+.015);
  c.save(); c.beginPath(); c.rect(leftEdge,0,frame.width,clip); c.clip();
  const ink=m%12?"#353142":"#3a3549";
  const nextY=p.y-p.f*5.6;
  const left=p.x-4.72*p.f,right=p.x+4.72*p.f;
  if(front&&z>0){
    c.globalAlpha=ease((236-z)/36);
    hillside(c,s,p,shapes);portalFacade(c,p,p.f);
    c.globalAlpha=1;
  }
  function wall(color,points) {
    c.fillStyle=color;c.beginPath();
    for(const [x,y] of points)c.lineTo(round(x),round(y));
    c.closePath();c.fill();
  }
  wall("#211e2b",[[left,nextY],[right,nextY],[far.x+4.72*far.f,far.y-5.6*far.f],[far.x-4.72*far.f,far.y-5.6*far.f]]);
  if(!tunnel(d+end+.001)&&s.shadeTunnel>.01){
    // Adapt to the sunlit exit, leaving interior cars in silhouette.
    const power=(1-s.night*.82)*(1-s.storm*.35)*s.shadeTunnel;
    light(c,far.x,far.y-2*far.f,8*far.f,4.7*far.f,"#ffedd1",power*.68);
    light(c,far.x,far.y-1.5*far.f,17*far.f,8*far.f,"#9dcfff",power*.26);
  }
  soffit(c,cam,s,item,p,far,wall);
  for(const side of [-1,1]){
    const u=p.x+4.72*p.f*side,v=far.x+4.72*far.f*side;
    const strip=(color,a,b)=>wall(color,[[u,p.y-a*p.f],[u,p.y-b*p.f],[v,far.y-b*far.f],[v,far.y-a*far.f]]);
    strip(ink,0,5.6);strip("#584959",.1,1.65);strip("#c6744e",1.12,1.24);
    if(m%12===0) {strip("#ffb152",4.47,4.86);strip("#ffeb9b",4.55,4.75);}
    if(z<52)cladding(c,p,far,side,m,d,max(.82,z),end);
  }
  c.restore();
}

function landscape(c,s,behindGlass) {
  const cam=camera(s);
  c.save();
  c.translate(windscreen+frame.inset,0);
  c.imageSmoothingEnabled=false;
  const sun=sky(c,s,cam.h,cam.pan);
  drawAtmosphere(c,s,cam.h,cam.pan);
  const gate=checkpointAt(s),items=roadside(s,gate);
  const portal=items.find(item=>item.front&&item.z>.82);
  if(portal) {
    const {x,y,f}=cam.project(portal.z);
    portal.opening=new Path2D();
    portal.opening.rect(round(x-4.72*f),round(y-5.6*f),round(9.44*f),round(5.6*f));
  }
  const piers=items.filter(i=>i.subject?.pier);
  const {floorClip,offshore,spans}=drawGround(c,s,cam,portal,piers,gate);
  groundLight(c,s,spans,sun);
  roadLighting(c,s,cam,items,floorClip,shapes,sun);
  hazeLayer(c,s,cam,.85);
  const wet=s.wet*(1-s.frost*.8)*(1-s.shadeTunnel);
  const ink=wet>.015?reflectedLayer():c;
  const sight=drawObjects(ink,s,cam,floorClip,piers.length?items.filter(i=>!i.subject?.pier):items,portal)||offshore;
  if(ink!==c)finishReflections(c,s,cam,spans,ink,wet);
  c.globalAlpha=clamp(.235*s.night+.064*s.rain+.22*s.war)*(1-s.shadeTunnel*.6);
  box(c,leftEdge,0,frame.width,270,"#080c2e");
  c.globalAlpha=1;
  sunshafts(c,s,cam,sun);
  weather(c,s,cam,behindGlass);
  c.restore();
  return sight;
}

// A last-second signal can put the opposite hillside in the side window.
// Reproject the previous fork from the moving camera only during the
// change. The cabin and the journal always use the chosen route.
let forkView;
export function drawLandscape(c,s,{behindGlass=true}={}) {
  animateLandmarks(shapes,s);
  const sight=landscape(c,s,behindGlass);
  const alpha=priorRouteOpacity(s);
  if(alpha>0){
    if(!forkView){
      const sheet=document.createElement("canvas");
      sheet.width=frame.width;sheet.height=270;
      forkView=sheet.getContext("2d");
    }
    const {index}=s.forkFade;
    const prev={...s,forks:{...s.forks,[index]:-s.forks[index]}};
    if(prev.index===index)prev.area=area(prev,index);
    landscape(forkView,prev,behindGlass);
    c.save();c.globalAlpha=alpha;c.drawImage(forkView.canvas,0,0);c.restore();
  }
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

function weather(c,s,cam,behindGlass) {
  const outside=1-s.shadeTunnel;
  hazeLayer(c,s,cam,.19);
  if(!s.reducedMotion && s.storm>.3 && outside>.3 && s.time%13<.47){
    c.globalAlpha=outside*s.storm*.19*sin(s.time%13/.47*Math.PI);
    box(c,leftEdge,0,frame.width,236,"#e4e5ff");
    for(let k=0;k<7;k++)line(c,420+hash(k)*22,k*13,420+hash(k+1)*22,k*13+13,"#fff");
  }
  const leafy=region=>["forest","fields","mountain"].includes(region.kind);
  const next=area(s,s.index+1),approach=ease((s.distance-sectorStart(s.index+1)+80)/80);
  const breeze=(region,petals)=>Number(leafy(region)||(petals&&region.name==="bay"));
  const weight=petals=>((1-approach)*breeze(s.area,petals)+approach*breeze(next,petals))*clamp(1-s.snow-s.dust-s.frost);
  c.globalAlpha=1;
  // Drift follows time. Depth follows metres travelled, so snow hangs in
  // the air at a stop and fans out from the road as the car accelerates.
  const t=s.reducedMotion?0:s.time,travel=s.reducedMotion?0:s.distance;
  function flecks(count,level,seed,wind,color,foliage=false,leaf=false){
    if(level<.001||outside<.001)return;
    const amount=count*level*outside;
    for(let j=0;j<amount;j++){
      const i=j+seed,weight=hash(i);
      const phase=wrap(hash(157*i)+travel/(44+weight*39),1);
      const scale=.82+.83*phase*phase;
      const sway=sin(t*(1.2+weight)+i);
      const x0=wrap(hash(31*i)*frame.width+t*(8+weight*23+wind),frame.width)+leftEdge;
      const y0=wrap(hash(i*43)*300+t*(8+weight*24),300)-26;
      const x=vanishing+cam.pan+(x0-vanishing)*scale+sway*(foliage?14:6);
      const y=cam.h+(y0-cam.h)*scale+(foliage?4*sin(t*2+i):0);
      if(x<leftEdge-6||x>rightEdge+6||y>258||y< -5)continue;
      const near=phase*phase;
      const fade=ease(min(phase,1-phase)*12);
      c.globalAlpha=clamp(amount-j)*fade*(.38+near*.5);
      const turn=cos(t*(3+weight*2)+i);
      if(foliage&&phase>.38){
        const dx=turn<0?-1:1;
        box(c,x,y+1,2+near,1,leaf?"#a94237":"#db7799");
        box(c,x+dx,y,1+near*3,1+abs(turn),color);
        box(c,x+dx*2,y-1,1+near,1,leaf?"#ffca65":"#fff1ed");
      }else{
        const w=1+near*(1.4+weight);
        box(c,x,y,w,1+near*abs(turn),color);
        if(near>.58&&!wind)box(c,x+1,y-1,1,3,color);
      }
    }
  }
  flecks(435,s.snow,1,0,"#fbf7f3");
  flecks(240,s.dust,410,102,"#f3c592");
  flecks(51,s.seasonal.spring*weight(true),750,0,"#ffc4c6",true);
  flecks(51,s.seasonal.autumn*weight(false),850,0,"#e68044",true,true);
  windscreenWeather(c,s,cam,behindGlass);
  if(behindGlass&&s.spark>0&&!s.reducedMotion){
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
