// The rim of the road and the foot of a bluff are different curves. Trace
// both in metres along the coast. In particular, a headland can span half
// the windscreen without occupying even two rows of the road raster.
import {area,coastWidth,isCoast,pulloutWidth,sectorAt,sectorStart,shoreFan,snowAt,hash,ease,clamp,mix,wrap} from "./road.js";
import {leftEdge,rightEdge} from "./frame.js";
import {shade,color} from "./sky.js";
import {sheet} from "./sky-art.js";

const {sin,round,max,min,floor,ceil,abs}=Math;
const width=1440,height=88;
const tiles=[];

// Opposite faces of the same shore. On this side we look down at a
// shingle beach. Across a cove we see the exposed bedding and turf above.
function bankArt(far){
  const tile=sheet(width,height);
  const {pixel,rect}=tile;
  let seed=far?13470:7311;
  const rand=n=>floor(hash(++seed)*n);
  const level=new Int16Array(width);
  const wave=x=>Math.PI*2*x/width;
  for(let x=0;x<width;x++){
    const a=wave(x),swell=sin(9*a)*4+sin(15*a)*2+sin(34*a)*1.5+sin(79*a);
    const tide=level[x]=round((far?66:25)+swell+rand(3));
    const edge=round((far?26:61)+sin(6*a)*5+sin(17*a)*3+sin(63*a)*1.5)+rand(3);
    // A shallow, broken band of reflected colour just under the surface.
    const d=far?1:-1;
    for(let j=0;j<13;j++){
      if(rand(16)>j+3)pixel(x,tide+d*j,j<3?14:j<7?15:16);
    }
    rect(x,far?edge:tide,1,abs(edge-tide)+1,far?3:6);
    if(far){
      rect(x,edge,1,4+rand(9),2);
      rect(x,tide-9-rand(5),1,10,1);
      rect(x,edge-5,1,8,8);
      rect(x,edge-7-rand(3),1,5,10);
    }else{
      rect(x,tide,1,3+rand(4),4);
      rect(x,tide+6,1,4+rand(5),5);
      rect(x,edge-4,1,5+rand(8),9);
    }
  }
  function boulder(x,y,w,h){
    const joint=rand(7)*.05+.29;
    const shade=rand(3);
    for(let j=0;j<h;j++){
      const t=j/h;
      const cut=round(w*(.27*(1-t)**4+.08*t));
      const a=x+cut+rand(2),b=x+w-cut-rand(2);
      const split=round(x+w*(joint+.12*t))+rand(2);
      if(a>=b)continue;
      rect(a,y+j,b-a,1,j>=h-2?1:2+shade);
      if(split>a&&j<h-2)rect(a,y+j,min(b,split)-a,1,t>.63?3:5+shade);
      if(j===0||j===1)rect(a,y+j,b-a,1,6+shade%2);
      if(h>7&&j===floor(.57*h))rect(a,y+j,(b-a)*.7,1,2);
    }
  }
  if(far){
    for(let row=0;row<3;row++){
      for(let x=-8;x<width;){
        const w=12+rand(30);
        boulder(x,27+row*11+rand(6),w,12+rand(8));
        x+=w-1-rand(5);
      }
    }
  }
  // Talus and smaller wet pebbles collect in pockets, leaving some
  // patches of sand visible. Clusters tile without a vertical seam.
  for(let i=0;i<165;i++){
    const x=rand(width),y=level[x]+(far?-4:8)+rand(far?5:19);
    const r=rand(17)+5;
    for(let k=0;k<6;k++){
      const w=r-k*2+rand(6);
      if(w>2)boulder(x+rand(27)-12,y+rand(5)-floor(w*.31),w,ceil(w*.61));
    }
  }
  for(let i=0;i<123;i++){
    const x=rand(width),y=(far?31:61)+rand(8);
    for(let k=-14;k<=14;k++){
      const h=round((1-abs(k)/15)*(5+rand(13)));
      const bottom=y+rand(4);
      rect(x+k,bottom-h,1,h+1,8+rand(2));
      rect(x+k,bottom-h,1,ceil(h*.48),10+rand(2));
      if(rand(5)===0)rect(x+k,bottom-h-2,1,3,12);
    }
  }
  for(let i=0;i<490;i++){
    const x=rand(width),y=level[x]+(far?1:-1)*(1+rand(4));
    rect(x,y,rand(9)+2,1,rand(3)?17:18);
    if(!rand(3))rect(x+rand(5),y+(far?3:-3),rand(8)+1,1,16);
  }
  // Average the small stones together before sampling narrow distant
  // columns. Keeping the reductions on the tile avoids a shimmer in motion.
  const levels=[null,2,4].map(div=>{
    if(!div)return null;
    const image=document.createElement("canvas");
    image.width=width/div;image.height=height/div;
    return image.getContext("2d");
  });
  let prior=[];
  return colors=>{
    const full=tile.render(colors);
    if(colors.some((n,i)=>n!==prior[i])){
      let source=full;
      for(const ctx of levels.slice(1)){
        ctx.globalCompositeOperation="copy";
        ctx.drawImage(source,0,0,ctx.canvas.width,ctx.canvas.height);
        source=ctx.canvas;
      }
      prior=colors;
    }
    return [full,levels[1].canvas,levels[2].canvas];
  };
}

