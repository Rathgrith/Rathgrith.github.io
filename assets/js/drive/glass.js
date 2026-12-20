// Precipitation in front of the car and water attached to its glass have
// different coordinate systems. Only the latter responds to the wipers.
import {stagedTexture} from "./preload.js";
import {frame,leftEdge,windscreen} from "./frame.js";
import {hash,ease,clamp,wrap} from "./road.js";
import {box,line} from "./sky.js";
import {lens} from "./cabin.js";
import {onWindshield,wipeAge,bladePositions} from "./wipers.js";

const {sin,cos,abs,min,max,floor,round}=Math;
const left=-342,width=1047,height=226;
function pane(){
  const img=document.createElement("canvas");
  img.width=width;img.height=height;
  return img.getContext("2d");
}

const getGlass=stagedTexture(function*(){
  const fog=pane(),frost=pane(),tracks=pane();
  const film=fog.createImageData(width,height),ice=frost.createImageData(width,height);
  const mask=tracks.createImageData(width,height);
  const cycling={wiperMode:1,wipe:0};
  const [a,b]=bladePositions(0);
  for(let y=0;y<height;y++){
    if(y&&y%8===0)yield;
    let x0=left,x1=left+width-1;
    while(x0<x1&&!onWindshield(x0,y))x0++;
    while(x0<x1&&!onWindshield(x1,y))x1--;
    for(let x=x0;x<x1;x++){
      const k=((x-left)+y*width)*4;
      const band=hash(floor(x/7)*813+floor(y/9)*137);
      const grain=hash(k+849);
      const edge=min(x-x0,x1-x,221-y*.98,y+9);
      const vent=31*ease(1-abs(x-472)/182)+17*ease(1-abs(x-133)/149);
      const drift=sin(x*.051+sin(y*.11))*2+sin(x*.017)*3+grain*4+band*1.6;
      const cleared=Number.isFinite(wipeAge(cycling,x,y));
      const frostLine=(cleared?5:17)+drift*1.4+sin(y*.03)*5;
      const mist=max(.81*ease((49+drift-edge)/63),ease((y-150-vent+drift)/72));
      film.data[k]=191;film.data[k+1]=210;film.data[k+2]=227;
      film.data[k+3]=min(211,round(mist*(136+grain*45+band*29)));
      if(edge<frostLine){
        const alpha=ease((frostLine-edge)/24);
        ice.data[k]=197+grain*51;ice.data[k+1]=218+grain*32;ice.data[k+2]=255;
        ice.data[k+3]=alpha*(142+grain*113);
      }
      // Thin rings lie on the blade's exact elliptical locus. This layer
      // only catches a small amount of light at a grazing angle.
      if(!cleared)continue;
      const dx=(x<270?a:b).pivot[0]-x-windscreen;
      const r=round(Math.hypot(dx,(222-y)/.64));
      mask.data[k]=173;mask.data[k+1]=201;mask.data[k+2]=219;
      mask.data[k+3]=hash(r*361)>.92?35:hash(r*751)*12;
    }
  }
  fog.putImageData(film,0,0);frost.putImageData(ice,0,0);tracks.putImageData(mask,0,0);
  return {fog:fog.canvas,frost:frost.canvas,tracks:tracks.canvas};
});

// Three distinct droplet silhouettes. Dark upper meniscus, refracted sky
// along the bottom, tiny highlights picked up from street and tunnel lamps.
function water(size,warm){
  const bead=document.createElement("canvas");
  const w=bead.width=[2,4,6][size],h=bead.height=[3,5,9][size];
  const p=bead.getContext("2d");
  const ink=warm?"#ffd39a":"#edfeff";
  if(size===0){
    box(p,0,0,2,3,"#080e26a0");box(p,1,0,1,1,ink);box(p,0,2,1,1,"#abc3d6");
  }else{
    const y=h-w;
    box(p,1,y,w-2,w,"#0b132cbd");box(p,0,y+1,w,w-2,"#1a234577");
    box(p,1,y+1,w-2,w-2,"#4c6b935e");box(p,1,h-2,w-2,1,ink);
    box(p,w-2,y,1,1,ink);box(p,0,h-3,1,1,"#a1b5e0a0");
    box(p,w-3,0,1,y,"#b5d4f59a");
  }
  return bead;
}
const drops=[false,true].map(warm=>[0,1,2].map(size=>water(size,warm)));

