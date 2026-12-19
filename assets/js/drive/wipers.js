// Geometry is in dashboard pixels. Weather positions use the landscape origin,
// so offset the bead here, exactly once, before testing it against both blades.
import { windscreen } from "./frame.js";
import { pillarPoint } from "./cabin.js";

const arms = [[462,331],[793,344]];
const pivotY = 222, pitch = .64, rest = .026, travel = 1.211;
const inner = .24, attachment = .58;

function edge(side) {
  const [u,v] = pillarPoint(side,true,0);
  const [x,y] = pillarPoint(side,false,0);
  return yy => x + (yy-y) * (u-x) / (v-y);
}
const left = edge(-1), right = edge(1);
export function onWindshield(x,y) {
  const u=x+windscreen;
  return y>=0 && y<=pivotY && u>=left(y) && u<=right(y);
}

export function bladePositions(progress) {
  const a=rest+travel*progress;
  const cos=Math.cos(a), sin=Math.sin(a);
  return arms.map(([pivotX,length])=>{
    const point=t=>[pivotX-length*t*cos,pivotY-pitch*length*t*sin];
    return { tip:point(1), foot:point(inner), joint:point(attachment), pivot:[pivotX,pivotY] };
  });
}

// The interval since the most recent outbound or return pass, as a fraction
// of the wipe cycle. A parked blade and untouched glass do not erase rain.
export function wipeAge(s,x,y) {
  const cycling=s.wiperMode===1||s.wiperMode===0&&s.rain+s.snow>.13;
  if(!(s.wipe||cycling)||!onWindshield(x,y))return Infinity;
  let age=Infinity;
  const dy=(pivotY-y)/pitch;
  for(const [pivotX,length] of arms) {
    const dx=pivotX-(x+windscreen);
    const r2=dx*dx+dy*dy;
    if(dx<=0 || r2<(length*inner-1)**2 || r2>(length+1)**2)continue;
    const a=Math.atan2(dy,dx);
    if(a<rest-1e-8||a>rest+travel+1e-8)continue;
    const progress=Math.max(0,Math.min(1,(a-rest)/travel));
    const out=Math.acos(1-2*progress)/(2*Math.PI);
    // Contact with the 2 px blade counts as cleared, even with float error.
    const pass=s.wipe+1e-8>=1-out?1-out:s.wipe+1e-8>=out?out:-out;
    age=Math.min(age,Math.max(0,s.wipe-pass));
  }
  return age;
}
