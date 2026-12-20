// Viewed from the driver's seat. y increases towards the driver.
import { clamp } from "./road.js";
import { lever } from "./cabin.js";
export const gates = [[1,3,5],[0,0,0],[2,4,-1]];
export function position(gear) {
  const i=gear===-1?6:gear;
  return i?{x:Math.floor((i-1)/2)-1,y:i%2?-1:1}:{x:0,y:0};
}
export const gearLabel = n => n<0?'R':String(n||'N');
export function slot(x,y) {
  return gates[Math.round(clamp(y,-1,1))+1][Math.round(clamp(x,-1,1))+1];
}

export function dragStick(gear, x, y) {
  const start=position(gear);
  const [sx,sy]=lever.point(start.x,start.y);
  let last=start;
  let col=start.x;
  return (px,py)=>{
    // Retain the grab offset, even when the pointer starts on the cap's edge.
    const [tx,ty]=lever.uv(sx+px-x,clamp(sy+py-y,0,450));
    // Intersect a quick swipe with the neutral rail before limiting travel.
    // This also keeps a straight vertical swipe in its original column.
    if(Math.abs(ty)<.34)col=clamp(tx,-1,1);
    else if(ty*last.y<0) {
      const t=last.y/(last.y-ty);
      col=clamp(last.x+t*(tx-last.x),-1,1);
    }
    last={x:tx,y:ty};
    if(Math.abs(ty)<.34)return {x:col,y:0,gear:0};
    col=Math.round(col);
    const row=Math.sign(ty)*clamp((Math.abs(ty)-.34)/.66);
    return {x:col,y:row,gear:slot(col,row)};
  };
}