function beads(c,s,t,outside){
  const rain=s.rain;
  if(rain<.003)return;
  const flow=min(1,s.speed/88),count=714*rain;
  const alpha=(.29+.71*outside)*ease(rain/.28);
  const warm=s.shadeTunnel>.56||s.night>.4;
  for(let i=1;i<count;i++){
    const size=i%19===0?2:i%4===0?1:0;
    const v=size===2?7+hash(5*i)*13:size===1?1+hash(i)*5:hash(i)*1.3;
    const x0=leftEdge+hash(i*713)*(left+width-leftEdge);
    const y=wrap(hash(i*19)*222+t*v+sin(t*1.5+i)*size,222);
    const x=x0+sin(t*v*.16+i)*size*.67;
    if(!onWindshield(x,y))continue;
    const age=wipeAge(s,x,y),lag=.062+hash(i*351)*(.61+.24*size);
    if(age<=lag)continue;
    const a=alpha*ease((age-lag)/.12)*(.32+hash(i*29)*.54);
    const sprite=drops[+(warm&&i%3===0)][size];
    if(size===2){
      c.globalAlpha=a*.28;
      line(c,x+flow*3*(x-295)/310,y-10-v*.48,x,y-4,"#ade2ff");
    }
    c.globalAlpha=clamp(a*(1.1-.22*size));
    c.drawImage(sprite,round(x-sprite.width/2),round(y-sprite.height/2));
  }
  if(s.wiper>.01){
    for(const {tip,foot} of bladePositions(s.wiper)){
      const sign=s.wipe>.5?1:-1;
      const dx=tip[0]-foot[0],dy=tip[1]-foot[1];
      const length=Math.hypot(dx,dy);
      const u=tip[0]-windscreen-sign*dy/length*3,v=tip[1]+sign*dx/length*3;
      c.globalAlpha=alpha*.34;
      line(c,u,v,u-dx,v-dy,"#edeef4");
      c.globalAlpha=alpha*.64;
      for(let i=0;i<32;i++){
        const f=hash(i*379);
        box(c,u-dx*f,v-dy*f,i%3?1:2,2,"#d1edff");
      }
    }
  }
}

export function windscreenWeather(c,s,cam,behindGlass){
  const outside=1-s.shadeTunnel;
  const t=s.reducedMotion?0:s.time;
  const speed=clamp(s.speed/110);
  if(s.rain>.003&&outside>.001){
    const amount=(225+s.storm*175)*s.rain;
    // Backlit curtains first, then the short, brighter foreground streaks.
    for(let i=1;i<amount;i++){
      const near=hash(i*89),v=130+near*230;
      const y=wrap(hash(i*43)*280+t*v,280)-10;
      const x=wrap(hash(i*31)*frame.width+t*(4+s.storm*48)*near,frame.width)+leftEdge;
      const dx=(x-(lens.x-windscreen))*speed*.012+s.storm*1.7;
      const len=(2+near*7)*(1+speed*(y-cam.h)*.002);
      c.globalAlpha=outside*ease(s.rain/.21)*(.1+near*.36);
      line(c,x,y,x+dx,y+len,near>.81?"#e9f9ff":"#b5c9ed");
    }
  }
  if(!behindGlass||max(s.rain,s.snow,s.frost)<.003){c.globalAlpha=1;return;}
  const glass=getGlass();
  const mist=clamp(s.rain*.54+s.frost*.27+s.snow*.3)*(s.ac?.12:1)*(1-s.fan/3);
  if(mist>.005){
    c.globalAlpha=mist;
    c.drawImage(glass.fog,left,0);
  }
  if(s.frost>.005){
    c.globalAlpha=s.frost*(.43+.48*s.snow)*(s.ac?.42:1)*(.97-.5*s.night);
    c.drawImage(glass.frost,left,0);
  }
  if((s.wipe||s.wiperMode!==2)&&s.rain>.1){
    c.globalAlpha=s.rain*.63;
    c.drawImage(glass.tracks,left,0);
  }
  beads(c,s,t,outside);
  c.globalAlpha=1;
}
