// Panorama cels use one byte per pixel. Camera movement only scrolls the
// painted cels. Twilight and weather recolour them without moving a contour.
import {stagedTexture} from "./preload.js";
import {clamp,ease,hash,mix} from "./road.js";

const {round,floor,max,min,abs,sin,cos}=Math;
const sheets=new Map();
const span=1536;

export function sheet(w,h) {
  const canvas=document.createElement("canvas");
  canvas.width=w;canvas.height=h;
  const c=canvas.getContext("2d"),image=c.createImageData(w,h);
  const dest=new Uint32Array(image.data.buffer),index=new Uint8Array(w*h);
  const bytes=new Uint8Array(32*4),ink=new Uint32Array(bytes.buffer);
  let previous=[];
  function rect(x,y,a,b,id){
    x=round(x);y=round(y);
    const x1=max(0,x),x2=min(w,x+round(a));
    if(x1>=x2)return;
    for(let v=max(0,y);v<min(h,y+round(b));v++)index.fill(id,v*w+x1,v*w+x2);
  }
  function pixel(x,y,id){
    x=round(x);y=round(y);
    if(y>=0&&y<h&&x>=0&&x<w)index[y*w+x]=id;
  }
  function render(colors){
    if(colors.length===previous.length&&colors.every((n,i)=>n===previous[i]))return canvas;
    previous=colors;
    for(let i=0;i<colors.length;i++) {
      const n=colors[i],p=(i+1)*4;
      bytes[p]=n>>16;bytes[p+1]=n>>8;bytes[p+2]=n;bytes[p+3]=255;
    }
    for(let i=0;i<index.length;i++)dest[i]=ink[index[i]];
    c.putImageData(image,0,0);
    return canvas;
  }
  return {w,h,rect,pixel,render};
}

function random(seed) {
  return ()=>hash(++seed);
}

// Wind stretches the small folds much further along the cloud than across
// it. A few differently sized plumes form the peaks of each bank. Broken
// bands on the shadow side tie the crests together into one continuous mass.
function noise(x,y,seed){
  const i=floor(x),j=floor(y),dx=ease(x-i),dy=ease(y-j);
  const n=i+1747*j+seed;
  return mix(mix(hash(n),hash(n+1),dx),mix(hash(n+1747),hash(n+1748),dx),dy)-.5;
}
const overcast=stagedTexture(function*(){
  const t=sheet(span,178);
  // A weather front hangs down from above. Rain clouds have broader,
  // darker folds and a silver underside instead of sunlit tops.
  for(let x=0;x<span;x++){
    if(x&&x%144===0)yield;
    const limit=round(105+noise(x/147,1,67)*35+noise(x/38,4,31)*13+noise(x/14,6,57)*6);
    for(let y=0;y<limit;y++){
      const density=noise(x/138,y/39,345)+.5*noise(x/38,y/11,327)+.23*noise(x/13,y/4,27);
      const q=density*.57+y*.005;
      t.pixel(x,y,q<.16?6:q<.37?5:q<.53?4:q<.7?3:2);
    }
  }
  yield;
  return clouds(2,t);
});

