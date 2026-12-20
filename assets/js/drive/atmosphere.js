// Distant effects are sampled from the route and clock. A paused view stays
// perfectly still, and resetting the drive does not leave any particles alive.
import {ease, hash} from "./road.js";
import {leftEdge, rightEdge} from "./frame.js";
import {box, line, horizonWeights} from "./sky.js";

const {sin,cos,PI,round}=Math;
const tau=2*PI;

function bird(c,x,y,w,phase,ink) {
  const lift=sin(phase)*w*.72;
  for(const side of [-1,1]) {
    const elbow=x+side*w*.5,top=y-1-lift*.5;
    line(c,x,y,elbow,top,ink);
    line(c,elbow,top,x+side*w,y-lift,ink);
  }
  box(c,x-1,y,2,1,ink);
}

function flock(c,s,h,pan,alpha) {
  // Let the trailing birds clear the side windows even at full steering lock.
  const t=s.time, cycle=48, flight=(t+23)%cycle;
  const dir=Math.floor((t+23)/cycle)%2===0?1:-1;
  c.globalAlpha=alpha*(1-s.night*.92)*.84;
  for(let i=0;i<7;i++) {
    const rank=Math.ceil(i/2);
    const x=320+dir*((flight-cycle/2)*33-rank*14)+pan*.4+sin(t*.8+i)*3;
    const y=h-67+sin(t*.35)*9+rank*(i%2?-7:6)+cos(t+i)*2;
    if(x>leftEdge-5&&x<rightEdge+5)bird(c,x,y,3+hash(i),t*6.2+i*2,"#413348");
  }
  // A toot of the horn sends a closer flock up from the shoulder.
  if(s.birds>0) {
    const age=4-s.birds;
    for(let i=0;i<9;i++) {
      const f=age-hash(78+i)*.42;
      if(f<0)continue;
      const side=hash(i*3+8)>.5?1:-1;
      const x=320+side*(92+hash(61+i)*56+f*(47+31*hash(103+i)))+pan*.8;
      const y=h+9-f*(26+17*hash(i+20))-12*(1-Math.exp(-2*f))+2*sin(f*6);
      if(x<leftEdge-10||x>rightEdge+10||y<-10)continue;
      c.globalAlpha=alpha*ease(f*4)*ease(s.birds*1.8);
      bird(c,x,y,5+f,12*f+i,"#191928");
    }
  }
}

function meteor(c,s,pan,alpha) {
  const t=(s.time+9)%22;
  if(t>1.5)return;
  const x=163+hash(Math.floor((s.time+9)/22)+42)*430+pan*.24-t*66;
  const y=3+36*t;
  for(let i=0;i<15;i++) {
    c.globalAlpha=alpha*ease(t*4)*ease((1.5-t)*2)*(1-i/15);
    box(c,x+2*i,y-i,2,i===0?2:1,i<5?"#fff7ce":"#a2d3ff");
  }
}

// A festival volley. The rocket slows on ascent and the stars fall in
// parabolic arcs. No full-screen flashes, even when several shells overlap.
function festival(c,s,h,pan,alpha) {
  const period=21;
  const phase=(s.time+2)%period;
  if(phase>8)return;
  const seed=Math.floor((s.time+2)/period)*17+6;
  const colors=["#ff9278","#9ce9dc","#e1b2ff","#ffda86"];
  const center=hash(seed+46)>.5?458:172;
  for(let i=0;i<4;i++) {
    const t=phase-i*1.28;
    if(t<0||t>3)continue;
    const x=center+pan*.46+(hash(seed+i)-.5)*155,y=h-(65+hash(seed+10*i)*27);
    if(t<.94) {
      const a=h-6-(h-y-6)*ease(t/.94);
      c.globalAlpha=alpha*.7;
      box(c,x,a,1,3,"#ffd696");
      c.globalAlpha=alpha*.25;
      box(c,x,a+2,1,7,"#f49587");
      continue;
    }
    const age=t-.94, tint=colors[(i+seed)%4];
    for(let j=0;j<34;j++) {
      const angle=tau*j/34, force=22+hash(63*j+seed)*9;
      const v=j%3?force:force*.52;
      for(let trail=0;trail<3;trail++) {
        const u=age-.058*trail;
        if(u<0)continue;
        c.globalAlpha=alpha*ease(.4+u*7)*ease((2.04-u)*.85)*(1-trail*.36);
        const r=(1-Math.exp(-2.9*u))*v;
        box(c,x+cos(angle)*r+2*u,y+sin(angle)*r+u*u*8,1,1+Number(u>.86),j%3?tint:"#fff1b5");
      }
    }
  }
}

function searchlight(c,x,y,angle,alpha) {
  // Each pair of scan lines grows a little wider and dimmer in the haze.
  c.fillStyle="#ffdfae";
  for(let i=0;i<y;i+=2) {
    const w=i*.084+1;
    c.globalAlpha=alpha*(1-i/y)*.19;
    c.fillRect(round(x+i*angle-w),round(y-i),round(2*w),2);
  }
}

