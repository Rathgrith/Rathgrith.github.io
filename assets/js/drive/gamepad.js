import {clamp} from "./road.js";

const actions={0:"cruise",2:"radio",3:"photo",4:"gearDown",5:"gearUp",8:"source",10:"rewind",11:"skip",12:"next",13:"prev",14:"coast",15:"pass"};
const pressure=n=>n>.06?clamp((n-.06)/.94):0;
const steer=x=>Math.sign(x||0)*clamp((Math.abs(x||0)-.12)/.88)**1.5;

// Sample on animation frames. Buttons are edge-triggered so pausing cannot
// start a second action on resume. The pedals and steering remain analogue.
export function controller(){
  let previous=[],index=null,ready=false;
  return (pads,paused,action)=>{
    const pad=pads.find(p=>p?.connected && p.mapping==="standard");
    if(!pad || index!==pad.index){index=pad?.index;previous=[];ready=false;}
    if(!pad)return null;
    const values=pad.buttons.map(b=>b.value);
    const pressed=i=>values[i]>.5&&!(previous[i]>.5);
    const axis=steer(pad.axes[0]),throttle=pressure(values[7]),stop=pressure(values[6]);
    if(pressed(9))action(paused?"close":"pause");
    else if(!paused) {
      for(const [i,key] of Object.entries(actions))if(pressed(i))action(key);
    }
    previous=values;
    if(paused)ready=false;
    else if(!throttle&&!stop&&!axis)ready=true;
    return {axis:ready?axis:0,throttle:ready?throttle:0,stop:ready?stop:0,horn:ready&&values[1]>.5};
  };
}