function clouds(layer,t=sheet(span,layer===0?94:178)) {
  const rng=random(451+layer*1273);
  const r=n=>floor(n*rng());
  function bank(x,y,w,h) {
    const base=t.h-y;
    const seed=r(100000),crest=.22+.56*rng(),lean=(rng()-.9)*.76;
    const plumes=[];
    for(let i=0;i<13;i++){
      const u=i===0?crest:rng();
      const size=i===0?1:(.17+rng()*.67)*(1-.94*abs(u-crest));
      plumes.push([u,size,.035+size*(.09+.18*rng())]);
    }
    // Secondary billows sit on the rising and falling flanks. Their
    // crests keep a large bank from acquiring perfectly straight sides.
    for(let j=0;j<11;j++) {
      const u=.03+j*.093;
      let height=0;
      for(const [center,size,width] of plumes.slice(0,13)) {
        const z=abs(u-center)/width;
        height=max(height,size*max(0,1-z*z)**.76);
      }
      if(height>.18)plumes.push([u,height+hash(j+seed)*.24,.037+hash(j+seed*9)*.064]);
    }
    const heights=[];
    for(let j=0;j<w;j++) {
      const u=j/w;
      let height=.11;
      for(const [center,size,width] of plumes){
        const z=abs(u-center)/width;
        height=max(height,size*max(0,1-z*z)**.76);
      }
      const burble=noise(j*.085,1,seed)*h*.20+noise(j*.23,9,seed)*h*.105;
      heights.push(max(0,h*height*ease(min(u,1-u)*9)+burble));
    }
    for(let j=0;j<w;j++){
      const height=heights[j];
      const floorY=round(base+noise(j*.022,29,seed)*h*.22+noise(j*.1,39,seed)*4);
      for(let i=0;i<=height+3;i++){
        const row=base+i-floorY;
        const dx=lean*row+noise(row*.071,11,seed)*9+noise(row*.29,37,seed)*3;
        const px=round(x+j+dx);
        const big=noise((px+i*.37)/27,(floorY-i)/11,seed);
        const detail=noise((px+i*.13)/7,(floorY-i)/4,seed+153);
        const rough=noise(px*.52,i*.43,seed+17);
        const curl=big*.76+detail*.27+rough*.13;
        const depth=height-i+detail*5+rough*2;
        if(depth<0)continue;
        const light=i/h*.69+.18+curl;
        let col=light>.84?2:light>.68?3:light>.49?4:light>.32?5:6;
        if(depth<.11*h+curl*6&&col>3)col=3;
        if(depth<.043*h+curl*5)col=2;
        if(depth<1+max(0,detail)*3.5&&i>height*.24)col=1;
        if(i<1+abs(detail)*3)col=3;
        t.pixel(px,floorY-i,col);
      }
    }
    for(let j=0;j<30;j++){
      const n=2+r(w*.16);
      const px=x+r(w*1.21)-w*.16,py=base+r(h*.26)-h*.19;
      const tint=j%5?3+r(3):2;
      t.rect(px,py,n,1,tint);
      if(n>12)t.rect(px+4,py-1,n*.62,1,tint);
    }
    for(let j=0;j<6;j++)t.rect(x+r(w*.75),base+1+r(7),r(w*.12)+3,1,j%3?4:3);
  }
  const banks=[
    [[42,42,204,35],[275,19,166,22],[391,34,116,13],[645,25,167,29],[828,37,112,15],
      [985,29,281,13],[1250,45,173,28],[1389,19,121,17]],
    [[52,94,287,77],[247,86,209,49],[412,105,75,11],[530,128,239,44],
      [858,93,290,67],[1145,58,202,67],[1324,129,202,43]],
    [[42,70,237,29],[308,52,180,31],[573,73,205,32],[710,81,310,29],
      [997,59,198,29],[1235,78,302,38]]
  ];
  for(const b of banks[layer])bank(...b);
  for(let i=0;i<17;i++){
    const x=r(span),y=r(t.h-16),size=6+r(52);
    t.rect(x,y,size,1,4);t.rect(x+size*.48,y-1,size*.3,1,i%2?2:3);
  }
  return t;
}

// Converging radial erosion channels on a truncated volcanic cone. The same
// channels break up the snow line and continue below it as dark rock gullies.
function volcano() {
  const t=sheet(416,89);
  for(let y=0;y<t.h;y++) {
    const ry=y/t.h;
    const width=8+y*(1.04+ry*1.12);
    const reach=width+5;
    for(let x=-floor(reach);x<=reach;x++) {
      const u=x/width,drift=sin(y*.13)*1.1+sin(y*.42)*.55;
      const ridge=(x+drift)/(1+y*.025);
      const rag=hash(y*261+x)*1.9+cos(x*.7)*1.16;
      if(y<3.4-abs(x)*.32+rag*.5||abs(u)>1+(rag+sin(y*.19+x*.1)*2.2)/width)continue;
      const flute=sin(ridge*.75)+.58*sin(ridge*1.4)+.44*sin(ridge*3.1)+.36*cos(ridge*.28);
      const light=flute*.45-u*.95+rag*.16+sin(y*.36+ridge)*.11;
      const snow=16+5*flute+7*sin(ridge*.31)+8*abs(u)+rag*2;
      let id=light<-.53?1:light<0?2:light<.59?3:light<1.08?4:5;
      if(y<snow||y<snow+13&&flute>.9)id=light<-.2?6:light<.39?7:light<.95?8:9;
      if(id<6&&y>31+rag*3+flute*3)id+=10;
      if(y>53+rag*4+flute*3)id=10;
      t.pixel(x+208,y,id);
    }
  }
  return t;
}

