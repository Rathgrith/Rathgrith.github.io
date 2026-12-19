// Viewed from the driver's seat. y increases towards the driver.
import { clamp } from "./road.js";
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
  let last=start;
  let col=start.x;
  // Capture at the hand's contact point, not at a fixed canvas origin. Sample
  // fast moves along the line too so crossing the neutral gate can't be skipped.
  return (px,py)=>{
    const tx=start.x+(px-x)/14, ty=start.y+(py-y)/17;
    const end={x:clamp(tx,-1,1),y:clamp(ty,-1,1)};
    const steps=Math.ceil(Math.abs(last.y-end.y)*10)+1;
    for(let i=1;i<=steps;i++){
      const iy=last.y+(end.y-last.y)*i/steps;
      if(Math.abs(iy)<.34)col=last.x+(end.x-last.x)*i/steps;
    }
    last=end;
    if(Math.abs(end.y)<.34)return {x:col,y:0,gear:0};
    col=Math.round(col);
    const row=Math.sign(end.y)*clamp((Math.abs(end.y)-.34)/.66);
    return {x:col,y:row,gear:slot(col,row)};
  };
}
