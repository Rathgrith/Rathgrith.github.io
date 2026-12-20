import {createDrive,conditions} from "./road.js";
import {drives,roads,scenicDrive} from "./journey.js";
import {sights,sightAt,nextSight} from "./landmarks.js";
import {drawLandscape,shapes} from "./view.js";

const el=id=>document.getElementById(id);
const node=(type,title)=>{
  const o=document.createElement(type);
  if(title)o.textContent=title;
  return o;
};
const sheet=(width,height)=>{
  const out=node("canvas");out.width=width;out.height=height;
  out.setAttribute("aria-hidden","true");
  return out;
};

// Expose exactly what the driver sees at this instant, from the same eye
// position but without the dashboard, glass or controls. No new time step.
export function renderPanorama(s){
  const canvas=el("panorama");
  const location=s.area.en,local=s.area.ja;
  drawLandscape(canvas.getContext("2d",{alpha:false}),s,{behindGlass:false});
  el("pause-place").textContent=location;
  el("pause-local").textContent=local;
  canvas.setAttribute("aria-label",location+" · "+s.season+" · "+s.weather);
  const link=el("save-panorama");
  // Encode only when the driver chooses to save, not on every blur/pause.
  link.download="Afterglow-"+location.replaceAll(" ","-")+"-"+Math.round(s.travelled)+"m.png";
  link.onclick=()=>{link.href=canvas.toDataURL("image/png");};
}
export function renderDrives() {
  if(el("drives").children.length)return;
  const temp=sheet(1050,450).getContext("2d");
  for(const [i,[,name]] of drives.entries()){
    const s=createDrive();
    scenicDrive(s,i);
    // Use the game's own sky and ground at the bend, with no HUD or labels.
    s.distance+=(i===4?237:i===0?12:i===3?357:200);
    s.time=1;conditions(s);drawLandscape(temp,s,{behindGlass:false});
    const picture=sheet(412,144);
    const c=picture.getContext("2d");
    c.imageSmoothingEnabled=false;
    c.drawImage(temp.canvas,i===0?51:306,0,644,225,0,0,412,144);
    const button=node("button");
    button.dataset.drive=i;
    button.title=s.area.en+" · "+s.season+" · "+s.weather;
    button.append(picture,node("strong",name),node("small",s.area.en));
    el("drives").append(button);
  }
}

export function renderJournal(s,book){
  const keys=Object.keys(sights),count=Object.keys(book).length;
  el("stamp-count").textContent=count+" / "+keys.length+" seen  ·  "+Object.values(book).filter(item=>item.photo).length+" photographed";
  const next=nextSight(s);
  el("next-sight").textContent="Next   ›   "+next.name+"   ·   "+next.region.en+"   ·   "+Math.ceil(next.d-s.distance)+" m";
  const group=el("stamps");group.replaceChildren();
  for(const [i,key] of keys.entries()){
    const [name,local,,,,note]=sights[key];
    const stamp=book[key],item=node("button");
    const candidates=roads.filter(r=>sightAt({forks:{[r.i]:r.choice}},r.i).key===key);
    const route=candidates.find(r=>r.en===stamp?.place)||candidates[0];
    item.dataset.place=route.name;
    item.title=stamp?note+" Visit "+route.en+".":"Look for "+local+" on "+route.en+".";
    const picture=sheet(130,66),pen=picture.getContext("2d"),image=shapes[key];
    pen.imageSmoothingEnabled=false;
    const k=Math.min(104/image.width,62/image.height);
    const w=Math.round(k*image.width),h=Math.round(k*image.height);
    pen.drawImage(image,Math.round((130-w)/2),65-h,w,h);
    const index=node("span","0"+(i+1));
    item.append(picture,index,node("strong",name),node("small",stamp?stamp.place:route.en+"  ›"));
    if(stamp){
      item.className="stamped";
      const mark=node("i",stamp.photo?"★":"✓");
      if(stamp.photo)mark.className="star";
      item.append(mark);
    }
    group.append(item);
  }
}
