import { frame as viewport } from "./frame.js";
import { createDrive, shift, step, conditions, area, nextFork, chooseFork, sectorStart, clamp } from "./road.js";
import { dragStick, gearLabel, position } from "./gearbox.js";
import { mountStereo } from "./stereo.js";
import { encounterCue } from "./encounters.js";
import { DriveAudio } from "./audio.js";
import { warmTextures } from "./preload.js";
import { drawView } from "./view.js";
import { wheel } from "./cabin.js";
import { hitTest } from "./cockpit.js";

import { loadJourney, saveJourney, saveAlbum, choices, roads, relocate, scenicDrive, cycle } from "./journey.js";
import { renderDrives, renderJournal, renderPanorama } from "./guide.js";
import { controller } from "./gamepad.js";
import { rememberSight } from "./landmarks.js";

const el=id=>document.getElementById(id);
const all=selector=>document.querySelectorAll(selector);
const canvas=el("road"), c=canvas.getContext("2d",{alpha:false});
const panel=el("panel"), gate=el("gate"), hint=el("hint");
const s=createDrive(), keys={};
const audio=new DriveAudio(notice);
const modes=["Auto","On","Off"];
const title=word=>word.charAt(0).toUpperCase()+word.slice(1);
const timeString=h=>[Math.floor(h),Math.floor(h*60)%60].map(n=>String(n).padStart(2,"0")).join(":");
let message="", expiry=0, last=0, tick=0, drag=null;
const pad=controller();
s.reducedMotion=matchMedia("(prefers-reduced-motion: reduce)").matches;
const {frames,book,tripStart:initial}=loadJourney(s,audio);
let tripStart=initial, lastSaved=s.time, stored=true, albumOK=true, lastSight=null;
const stereo=mountStereo(audio,s,save);
let lastCue="",cueArea=s.index,priorityUntil=0;
function checkEncounters(){
  if(s.index!==cueArea){lastCue="";cueArea=s.index;}
  const cue=encounterCue(s);
  if(!cue||cue.id===lastCue||s.checkpoint||s.time<priorityUntil)return;
  lastCue=cue.id;
  if(cue.audio)audio.cue(cue.audio);
  notice(cue.message,3);
}
function save(){
  lastSaved=s.time;
  stored=saveJourney(s,audio,book,tripStart);
  return stored;
}
function notice(text,duration=2.8) { message=text;expiry=s.time+duration; }
function emit(event) {
  if(["checkpoint","checking","release","stop","overrev","edge","hit","fork"].includes(event))priorityUntil=s.time+3;
  switch(event){
    case "shift": audio.fx(s.auto?"autoShift":"shift");break;
    case "area": notice(s.area.en+"  ·  "+s.area.ja); save(); break;
    case "fork": audio.fx("chime");notice("Fork ahead · Signal to take a different road",4);break;
    case "yield": notice("The car ahead is pulling over");break;
    case "checkpoint": audio.fx("chime");notice("Checkpoint ahead · Stop at the line",4);break;
    case "checking": audio.fx("click");break;
    case "release": audio.fx("chime");notice("Inspection complete · Proceed",2.8);break;
    case "stop": audio.fx("stop");notice("Stop before changing direction");break;
    case "overrev": notice("Too fast for that gear");break;
    case "edge":case "hit": audio.fx("hit");notice(event==="hit"?"Watch the traffic":"Back onto the asphalt");break;
    case "fuel": notice("Roadside fill-up · Tank full");break;
    default:audio.fx(event);
  }
}
function photo(){
  s.flash=0;
  const subject=drawView(c,s);
  if(subject)rememberSight(book,subject,s,true);
  const scene=subject?subject.name:s.area.en;
  const data={src:canvas.toDataURL("image/jpeg",.91),caption:scene+" · "+title(s.season)+" · "+timeString(s.hour)};
  frames.unshift(data);frames.length=Math.min(frames.length,8);
  albumOK=saveAlbum(frames);
  save();
  notice(albumOK?"Saved to your album · "+data.caption:"Snapshot saved for this session");
  s.flash=s.reducedMotion?0:.64;
  audio.fx("camera");
}
function renderAlbum(){
  const box=el("album");
  const tip=document.createElement("p");
  tip.textContent=!albumOK?"Storage is full or unavailable. Download a photo to keep it.":frames.length?"Your last eight photos stay on this device. Select one to save a copy.":"Press P or tap Photo to take your first picture.";
  box.replaceChildren(tip);
  for(const frame of frames){
    const link=document.createElement("a"), image=new Image();
    link.href=image.src=frame.src;
    image.alt=frame.caption;
    link.download="Afterglow-"+String(frame.caption).replace(/[^a-z0-9-]+/gi,"-")+".jpg";
    link.append(image,document.createTextNode(frame.caption+"  ↓"));
    box.append(link);
  }
}
function start(){
  if(s.running)return;
  s.running=true;s.startAge=0;s.engine=0;
  audio.fx("start");
  notice(s.gear===0?"Neutral · Select 1 to drive":"Engine on · Keep left",2);
}
function selectGear(n){
  cancelStick();
  s.cruise=0;
  shift(s,n,emit);
  if(!s.auto&&s.gear===n)notice("Manual · "+(n===0?"Neutral":n===-1?"Reverse":"Gear "+n),1.5);
}
function transmission(automatic){
  cancelStick();
  if(automatic&&s.v<-.1)return notice("Brake to a stop before selecting Drive");
  s.auto=automatic;
  if(automatic&&s.gear<=0)shift(s,1,emit,false);
  if(!automatic)s.cruise=0;
  audio.fx("click");notice(automatic?"Automatic transmission":"Manual · Drag the shifter or use Z / X");
}
function showGear(n){
  gate.hidden=false;
  for(const button of gate.children)button.setAttribute("aria-pressed",Number(button.dataset.gear)===n);
}
const stereoKeys=["skip","rewind","prev","next","radio","source","tape","fm","volDown","volUp"];
function stereoAction(key){
  const fm=audio.band==="fm";
  if(key==="source")key=fm?"tape":"fm";
  switch(key){
    case "radio":audio.toggleRadio();break;
    case "fm":audio.selectStation();break;
    case "tape":audio.selectTape();break;
    case "skip":case "rewind":
      if(fm)return notice("Live broadcast · Press Y for Night Tape");
      audio.nextTrack(key==="skip"?1:-1);break;
    case "prev":case "next":audio.tune(key==="prev"?-1:1);break;
    case "volDown":case "volUp":
      audio.changeVolume(key==="volUp"?.1:-.1);audio.fx("click");
      notice("Volume · "+Math.round(audio.volume*100)+"%");syncSettings();return;
  }
  notice(audio.on?tuning():"Radio off");
}
function action(key) {
  hint.hidden=true;
  if(key==="screen"){
    const sim=el("sim");
    if(document.fullscreenElement)document.exitFullscreen();
    else if(sim.classList.contains("expanded"))sim.classList.remove("expanded");
    else if(sim.requestFullscreen)sim.requestFullscreen().catch(()=>sim.classList.add("expanded"));
    else sim.classList.add("expanded");
    return;
  }
  if(key==="close")return closePanel();
  if(key==="resumePhoto"||key==="resumeCruise"){
    closePanel();return action(key==="resumePhoto"?"photo":"cruise");
  }
  if(key==="reset"){
    cycle(s);syncFields();paint();save();return;
  }
  if(key==="mute"){audio.setMix({muted:!audio.mix.muted});syncSettings();save();notice(audio.mix.muted?"Sound off":"Sound on");return;}
  if(stereoKeys.includes(key)){
    audio.unlock();stereoAction(key);sync();return;
  }
  if(["world","album","pause","help","settings","journal","music"].includes(key))return showPanel(key);
  if(panel.open)return;
  audio.unlock();
  if(key!=="shifter"||drag?.key==="shifter")cancelStick();
  switch(key){
    case "ignition":
      if(!s.running)start();
      else if(s.speed>1)notice("Stop before switching off");
      else {Object.assign(s,{running:false,v:0,speed:0,cruise:0,rpm:0,startAge:-1}); audio.fx("click");notice("Engine off");}
      break;
    case "cruise":
      if(s.v<-.1||s.gear===-1)return notice("Select a forward gear to cruise");
      start();
      if(!s.auto)transmission(true);
      s.cruise=s.cruise?0:Math.round(clamp(s.speed<30?65:s.speed,30,120));
      notice(s.cruise?"Cruise set · "+s.cruise+" km/h":"Cruise off");audio.fx("click");break;
    case "auto":transmission(!s.auto);break;
    case "shifter": if(gate.hidden)showGear(s.gear);else gate.hidden=true;break;
    case "gearUp":case "gearDown":selectGear(clamp(s.gear+(key==="gearUp"?1:-1),-1,5));break;
    case "neutral":selectGear(0);break;
    case "reverse":selectGear(-1);break;
    case "lighter":
      if(!s.heat){s.heat=7.2;audio.fx("lighter");notice("12V · Heating coil",1.5);}
      break;
    case "eject":
      s.discOut=!s.discOut;
      if(s.discOut&&audio.band==="tape"&&audio.on)audio.toggleRadio();
      if(!s.discOut)audio.selectTape();
      audio.fx("eject");notice(s.discOut?"CD ejected":"CD · Night Tape");break;
    case "charm":
      s.charm=(s.charm+1)%3;s.swingSpeed=2.4;audio.fx("chime");
      notice(["Shrine ribbon","Witch’s star","Crescent grimoire"][s.charm]);save();break;
    case "wiper":case "lights":{
      const field=key==="wiper"?"wiperMode":"lightMode";
      s[field]=(s[field]+1)%3;audio.fx("click");
      notice((key==="wiper"?"Wipers":"Headlamps")+" · "+modes[s[field]]);break;
    }
    case "ac":s.ac=!s.ac;audio.fx("click");notice("A/C · "+(s.ac?"On":"Off"));break;
    case "fan":s.fan=(s.fan+1)%4;audio.fx("click");notice("Fan · "+(s.fan||"Off"));break;
    case "photo":photo();break;
    case "mirror":s.mirrorDim=!s.mirrorDim;audio.fx("click");notice(s.mirrorDim?"Mirror · Glare reduced":"Mirror · Day setting");break;
    case "window":s.windowTarget=1-s.windowTarget;audio.fx("window");notice(s.windowTarget?"Window down":"Window up");break;
    case "lock":s.locked=!s.locked;audio.fx("lock");notice(s.locked?"Doors locked":"Doors unlocked");break;
    case "door":if(!s.locked&&s.speed<1)showPanel("pause");else notice(s.locked?"Door locked":"Park to take a break");break;
    case "hazard":s.hazard=!s.hazard;audio.fx("click");notice(s.hazard?"Hazards on":"Hazards off");break;
    case "trip":tripStart=s.travelled;audio.fx("click");notice("Trip meter reset");break;
    case "coast":case "pass":{
      const sign=key==="pass"?1:-1, fork=nextFork(s);
      if(fork)chooseFork(s,sign);
      s.indicator=fork||s.indicator!==sign?sign:0;
      s.hazard=false;
      if(fork)notice("Next · "+area(s,fork).en);
      audio.fx("click");break;
    }
  }
  sync();
}