function palette(s,d){
  const sand=kind=>Number(kind==="tropical"||kind==="desert");
  const i=sectorAt(d-50),j=sectorAt(d+50);
  const warm=mix(sand(area(s,i).kind),sand(area(s,j).kind),ease((d+50-sectorStart(j))/100));
  const dry=color(0x658042,0xae5f39,s.seasonal.autumn);
  const snow=snowAt(s,d);
  const turf=color(color(dry,0xbca153,warm),0xd8e3f5,snow);
  const rock=color(color(0x736372,0xb67851,warm),0x627590,snow);
  const chalk=color(0xffd396,0xf0f7ff,snow);
  const water=color(0x328197,0x38acb9,warm);
  const tones=[
    0x29293e,color(rock,0x26243d,.56),color(rock,0x383046,.31),rock,
    color(rock,chalk,.34),color(rock,chalk,.55),color(rock,chalk,.74),
    color(turf,0x19203b,.74),color(turf,0x303040,.41),turf,
    color(turf,0xffe0a3,.29),color(turf,0xfff2b0,.61),0x72554d,
    color(water,0x1e253f,.62),color(water,0x253c60,.28),water,
    color(water,0xc6f3e8,.54),0xfff8d7
  ];
  const mist=max(s.fog*.68,s.dust*.38,s.snow*.35);
  const sky=shade(s,0xa4c7d4,0xc19c99,0x383452,0x6a7285);
  return tones.map((day,k)=>color(shade(s,day,color(day,k<12?0xcd7c56:0xe7a986,.36),
    color(day,0x101933,k<12?.78:.69),color(day,0x4d596b,.68)),sky,mist+.06));
}

// Walk the bank from back to front. Split it at each change in bearing
// so the beach and the opposite cliff meet at a rounded point. Projecting
// in whole world metres keeps the rock pattern stationary when reversing.
export function shoreline(c,s,cam,gate,floorClip,coastBottom){
  if(!tiles.length)tiles.push(bankArt(false),bankArt(true));
  const images=[tiles[0](palette(s,s.distance+19)),tiles[1](palette(s,s.distance+78))];
  const clock=s.reducedMotion?0:s.time;
  const start=sectorStart(s.index),end=sectorStart(s.index+1),next=area(s,s.index+1).kind;
  const from=isCoast(s.area.kind)?start:end;
  const inlet=!isCoast(area(s,sectorAt(from-1)).kind);
  const trace=[];
  for(let m=floor(s.distance+236);m>s.distance+2;m--){
    const kind=m<end?s.area.kind:next;
    if(kind!=="water"&&kind!=="tropical")continue;
    const z=m-s.distance,p=cam.project(z);
    const off=coastWidth(s,m,pulloutWidth(s,m),gate);
    const x=p.x-off*p.f;
    const y=min(p.y,floorClip[floor(z)]);
    // Anchor the horizontal texture coordinate to the bend in the
    // coastline. Never reverse it just because the camera crossed a tip.
    const along=m+(inlet&&m-from<112?-shoreFan(m-from):!isCoast(next)&&end-m<112?shoreFan(end-m):0);
    trace.push({x,y,f:p.f,along,off,z});
  }
  c.fillStyle="#d2fbff";
  for(let i=1;i<trace.length;){
    const far=trace[i-1].x<trace[i].x;
    let j=i;
    while(j+1<trace.length&&(trace[j].x<trace[j+1].x)===far)j++;
    const lo=min(trace[i-1].x,trace[j].x),hi=max(trace[i-1].x,trace[j].x);
    const bank=images[Number(far)];
    for(;i<=j;i++){
      const b=trace[i-1],a=trace[i];
      const start=max(leftEdge,round(min(a.x,b.x))),stop=min(rightEdge,round(max(a.x,b.x)));
      if(start>=stop)continue;
      for(let u=start;u<stop;u++){
        const water=coastBottom[u-leftEdge];
        if(!water)continue;
        const t=clamp((u+.5-a.x)/(b.x-a.x));
        const f=mix(a.f,b.f,t),v=t*b.f/f;
        const ground=mix(a.y,b.y,t);
        const across=mix(a.off,b.off,v),along=mix(a.along,b.along,v);
        const tip=min(u+.5-lo,hi-u-.5);
        const atSea=ease((165-across)/79);
        const fade=ease((236-a.z-v)/37)*ease(tip/20)*atSea;
        const clearance=water-ground;
        const visible=far?ease(clearance/7):ease((7-abs(clearance))/5);
        if(fade*visible<.01)continue;
        const scale=min(42,f)*(.35+.65*ease(tip/38))*atSea;
        // The nearer beach owns the bottom of a cove. Even on a steep
        // downhill the far wall must disappear behind it, never cross it.
        const drop=far?min(.64*clearance,max(1.12*scale,(cam.h+f*2.6-ground)*atSea)):scale;
        const h=max(6,round((far?2.25:2.05)*drop));
        const top=round(ground-(far?.32:.51)*h);
        if(top>=270||top+h<=0)continue;
        const level=h<38?2:h<68?1:0;
        const src=wrap(floor(along*(far?9:20)),width)>>level;
        c.globalAlpha=fade*visible;
        const painted=far?min(h,water-top):h;
        if(painted<=0)continue;
        c.drawImage(bank[level],src,0,1,painted*(height>>level)/h,u,top,1,painted);
        // Only the foam moves. The stone beds never bob with the tide.
        const wave=sin(1.8*clock+along*1.1);
        if(wave>.48&&h>12){
          const y=round(top+h*(far?.797:.247)+(far?1:-1)*wave*1.6);
          c.globalAlpha*=.52*(1-.75*s.night)*(wave-.48);
          if(y<water)c.fillRect(u,y,1,1);
        }
      }
    }
  }
  c.globalAlpha=1;
}
