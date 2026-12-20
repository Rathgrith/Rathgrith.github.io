// Inland attractions use their original artwork as a stack of end elevations.
// Coordinates across and above the road are the artist's texels, and depths
// along the tangent of each site are real metres. Roofs, wings and machinery
// move independently in the same camera as the cars and nearby buildings.
import {centre,height,slope,clamp,mix} from "./road.js";
import {leftEdge,rightEdge} from "./frame.js";
import {line,tint} from "./sky.js";
import {light} from "./light.js";
import {toned} from "./layers.js";
import {sideArt} from "./landmark-sides.js";
import {onWindshield} from "./wipers.js";

const {max,min,round}=Math;
const navy="#35314e",blue="#494967",steel="#989ab2",snow="#cfdfed";
const wood="#603541",warm="#ff9b47";
const fogColors=[0xc6c1bd,0xc19f9b,0x83788b,0x584f70,0x3b405f];
export const grounds={castle:16,observatory:15,pagoda:12.5,ropeway:14,fuel:19};

export function landBuilding(c,s,cam,item,fog,night,limit,image,frontage,wallLevel){
  const {key,z,width,offset}=item,d=item.subject.d,depth=grounds[key];
  if(!image?.parts||z+depth<=1.95||c.globalAlpha<.01)return false;
  const W=image.width,H=image.height,u=width/W,start=centre(d),floor=height(d);
  const tangent=slope(d+depth*.5),cut=1.95-z;
  const alpha=c.globalAlpha,power=alpha*night*clamp(1-fog);
  const veil=round(clamp(fog)*12)*.83/12,air=fogColors[round(clamp(night)*4)];
  const tone=col=>veil&&col.length===7?tint(parseInt(col.slice(1),16),air,veil):col;
  // Cache each station on the lot. Several independent layers can meet
  // at one corner without rounding their projections differently.
  const stations=new Map();
  function at(m){
    if(!stations.has(m)){
      const p=cam.project(z+m),grade=height(d+m)-floor;
      const x=p.x+(start-centre(d+m)+offset+tangent*m)*p.f;
      stations.set(m,{x,y:p.y+grade*p.f,f:p.f,grade});
    }
    return stations.get(m);
  }
  function point(x,y,m){
    const p=at(m);
    return {x:p.x+(x-W/2)*u*p.f,y:p.y-(H-y)*u*p.f,f:p.f};
  }
  const a=point(W,0,max(cut,0)),b=point(W,0,depth);
  if(max(a.x,b.x)<leftEdge-4||min(point(0,0,max(cut,0)).x,point(0,0,depth).x)>rightEdge+4)return false;

  function front(name,m,x=0,y=0,w=W,h=H){
    if(m<cut)return;
    const p=point(x,y,m),q=point(x+w,y+h,m);
    const xx=round(p.x),yy=round(p.y),ww=round(q.x)-xx,hh=round(q.y)-yy;
    if(q.x<leftEdge||p.x>rightEdge||q.y<0||p.y>=limit||ww<1||hh<1)return;
    c.drawImage(toned(image.parts[name],fog,night),x,y,w,h,xx,yy,ww,hh);
  }
  function flank(material,x,start,end,top,bottom,ground=false){
    if(end<=cut)return;
    const near=max(cut,start),p=point(x,H,near),q=point(x,H,end);
    if(q.x<=max(leftEdge,p.x)||p.x>rightEdge||max(p.y-(H-bottom)*u*p.f,q.y-(H-bottom)*u*q.f)<0)return;
    const skip=(near-start)/(end-start);
    const wall=wallLevel(sideArt(material),(q.x-p.x)/(1-skip));
    const y=(H-bottom)*u;
    frontage(c,toned(wall,fog,night),p,q,(H-top)*u,y+(ground?at(near).grade:0),
      skip,-1,limit,y+(ground?at(end).grade:0));
  }
  // Clip each edge against the same near plane as the wall strips. A
  // projecting eave can remain visible after its entrance is behind us.
  function surface(col,...vertices){
    let p=vertices.at(-1);
    c.beginPath();
    for(const q of vertices){
      if((p[2]<cut)!==(q[2]<cut)){
        const t=(cut-p[2])/(q[2]-p[2]);
        const v=point(mix(p[0],q[0],t),mix(p[1],q[1],t),cut);
        c.lineTo(round(v.x),round(v.y));
      }
      if(q[2]>=cut){
        const v=point(...q);c.lineTo(round(v.x),round(v.y));
      }
      p=q;
    }
    c.fillStyle=tone(col);c.closePath();c.fill();
  }
  function slab(left,right,y,start,end,col){
    surface(col,[left,y,start],[right,y,start],[right,y,end],[left,y,end]);
  }
  function edge(x,y,start,end,h,col){
    surface(col,[x,y,start],[x,y,end],[x,y+h,end],[x,y+h,start]);
  }
  function beam(x,y,m,v,w,n,col,size){
    if(m<cut||n<cut)return;
    const a=point(x,y,m),b=point(v,w,n);
    if(max(a.y,b.y)<0||max(a.x,b.x)<leftEdge||min(a.x,b.x)>rightEdge)return;
    line(c,a.x,a.y,b.x,b.y,tone(col),max(1,round(size*u*min(a.f,b.f))));
  }
  function lamp(x,y,m,rx,ry,col,intensity){
    if(power<.04||m<cut)return;
    const p=point(x,y,m);
    if(p.x+rx*u*p.f<leftEdge||p.y+ry*u*p.f<0)return;
    light(c,p.x,p.y,rx*u*p.f,ry*u*p.f,col,power*intensity);
  }
  function roof(left,right,y,start,end,temple=false){
    const rise=temple?10:13,inset=temple?17:12;
    // Soffit, sloped tile bed and continuous upturned lower course.
    slab(left,right,y+3,start,end,temple?"#472539":navy);
    if(z+start<70&&start>=cut&&point(right,y+10,start).y>0){
      const beamColor=temple?"#844144":"#575571";
      const centre=(left+right)*.5;
      for(let x=left+3;x<right-1;x+=6){
        // Fan the rafter tails towards the corner of the gallery.
        const root=mix(x,centre,.26);
        const run=temple?2.3:.95;
        surface(beamColor,[x,y+3,start],[x+2,y+3,start],[root+2,y+3,start+run],[root,y+3,start+run]);
      }
      beam(left+2,y+4,start,right-3,y+4,start,temple?"#ba6b4d":steel,.8);
    }
    surface(blue,[right,y,start],[right,y,end],[right-inset,y-rise,end-.8],[right-inset,y-rise,start+.8]);
    if(z+start<78)for(let k=1;k<12;k++){
      const z=mix(start,end,k/12);
      beam(right,y,z,right-inset,y-rise,mix(start+.8,end-.8,k/12),k%3===0?steel:navy,.54);
    }
    flank(temple?"templeTile":"tile",right,start,end,y-5,y+7);
  }

  c.save();
  c.beginPath();c.rect(leftEdge,0,rightEdge-leftEdge,limit);c.clip();
  slab(3,W+7,H+.5,0,depth,"#19122f43");
  if(key==="castle"){
    // Six tapering stone courses support a terrace. The turrets sit in
    // front of the progressively inset floors of the central keep.
    for(let i=5;i>=0;i--){
      const y=115+i*6,x=148+3*i;
      flank("course"+i,x,1.4,16,y,y+6,i===5);
      if(i)slab(x-3,x,y,1.4,16,steel);
    }
    front("stone",1.4,0,115,W,36);
    slab(18,148,115,1.4,16,blue);
    for(let i=0;i<6;i++)slab(134,148,115,2+i*2,2.08+i*2,navy);
    for(let i=0;i<4;i++){
      const right=[133,127,120,110][i],y=97-23*i,m=2.4+i*1.1;
      flank("keep",right,m,16-m,y,y+21);
      roof(166-right-9,right+9,y,m,16-m);
      front("keep"+i,m,0,max(0,y-26),W,47);
    }
    flank("keep",150,1.6,6.8,98,117);
    roof(103,159,98,1.6,6.8);
    front("turrets",1.6,0,76,W,43);
    front("gate",1.4,45,82,77,41);
    for(let j=0;j<7;j++){
      const m=(6-j)*.2,y=123+4*j,x=72-2*j;
      slab(x,166-x,y,m,m+.2,steel);
      edge(166-x,y,m,m+.2,4,navy);
      front("gate",m,x,y,166-2*x,4);
    }
    for(const x of [67,98])lamp(x,114,1.4,18,16,warm,.63);
  }else if(key==="pagoda"){
    flank("course4",110,1,11.5,179,191,true);
    slab(17,111,179,1,11.5,blue);
    front("steps",1,13,179,102,12);
    front("spire",6.25,53,0,23,42);
    for(let i=4;i>=0;i--){
      const y=41+i*28,r=18+i*4,e=39+i*5;
      const room=6.25-r*u,lip=6.25-e*u;
      flank("temple",64+r+2,room,depth-room,y+4,y+28);
      if(i<4)flank("templeRail",64+r+7,room,depth-room,y+20,y+28);
      front("room"+i,room,0,y,W,29);
      roof(64-e,64+e,y,lip,depth-lip,true);
      front("roof"+i,lip,0,y-11,W,21);
      for(const x of [64-r+7,64+r-7])lamp(x,y+15,room,17,15,warm,i===4?.78:.31);
    }
  }else if(key==="observatory"){
    // Set the two labs back from the main rotating drum. Separate the
    // shutter, forward telescope barrel and the visitor gallery.
    flank("wings",145,5.6,15,81,120,true);
    front("wings",5.6,0,50,145,70);
    for(const x of [16,129])lamp(x,54,5.6,13,11,"#ff3939",.9);
    flank("tower",116,.8,8,59,120,true);
    front("tower",.8,37,59,80,61);
    slab(57,95,95,0,.8,navy);
    beam(57,94,0,95,94,0,steel,1.5);
    for(const x of [58,94])beam(x,95,0,x,103,.8,blue,1.1);
    front("dome",3.4,32,14,93,49);
    front("scope",1.5,13,0,62,52);
    slab(31,124,63,0,8,navy);
    flank("deck",124,0,8,57,72);
    front("deck",0,28,56,100,17);
    lamp(76,102,.8,41,29,warm,.53);
  }else if(key==="ropeway"){
    // The cable and cabin use different positions from the station. The
    // crossarm, rear trestle and diagonal bracing carry two steel ropes.
    front("pylon",12,0,0,40,H);
    for(let y=18;y<104;y+=15){
      beam(20+y/12,y,12,20+y/12,y+14,9,navy,1.6);
      beam(20+y/12,y,9,20+y/12,y+14,12,blue,1.5);
    }
    front("pylon",9,0,0,40,H);
    for(const x of [7,29])beam(x,15,9,x+113,70,1.5,navy,1.7);
    edge(66,41,8,9.4,20,"#85343b");
    edge(66,45,8,9.4,8,blue);
    edge(66,55,8,9.4,2,"#f7be91");
    front("gondola",8,28,20,42,46);
    flank("lodge",159,1.5,14,52,118,true);
    flank("balcony",165,1.5,14,75,90);
    // A thick continuous bed of snow rolls over the timber gable.
    slab(70,169,57,1.5,14,wood);
    surface(snow,[119,11,1.5],[169,53,1.5],[169,53,14],[119,11,14]);
    for(let k=1;k<7;k++)beam(119,12,1.5+k*1.7,169,53,1.5+k*1.7,"#aec3d8",1);
    flank("frost",169,1.5,14,50,65);
    front("lodge",1.5,68,7,104,112);
    front("snow",1.1,69,107,103,14);
    front("snow",9,0,107,69,14);
    lamp(119,44,1.5,22,22,warm,.69);
    lamp(114,100,1.5,42,23,warm,.56);
  }else if(key==="fuel"){
    // An open forecourt separates the pumps and bollards from the service
    // bay. Two rows of braces support the cantilevered enamel canopy.
    slab(1,136,94,0,19,"#57415285");
    flank("garage",123,11.6,19,48,94,true);
    front("shop",11.6,12,47,114,47);
    slab(6,117,88,2.1,9.4,steel);
    edge(117,88,2.1,9.4,6,navy);
    front("island",2.1,5,87,113,7);
    for(const m of [8.4,3.1]){
      for(const x of [36,101])edge(x,39,m,m+.7,49,wood);
      front("posts",m,16,34,100,54);
      for(const x of [32,91])flank("pump",x,m-.6,m+.34,56,89);
      front("pumps",m-.6,14,55,84,35);
    }
    slab(0,127,40,1.5,12,"#74515a");
    for(const x of [10,40,70,100]){
      slab(x-3,x-1,40,1.5,12,navy);
      for(const m of [2,6,10]){
        slab(x,x+15,40,m,m+.85,navy);
        slab(x+1,x+14,40,m+.13,m+.6,"#ffedbe");
      }
    }
    flank("awning",127,1.5,12,22,40);
    front("canopy",1.5,0,22,128,20);
    front("bollards",1.6,0,77,W,17);
    edge(131,25,0,.61,69,navy);
    front("sign",0,99,0,58,H);
    for(const x of [18,79,110])lamp(x,40,1.5,26,23,warm,.65);
    lamp(128,19,0,39,28,"#ff673b",.73);
  }
  c.restore();
  if(s.inside||fog>=.95||z<1.95||z>=155)return false;
  const target=point(W*.5,H*.45,0);
  const focus=max(14,target.y);
  return round(width*target.f)>=39&&focus<limit&&onWindshield(target.x,focus);
}