// Change worlds at a rest stop. The odometer records driven distance, never a jump.
const captions={cycle:"Day & night",war:"Wartime",peace:"Peacetime",dust:"Sandstorm",storm:"Thunderstorm",empty:"No traffic"};
for(const [key,list] of Object.entries(choices)) {
  for(const value of list)el(key).add(new Option(captions[value]||title(value),value));
  el(key).onchange=()=>{
    s[key]=el(key).value;
    if(key==="warMode")s.checkpoint=null;
    if(key==="trafficMode"){s.traffic=[];s.nextCar=s.distance+94;}
    else s.scenicIndex=null;
    expiry=0;
    conditions(s,true);syncFields();paint();save();
  };
}
function syncFields(){
  for(const key in choices)el(key).value=s[key];
  el("assist").value=s.steeringAssist?"yes":"no";
  el("destination").value=s.area.name;
  el("road-length").textContent=Math.ceil(sectorStart(s.index+1)-s.distance)+" m to next road";
  for(const b of all("[data-drive]"))b.classList.toggle("selected",s.scenicIndex!==null&&b.title.startsWith(s.area.en));
}
el("assist").onchange=()=>{s.steeringAssist=el("assist").value==="yes";save();};
for(const location of roads)el("destination").add(new Option(location.en+"  "+location.ja,location.name));
function travel(name,drive){
  if(drive!==undefined)scenicDrive(s,Number(drive));
  else {s.scenicIndex=null;relocate(s,name);}
  lastSight=null;lastCue="";priorityUntil=0;s.honkAt=-Infinity;syncFields();paint();save();notice(s.area.en+" · "+s.area.ja);
}
el("destination").onchange=()=>travel(el("destination").value);
function syncSettings(){
  const mix=audio.mix;
  for(const input of all("[data-level]")){
    input.value=Math.round(mix[input.dataset.level]*100);
    input.nextElementSibling.textContent=input.value+"%";
  }
  for(const key of ["gamepad","postcards","reducedMotion"])el(key).checked=s[key];
  el("mute").setAttribute("aria-pressed",mix.muted);
  el("mute").textContent=mix.muted?"Unmute":"Mute";
  el("song").textContent=audio.track||"No tracks";
  el("storage").textContent=stored&&albumOK?"Autosave on this device · You return parked on the same road.":"Storage unavailable or full · Changes may only last this session.";
}
for(const input of all("[data-level]")){
  input.oninput=()=>{audio.setMix({[input.dataset.level]:Number(input.value)/100});syncSettings();};
  input.onchange=save;
}
for(const key of ["gamepad","postcards","reducedMotion"]){
  el(key).onchange=()=>{s[key]=el(key).checked;save();};
}
for(const {name,site} of audio.stations.filter(st=>st.site)){
  const a=document.createElement("a"); a.textContent=name+" ↗";a.href=site;a.target="_blank";a.rel="noreferrer";
  el("stations").append(a);
}
function tuning(){
  return audio.band==="fm" ? "FM "+audio.frequency+" · "+audio.station : "Night Tape · "+audio.track;
}
function cancelStick(){
  if(drag?.key==="shifter"){
    const id=drag.id;
    drag=null;s.stick=null;
    if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
  }
  gate.hidden=true;
}
function releaseAll(){
  cancelStick();
  for(const sources of Object.values(pressed))sources.clear();
  if(drag&&canvas.hasPointerCapture(drag.id))canvas.releasePointerCapture(drag.id);
  for(const k in keys)delete keys[k];
  drag=null;s.horn=false;s.stick=null;gate.hidden=hint.hidden=true;
  all("[data-hold]").forEach(b=>b.classList.remove("held"));
}
function showPanel(id){
  if(!panel.open){
    releaseAll();save();panel.showModal();
  }
  if(id==="music"&&!document.hidden){
    audio.monitor(true);
    if(audio.paused)audio.resume();
  }else{
    audio.pause();audio.monitor(false);
  }
  panel.dataset.view=id;
  el("panelTitle").textContent={pause:"Paused",help:"Owner’s manual",world:"Road atlas",album:"Photo album",settings:"Settings",journal:"Travel journal",music:"Car stereo"}[id];

  for(const section of panel.querySelectorAll(".body"))section.hidden=section.id!==id;
  if(id==="pause"){
    renderPanorama(s);
    el("pauseSummary").textContent=timeString(s.hour)+" · "+title(s.season)+" · "+title(s.weather)+" · "+(s.trip/1000).toFixed(1)+" km";
    el("pause-cruise").textContent=s.cruise?"Cancel cruise":"Start cruise";
  }
  if(id==="album")renderAlbum();
  if(id==="world"){renderDrives();syncFields();}
  if(id==="journal")renderJournal(s,book);
  if(id==="music")stereo.update(true);
  if(id==="settings")syncSettings();
  el("resume").textContent=s.running?"Resume drive":"Back to the car";
  panel.scrollTop=0;el("resume").focus({preventScroll:true});
}
function closePanel(){
  if(!panel.open)return;
  panel.close();last=performance.now();audio.monitor(false);audio.resume();save();sync();canvas.focus({preventScroll:true});
}
panel.oncancel=e=>{e.preventDefault();closePanel();};
document.addEventListener("click",e=>{
  const b=e.target.closest("button");
  if(!b)return;
  if(b.hasAttribute("data-song")||b.hasAttribute("data-station")){
    if(b.dataset.song!==undefined){s.discOut=false;audio.selectTrack(Number(b.dataset.song));}
    else audio.selectStation(Number(b.dataset.station));
    notice(tuning());closePanel();return;
  }
  if(b.hasAttribute("data-drive")||b.dataset.place){
    travel(b.dataset.place,b.dataset.drive);closePanel();return;
  }
  if(b.dataset.do)action(b.dataset.do);
  if(b.hasAttribute("data-gear")){audio.unlock();selectGear(Number(b.dataset.gear));}
  if(!panel.open&&!gate.contains(b)&&!b.dataset.hold)canvas.focus({preventScroll:true});
});

