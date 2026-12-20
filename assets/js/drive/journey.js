import { area, clamp, conditions, LENGTH, skies, seasons, sequence, weatherTypes, sectorAt, releaseAmbience } from "./road.js";
import { sights } from "./landmarks.js";

export const choices={
  skyMode:skies, seasonMode:["auto",...seasons], weatherMode:weatherTypes,
  warMode:["auto","peace","war"], trafficMode:["quiet","normal","busy","empty"]
};
export const roads=[];
for(let i=0;i<sequence.length;i++){
  for(const choice of sequence[i]?[0]:[-1,1]){
    const location=area({forks:{[i]:choice}},i);
    if(!roads.some(r=>r.name===location.name))roads.push({...location,i,choice});
  }
}

// Short scenic drives are starting points on the same continuous road.
// Cross the sector boundary to return to the ordinary cycle.
export const drives=[
  ["bay","Last light","dusk","spring","clear","peace"],
  ["town","Neon rain","night","summer","rain","peace"],
  ["alpine","First tracks","dawn","winter","snow","peace"],
  ["field","Silent convoy","dusk","autumn","fog","war"],
  ["bridge","Fireworks","night","summer","clear","peace"],
  ["dunes","Dust radio","noon","summer","dust","peace"]
];

export function relocate(s,name,preview=false){
  const to=roads.find(r=>r.name===name);
  if(!to)return;
  const d=to.i*LENGTH+(preview?0:34);
  // No held inputs, leftover collision impulses or active shifts after a jump.
  Object.assign(s,{distance:d,checkpoint:null,traffic:[],nextCar:d+94,trafficId:1,indicator:0,forks:{[to.i]:to.choice},
    x:-1.42,yaw:0,steer:0,offroad:false,hit:0,stick:null,shift:0,bump:0,swing:0,swingSpeed:0,
    v:0,speed:0,cruise:0,throttle:0,brake:false,rpm:s.running?805:0,gear:1,prevGear:1});
  conditions(s);
}
export function scenicDrive(s,index){
  if(!drives[index])return;
  const [name,,skyMode,seasonMode,weatherMode,warMode]=drives[index];
  Object.assign(s,{skyMode,seasonMode,weatherMode,warMode});
  relocate(s,name,true);
  s.scenicIndex=s.index;
}
export function cycle(s){
  releaseAmbience(s);
  Object.assign(s,{skyMode:"cycle",weatherMode:"auto",seasonMode:"auto",warMode:"auto",scenicIndex:null});
  conditions(s,true);
}

const key="afterglow-journey-v2",albumKey="afterglow-album-v2";
const toggles=["steeringAssist","mirrorDim","reducedMotion","ac","locked","gamepad","postcards"];
const bounded={charm:2,lightMode:2,wiperMode:2,fan:3,windowTarget:1};
const number=(v,lo,hi,fallback=0)=>Number.isFinite(v)?clamp(v,lo,hi):fallback;
function read(id){
  try{return JSON.parse(localStorage.getItem(id))||{};} catch{return {};}
}
function write(id,value){
  try{localStorage.setItem(id,JSON.stringify(value));return true;} catch{return false;}
}
// Albums are stored separately. Autosaving never rewrites eight JPEGs or
// removes an existing album when storage is full.
export const saveAlbum=frames=>write(albumKey,{frames});
export function loadJourney(s,audio) {
  const fresh=read(key);
  const legacy=!fresh.version || !readHasAlbum()?read("afterglow-drive-v1"):{};
  const cfg=fresh.version===2?fresh:legacy;
  const photos=read(albumKey).frames||legacy.frames;
  const frames=Array.isArray(photos)?photos.filter(f=>typeof f?.src==="string"&&
    f.src.startsWith("data:image/jpeg;base64,")&&typeof f.caption==="string").slice(0,8):[];
  s.travelled=number(cfg.travelled,0,1e12);
  s.distance=number(cfg.distance,-1e12,1e12);
  s.time=number(cfg.time,0,1e9);
  s.nextCar=s.distance+94;
  s.trafficId=1+Math.floor(Math.abs(s.distance)/167);
  const index=sectorAt(s.distance);
  for(const [k,v] of Object.entries(cfg.forks||{})){
    if(Number.isInteger(+k)&&Math.abs(+k-index)<=10&&Math.abs(v)===1)s.forks[+k]=v;
  }
  for(const [field,allowed] of Object.entries(choices))if(allowed.includes(cfg[field]))s[field]=cfg[field];
  for(const field of toggles)if(typeof cfg[field]==="boolean")s[field]=cfg[field];
  for(const [field,hi] of Object.entries(bounded))s[field]=Math.round(number(cfg[field],0,hi,s[field]));
  s.windowOpen=s.windowTarget;
  s.scenicIndex=cfg.scenicIndex===index?index:null;
  s.fuel=number(cfg.fuel,.02,1,s.fuel);
  audio.setMix(cfg.mix);
  if(Number.isInteger(cfg.preset)&&audio.stations?.[cfg.preset])audio.preset=cfg.preset;
  const trackIndex=globalThis.RadioTracks?.findIndex(t=>t.id===cfg.song);
  if(trackIndex>=0)audio.restoreTrack(trackIndex,number(cfg.songTime,0,globalThis.RadioTracks[trackIndex].duration));
  const book={};
  for(const k of Object.keys(sights)){
    const item=cfg.book?.[k];
    if(item && seasons.includes(item.season) && roads.some(r=>r.en===item.place)){
      book[k]={place:item.place,season:item.season,hour:number(item.hour,0,24),photo:item.photo===true};
    }
  }
  conditions(s);
  return {frames,book,tripStart:number(cfg.tripStart,0,s.travelled,s.travelled)};
}
function readHasAlbum(){
  try{return !!localStorage.getItem(albumKey);}catch{return false;}
}

export function saveJourney(s,audio,book,tripStart){
  const cfg={version:2,book,tripStart,mix:audio.mix,preset:audio.preset,song:audio.trackInfo?.id,songTime:audio.trackTime};
  // Resume parked in the correct lane. Never persist an active throttle,
  // running motor, live radio session or pointer capture.
  for(const k of ["travelled","distance","time","fuel","forks","scenicIndex",
    ...Object.keys(choices),...toggles,...Object.keys(bounded)])cfg[k]=s[k];
  return write(key,cfg);
}