// A continuous distant chain beneath the main peak, including a saddle for
// the bay. Higher passes substitute a broken wall of snow-striped rock.
function range(kind) {
  const t=sheet(span,kind==="alpine"?112:65),s=random(kind==="near"?221:1133);
  const mesas=kind==="mesa",alpine=kind==="alpine",isles=kind==="isles";
  const knots=[];
  for(let x=-22;x<span+60;) {
    const step=12+floor(s()*42);
    const base=15+cos(.027*x)*7+sin(.036*x)*5;
    const y=alpine?26+s()*56:mesas?11+s()*38:isles?5+s()*23:kind==="near"?base*.71+12*s():base+11*s();
    knots.push([x,y]);x+=step;
  }
  let i=0;
  for(let x=0;x<span;x++){
    if(x>knots[i+1][0])i++;
    const [l,a]=knots[i],[u,b]=knots[i+1];
    const v=(x-l)/(u-l),facing=a<b;
    const f=mesas?ease((v-.32)*3):alpine?v:ease(v);
    const rag=sin(x*.14)*1.7+sin(x*.43)+hash(x)*1.8;
    const size=round(mix(a,b,f)+rag+(alpine?12*abs(sin(x*.051))+5*cos(x*.11):0));
    const y=t.h-size;
    t.rect(x,y,1,size,facing?3:2);
    if(alpine) {
      const crease=6*sin(.47*x)+sin(.13*x)*9+3*sin(x*.79)+rag;
      const depth=max(0,size-54+crease);
      t.rect(x,y,1,depth,facing?8:6);
      if(crease>3)t.rect(x,y+depth,1,max(0,crease*.88),facing?7:4);
      if(sin(x*.53)>.48)t.rect(x,y+depth+2,1,9+abs(crease),facing?4:1);
    } else if(mesas) {
      for(let j=0;j<4;j++)if(size>8+j*8)t.rect(x,y+4+j*8,1,1+j%2,j%2?4:5);
      if(sin(.74*x)>.71)t.rect(x,y+2,1,size*.52,1);
    } else {
      if(sin(x*.31)>.47)t.rect(x,y+1,1,abs(b-a)*.57,4);
      if(isles&&hash(x)>.66)t.rect(x,y-3,1,4,1);
    }
    t.rect(x,t.h-min(size*.36,14+8*sin(x*.02)),1,35,10);
  }
  return t;
}

// These silhouettes are deliberately different from roadside sprites. Sparse
// lights form settlements around sheltered inlets instead of a dotted line.
function shoreline() {
  const t=sheet(span,38),rng=random(734);
  for(let x=0;x<span;x++){
    const size=round(5+sin(x*.021)*6+cos(x*.057)*3+8*ease(sin(x*.012))+.9*sin(x*.19)+rng()*2.2);
    const y=t.h-size;
    t.rect(x,y,1,size,2);
    if(size>8&&rng()>.69){
      const height=1+floor(rng()*6);
      t.rect(x,y-height,1,height+2,1);
      t.rect(x-1,y-height*.5,3,height*.7+1,1);
    }
    if(size>5&&rng()>.77)t.rect(x,y+3,1,size*.4,3);
  }
  for(let i=0;i<21;i++) {
    const cx=floor(rng()*span),count=3+floor(13*rng());
    for(let j=0;j<count;j++){
      const x=cx+j*5+floor(rng()*4);
      const h=1+floor(4*rng()),y=t.h-h-1;
      t.rect(x,y,5,h+1,3);t.rect(x-1,y-1,6,1,1);
      t.rect(x+1,y,1+floor(rng()*2),1,4+j%3);
      t.rect(x+5,y+1,1,1,6);
    }
  }
  return t;
}