const bindings={ArrowUp:"gas",KeyW:"gas",ArrowDown:"brake",KeyS:"brake",ArrowLeft:"left",KeyA:"left",ArrowRight:"right",KeyD:"right",Space:"horn",
  KeyZ:"gearDown",KeyX:"gearUp",KeyM:"auto",KeyN:"neutral",Digit0:"reverse",KeyQ:"coast",KeyE:"pass",KeyR:"radio",
  BracketLeft:"prev",BracketRight:"next",Minus:"volDown",Equal:"volUp",KeyL:"lights",KeyV:"wiper",KeyT:"charm",KeyP:"photo",
  KeyB:"journal",KeyO:"settings",KeyI:"music",KeyY:"source",Comma:"rewind",Period:"skip",KeyK:"skip",KeyU:"mute",KeyF:"screen",KeyJ:"lighter",KeyC:"cruise",Enter:"ignition",Escape:"pause",Slash:"help",KeyG:"world",KeyH:"hazard"};
const held=["left","right","gas","brake","horn"];
const pressed=Object.fromEntries(held.map(k=>[k,new Set()]));
function honk(){
  s.honkAt=s.time;
  if(!s.birds)s.birds=4;
}
function hold(key,value,source) {
  const sources=pressed[key];
  if(value)sources.add(source);else sources.delete(source);
  if(!value&&sources.size)return;
  if(value){
    audio.unlock();
    if(key==="gas")start();
    if(key==="horn"&&!s.horn)honk();
  }
  if(key==="horn")s.horn=value||!!keys.padHorn;
  keys[key]=value;
}
window.addEventListener("keydown",e=>{
  if(e.altKey||e.metaKey||e.ctrlKey)return;
  if(panel.open){
    const key=bindings[e.code];
    if(panel.dataset.view==="music"&&(stereoKeys.includes(key)||key==="music"||key==="mute")){
      e.preventDefault();
      if(!e.repeat)action(key==="music"?"close":key);
    }
    return;
  }
  if(e.target.closest("button, a")&&(e.key==="Enter"||e.code==="Space"))return;
  if(e.key==="Escape"&&el("sim").classList.contains("expanded"))return action("screen");
  if(e.key==="Escape"&&!gate.hidden){cancelStick();return;}
  if(/^Digit[1-5]$/.test(e.code)){
    if(!e.repeat){audio.unlock();selectGear(Number(e.code.slice(5)));}
    return;
  }
  const key=bindings[e.code];if(!key)return;
  e.preventDefault();
  if(e.repeat)return;
  if(held.includes(key))hold(key,true,e.code);else action(key);
});
window.addEventListener("keyup",e=>{
  const k=bindings[e.code];if(held.includes(k))hold(k,false,e.code);
});
for(const b of all("[data-hold]")){
  b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);hold(b.dataset.hold,true,e.pointerId);b.classList.add("held");};
  b.onlostpointercapture=e=>{hold(b.dataset.hold,false,e.pointerId);b.classList.toggle("held",!!keys[b.dataset.hold]);};
}

