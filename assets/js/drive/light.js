import {clamp} from "./road.js";

// Build a stepped radial falloff once at sprite resolution. Scaling this
// small texture keeps the halo soft at a distance and pixelated close up.
const glows=new Map();
export function light(c,x,y,rx,ry,color,power) {
  if(power<.008||rx<1||ry<1)return;
  let sprite=glows.get(color);
  if(!sprite){
    sprite=document.createElement("canvas");
    sprite.width=sprite.height=49;
    const pen=sprite.getContext("2d");
    pen.fillStyle=color;
    for(let y=-24;y<=24;y++)for(let x=-24;x<=24;x++){
      const r=Math.hypot(x,y)/24;
      if(r>=1)continue;
      pen.globalAlpha=(1-r)**2;
      pen.fillRect(x+24,y+24,1,1);
    }
    glows.set(color,sprite);
  }
  const alpha=c.globalAlpha,op=c.globalCompositeOperation;
  c.globalCompositeOperation="lighter";
  c.globalAlpha=clamp(power);
  c.drawImage(sprite,Math.round(x-rx),Math.round(y-ry),Math.round(2*rx),Math.round(2*ry));
  c.globalAlpha=alpha;c.globalCompositeOperation=op;
}