function skyline(far) {
  const t=sheet(span,98),rng=random(far?7123:841);
  const pick=n=>floor(n*rng());
  for(let x=0;x<span;){
    const w=7+pick(19),h=round((far?15:6)+(.36+.64*ease(.4+.62*cos(x*.019)))*(17+pick(far?50:36)));
    const y=t.h-h,split=round(x+w*(.22+rng()*.25));
    t.rect(x,y,w,h,2);t.rect(x,y,split-x,h,3);t.rect(x,y,w,1,4);
    if(pick(3)>0)t.rect(x+2,y-3,w*.46,3,2);
    if(pick(4)===0){
      t.rect(x+3,y-11,1,11,2);t.rect(x+3,y-11,1,1,7);
    }
    if(pick(2))t.rect(split,y,1,h,1);
    const cell=2+pick(3);
    for(let v=y+3;v<t.h-1;v+=4) {
      if(cell===4)t.rect(x+1,v,w-2,2,1);
      for(let u=x+1;u<x+w-2;u+=cell) {
        if(pick(4)>0)t.rect(u,v,cell-1,1,pick(5)>2?5+pick(2):u<split?4:1);
      }
    }
    x+=w-2+pick(far?5:14);
  }
  // Open steelwork with two observation decks and aircraft lights.
  if(!far)for(const x of [737]) {
    let brace=x;
    for(let j=0;j<t.h-19;j++){
      const u=round(1+j*j*.0025);
      t.pixel(x-u,j+19,2);t.pixel(x+u,j+19,2);
      const next=x+round(u*sin(j*.48));
      t.rect(min(brace,next),j+19,1+abs(next-brace),1,3);
      brace=next;
      if(j%7===0)t.rect(x-u,19+j,2*u+1,1,2);
    }
    t.rect(x,6,1,20,3);
    for(const y of [6,12,18])t.pixel(x,y,7);
    for(const [y,w] of [[31,5],[54,10]]){
      t.rect(x-w,y,2*w+1,5,1);t.rect(x-w,y+1,2*w+1,1,5);
      t.rect(x-w-1,y-1,2*w+3,1,3);
      for(let i=-w;i<w;i+=3)t.pixel(x+i,y+3,6);
    }
  }
  if(!far)for(const x of [252,1369]) {
    // A taller paired office tower with a slot cut into its crown.
    for(const off of [0,19]) {
      const y=10+(off?10:0),u=x+off;
      t.rect(u,y,18,t.h-y,1);t.rect(u,y,5,t.h-y,3);
      t.rect(u,y,18,2,4);t.rect(u+7,y-3,6,3,2);
      t.rect(u+11,y-9,1,6,2);t.pixel(u+11,y-9,7);
      for(let j=y+6;j<t.h;j+=4){
        t.rect(u+1,j,16,1,2);
        for(let k=2;k<17;k+=4)if(pick(3))t.rect(u+k,j,3,1,4+pick(3));
      }
    }
    t.rect(x+6,38,24,7,2);t.rect(x+6,39,24,2,5);
  }
  return t;
}

function swell() {
  const t=sheet(span,134),rng=random(2079);
  for(let n=0;n<2660;n++){
    const z=rng(),y=round(z*z*t.h),x=round(span*rng());
    const size=round(2+z*z*rng()*39);
    const id=rng()<.54?1:2;
    t.rect(x,y,size,1,id);
    if(id===1&&size>8) {
      t.rect(x+size*.23,y+1,size*.59,1,3);
      if(rng()<.4)t.rect(x+size*.32,y-1,size*.31,1,4);
    }
    if(y>30&&rng()>.63)t.rect(x+size+1,y,1+rng()*5,1,id);
  }
  return t;
}

const artists={
  swell,
  high:()=>clouds(1),low:()=>clouds(0),overcast,
  mountain:volcano,near:()=>range("near"),range:()=>range("hills"),pass:()=>range("alpine"),
  mesas:()=>range("mesa"),isles:()=>range("isles"),
  shore:shoreline,skyline:()=>skyline(true),city:()=>skyline(false)
};

export function skyArt(name,palette) {
  if(!sheets.has(name))sheets.set(name,artists[name]());
  return sheets.get(name).render(palette);
}