function pointer(e) {
  const box=canvas.getBoundingClientRect();
  return {x:(e.clientX-box.left)*canvas.width/box.width-viewport.inset,y:(e.clientY-box.top)*canvas.height/box.height};
}
function control({x,y}){
  return hitTest(x,y,s);
}
const descriptions={mirror:"Flip the anti-glare tab",charm:"Swap charm · T",wheel:"Drag to steer",horn:"Horn · Space",lights:"Headlamps · L",wiper:"Wipers · V",radio:"Radio · R",music:"Open stereo · I",next:"Next station · ]",prev:"Previous station · [",skip:"Next song · .",rewind:"Previous song · ,",volDown:"Volume −",volUp:"Volume +",ignition:"Turn key · Enter",auto:"Auto / Manual · M",lighter:"12V lighter · J",ac:"A/C",fan:"Fan speed",shifter:"Drag in an H or tap to select",eject:"Eject / insert CD",window:"Window switch",lock:"Door lock",door:"Take a break",world:"Road atlas",hazard:"Hazards · H",trip:"Reset trip"};
canvas.addEventListener("pointerdown",e=>{
  if(e.button||drag||panel.open)return;
  const p=pointer(e),key=control(p);
  e.preventDefault();canvas.focus({preventScroll:true});hint.hidden=true;
  if(key!=="shifter")gate.hidden=true;
  if(!key)return;
  audio.unlock();
  if(["wheel","horn","shifter"].includes(key)) {
    canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,key,...p,moved:false};
    if(key==="shifter"){
      drag.move=dragStick(s.gear,p.x,p.y);
      s.stick={...position(s.gear),gear:s.gear};showGear(s.gear);
    }
    if(key==="horn")hold(key,true);
  }else action(key);
});
canvas.onpointermove=e=>{
  const p=pointer(e);
  if(drag){
    if(e.pointerId!==drag.id)return;
    if(drag.key==="wheel"){
      const from=Math.atan2(drag.y-wheel.y,drag.x-wheel.x), to=Math.atan2(p.y-wheel.y,p.x-wheel.x);
      keys.wheel=clamp(Math.atan2(Math.sin(to-from),Math.cos(to-from))/1.05,-1,1);
    }
    if(drag.key==="shifter"&&(drag.moved||Math.hypot(p.x-drag.x,p.y-drag.y)>2)) {
      drag.moved=true;s.stick=drag.move(p.x,p.y);showGear(s.stick.gear);
    }
    return;
  }
  if(e.pointerType==="touch")return;
  const key=control(p);
  canvas.style.cursor=key==="wheel"||key==="shifter"?"grab":key?"pointer":"default";
  hint.hidden=!key;
  if(key){
    const rect=el("screen").getBoundingClientRect();
    hint.textContent=descriptions[key];
    hint.style.left=clamp(e.clientX-rect.left+12,0,rect.width-hint.offsetWidth-3)+"px";
    hint.style.top=Math.max(0,e.clientY-rect.top-31)+"px";
  }
};
canvas.onpointerleave=()=>hint.hidden=true;
function drop(e) {
  if(!drag||e.pointerId!==drag.id)return;
  if(drag.key==="wheel")delete keys.wheel;
  if(drag.key==="horn")hold("horn",false,e.pointerId);
  if(drag.key==="shifter"){
    if(e.type==="pointerup"&&drag.moved) {
      const gear=s.stick.gear;selectGear(gear);
      if(s.gear===gear)s.shift=0;
    } else if(e.type!=="pointerup")gate.hidden=true;
    s.stick=null;
  }
  drag=null;
}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=drop;
function text(node,value){if(node.textContent!==value)node.textContent=value;}
function sync(){
  const fork=nextFork(s);
  text(el("clock"),timeString(s.hour));
  text(el("place"),s.area.en);
  text(el("trip"),(s.trip/1000).toFixed(1)+" km · "+(s.auto?"D":"M")+gearLabel(s.gear)+" · "+Math.round(s.speed)+" km/h");
  const inspection=s.checkpoint?.phase==="checking"?"Checking papers · "+Math.ceil(s.checkpoint.remaining)+" s":"";
  const conditions=[title(s.season),title(s.weather),s.war>.5?"Wartime":"Peacetime",s.cruise?"Cruise "+s.cruise:""];
  el("status").toggleAttribute("data-alert",expiry>s.time||!!inspection);
  text(el("status"),inspection||(expiry>s.time?message:conditions.filter(Boolean).join(" · ")));
  const key=el("key");
  if(key.getAttribute("aria-pressed")!==String(s.running)){
    key.setAttribute("aria-pressed",s.running);key.lastChild.textContent=s.running?" Engine on":" Start engine";
  }
  for(const [key,value] of [["radio",audio.on],["cruise",!!s.cruise],["pass",s.indicator===1],["coast",s.indicator===-1]])
    document.querySelector('[data-do="'+key+'"]').setAttribute("aria-pressed",value);
  el("fork").hidden=!fork;
}
function paint(){
  if(audio.on&&audio.band==="tape")s.discOut=false;
  const mix=audio.mix;
  s.radio=audio.station;s.radioOn=audio.on;s.volume=mix.muted||!mix.master?0:mix.music;
  s.band=audio.band;s.frequency=audio.frequency;s.paused=audio.paused;s.tuning=!!audio.timeout;
  s.track=audio.band==="tape"?audio.trackInfo:null;
  s.spectrum=audio.tape.spectrum();
  s.trackNo=audio.trackIndex+1;s.trackTime=audio.trackTime||0;
  s.trip=s.travelled-tripStart;
  const {spring,summer,autumn,winter}=s.seasonal;
  const ambient=spring*18+summer*30+autumn*15+winter*2;
  s.outsideTemp=Math.round((ambient+(34-ambient)*s.dust)*(1-s.frost)-s.frost*2-s.night*6-s.rain*3);
  const subject=drawView(c,s);
  if(subject&&!panel.open&&subject.d!==lastSight){
    lastSight=subject.d;
    const fresh=rememberSight(book,subject,s);
    if(fresh)save();
    if(s.postcards&&!book[subject.key].photo){
      notice(subject.name+" · "+(fresh?"Stamp collected · ":"")+"P / Photo",3.6);
      if(fresh)audio.fx("chime");
    }
  }
  if(s.flash){c.fillStyle="rgba(255,238,215,"+s.flash+")";c.fillRect(0,0,canvas.width,canvas.height);}
}
function readController(){
  let pads=[];
  if(s.gamepad&&navigator.getGamepads&&!document.hidden&&document.hasFocus()){
    try{pads=Array.from(navigator.getGamepads());}catch{ /* Some embeds disable gamepads. */ }
  }
  const state=pad(pads,panel.open,action);
  if(panel.open) {
    if(panel.dataset.view==="settings")text(el("pad-state"),!s.gamepad?"Gamepad off":state?"Connected":"No active gamepad");
    return;
  }
  keys.axis=state?.axis||0;
  keys.stop=state?.stop||0;
  keys.throttle=state?.throttle||0;
  keys.padHorn=state?.horn||false;
  if(keys.throttle&&!s.running){audio.unlock();start();}
  if(keys.padHorn&&!s.horn)honk();
  s.horn=!!(keys.horn||keys.padHorn);
}
function frame(now){
  readController();
  if(!panel.open){
    let delta=last?clamp((now-last)/1000,0,.12):0;
    last=now;
    while(delta>0){
      const dt=Math.min(delta,1/90);
      step(s,keys,dt,emit);delta-=dt;
    }
    audio.update(s);checkEncounters();paint();
    if(s.time-lastSaved>12&&s.running)save();
    if(++tick%5===0)sync();
  }else if(panel.dataset.view==="music")stereo.update();
  requestAnimationFrame(frame);
}
function loseFocus(){
  releaseAll();
  const listening=panel.open&&panel.dataset.view==="music";
  if(listening||(!panel.open&&(document.hidden||s.running||audio.on)))showPanel("pause");
}
window.addEventListener("blur",loseFocus);
document.addEventListener("visibilitychange",()=>{if(document.hidden)loseFocus();});
window.addEventListener("pagehide",e=>{save();if(e.persisted)audio.pause();else audio.destroy();});
paint();sync();requestAnimationFrame(frame);
warmTextures();