// A column is a chain of stepped puffs. Each billow has a lit lower edge
// and a windward shadow. Shading fades out near the cloud deck.
function smoke(c,x,y,t,seed,alpha) {
  const height=46+hash(seed+89)*54;
  const wind=height*.36;
  const cycle=t*.075;
  for(let j=0;j<17;j++) {
    const f=(j/17+cycle)%1;
    const k=seed+j+Math.floor(j/17+cycle)*73;
    const r=3+f*15*(.7+hash(k+6)*.6);
    const cx=x+f*f*wind+sin(f*7+t*.5+seed)*f*7+r*(hash(k)-.5);
    const cy=y-height*f;
    const a=alpha*ease(f*11)*ease((1-f)*1.6);
    c.globalAlpha=a*.47;
    const left=hash(k+81)>.5?1:-1;
    box(c,cx-r*.5,cy-r*.82,r*1.02,r*1.62,"#534557");
    box(c,cx-r*.78,cy-r*.63,r*1.52,r*1.23,"#463a4c");
    box(c,cx-r,cy-r*.4,r*1.98,r*.79,"#413746");
    box(c,cx-r*.32+left*r*.52,cy-r*.55,r*.66,r*.7,"#443645");
    box(c,cx-r*.24+left*r*.25,cy-r*.93,r*.5,r*.64,"#484051");
    c.globalAlpha=a*.32;
    box(c,cx-r*.7,cy+r*.2,r*1.07,r*.38,f<.18?"#b66552":"#7a5961");
  }
  // A low glow at the foot of the column, then a single floating flare.
  const age=(t+hash(seed+12)*18)%18;
  const heat=.35+sin(t*1.85+seed)*.06+ease(1-Math.abs(age-1.6)/1.55)*.55;
  for(let i=4;i>0;i--) {
    c.globalAlpha=alpha*heat*(1-i*.2);
    box(c,x-4*i,y-2*i,8*i,2*i,"#eb7444");
  }
  if(age<1||age>7)return;
  const f=(age-1)/6, light=alpha*ease(f*6)*ease((1-f)*3);
  const u=x+sin(f*4)*14+f*24,v=y-(f*2.7-2*f*f)*75;
  for(let i=1;i<11;i++) {
    const a=f-i*.008;
    if(a<=0)break;
    c.globalAlpha=light*(1-i/11)*.57;
    box(c,x+sin(a*4)*14+a*24,y-(a*2.7-2*a*a)*75,1,2,"#ff9670");
  }
  c.globalAlpha=light*.22;box(c,u-3,v-1,7,3,"#ff8447");
  c.globalAlpha=light;box(c,u,v,2,2,"#ffd3a1");
}

function squadron(c,s,h,pan,alpha) {
  const cycle=32,t=(s.time+13.5)%cycle;
  const batch=Math.floor((s.time+13.5)/cycle),dir=batch%2?1:-1;
  const lead=320+pan*.46+dir*(t-cycle/2)*58;
  if(lead<leftEdge-90||lead>rightEdge+90)return;
  const tone=s.night>.6?"#111329":"#42374c";
  const y=h-86+hash(batch+71)*24;
  c.globalAlpha=alpha*.9;
  c.save();
  c.translate(round(lead),round(y+sin(t*.4)*5));
  c.scale(dir,1);
  for(let i=0;i<5;i++) {
    const row=Math.ceil(i/2),x=-row*37+round(2*sin(t*.8+i)),v=row*(i%2?11:-11);
    // Swept-back rudder, long straight wings and twin propeller nacelles.
    box(c,x-10,v,19,2,tone);
    box(c,x-1,v-1,6,1,tone);
    box(c,x-10,v-3,2,3,tone);
    box(c,x-9,v-2,2,2,tone);
    box(c,x-12,v,5,1,tone);
    for(let j=1;j<7;j++) {
      box(c,x+1-j*.72,v-j,4-j*.32,1,tone);
      box(c,x+1-j*.72,v+j,4-j*.32,1,tone);
    }
    for(const d of [-1,1]) {
      box(c,x,v+d*3,6,1,tone);
      box(c,x+6,v+d*3-1,1,3,"#27202d70");
    }
    box(c,x+3,v-1,2,1,"#a8827b");
  }
  c.restore();
}

export function drawAtmosphere(c,s,horizon,pan) {
  if(s.shadeTunnel>=1)return;
  c.save();
  const haze=(1-s.shadeTunnel)*(1-.48*Math.max(s.rain,s.fog,s.dust,s.snow));
  const calm=haze*(1-s.war),war=haze*s.war;
  if(calm>.01) {
    flock(c,s,horizon,pan,calm);
    if(s.night>.35) {
      const night=calm*ease((s.night-.35)/.65);
      meteor(c,s,pan,night);
      const town=horizonWeights(s).town;
      if(town>.005)festival(c,s,horizon,pan,night*town);
    }
  }
  if(war>.01) {
    const offset=s.distance*.042+pan*.64;
    const index=Math.floor(offset/219);
    // A column starts on the same horizon as the distant buildings. A
    // slanted beam can cross a side window before its source comes into view.
    const y=round(horizon)-1,reach=y+30;
    for(let j=-3;j<5;j++) {
      const k=j-index,seed=k*131+67;
      const x=k*219+offset+33+hash(seed)*105;
      if(x<leftEdge-reach||x>rightEdge+reach)continue;
      if(s.night>.18)searchlight(c,x-28,y,.88*sin(s.time*.43+k*3.5),war*s.night);
      smoke(c,x,y,s.time,seed,war);
    }
    squadron(c,s,horizon,pan,war);
  }
  c.restore();
}
