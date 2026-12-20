// A cast concrete portal at 75 texels/m. Three opaque pieces keep even the
// smallest projected opening completely clear of paint and texture filtering.
import {box,line} from "./sky.js";
import {area,hash,seasonWeights,snowAt,sectorAt} from "./road.js";
import {lens} from "./cabin.js";
import {leftEdge,rightEdge} from "./frame.js";

const ink="#211f33",soot="#393447",seam="#554a5c",steel="#726d7b";
const stone="#918793",pale="#b9a9a2",edge="#dccbb5",cream="#ffedc2";
const rust="#954e3f",amber="#ffb84e",teal="#356164";
const {round,floor}=Math;

function texture(w,h,seed,paint){
  const base=document.createElement("canvas");
  base.width=w;base.height=h;
  const c=base.getContext("2d");
  const rect=(x,y,w,h,color)=>box(c,x,y,w,h,color);
  const rule=(x,y,u,v,color,n=1)=>line(c,x,y,u,v,color,n);
  const rand=n=>floor(hash(++seed)*n);
  function bevel(x,y,w,h,face,top=edge,bottom=seam,n=2){
    rect(x,y,w,h,bottom);rect(x,y,w-n,h-n,top);rect(x+n,y+n,w-2*n,h-2*n,face);
  }
  function bolt(x,y){
    rect(x-2,y-2,5,5,seam);rect(x-2,y-2,4,4,pale);
    rect(x-2,y-2,3,1,cream);rect(x-1,y,3,1,steel);
  }
  function concrete(x,y,w,h){
    rect(x,y,w,h,stone);
    for(let v=y;v<y+h;v+=50){
      const dy=Math.min(50,h+y-v);
      rect(x,v,w,dy,["#948a90","#91838a","#968a89","#968b90"][rand(4)]);
      rect(x,v,w,2,"#6d6473");rect(x,v+2,w,1,pale);
      for(let u=x;u<x+w;u+=126){
        const dx=Math.min(126,w+x-u);
        rect(u,v,2,dy,"#706776");rect(u+2,v,1,dy,pale);
        if(dx<30||dy<25)continue;
        for(const a of [u+14,u+dx-14]){
          rect(a-3,v+12,6,5,pale);rect(a-3,v+11,6,5,steel);
          rect(a-2,v+11,4,3,seam);rect(a-1,v+16,2,rand(dy-16),"#48364e2a");
        }
      }
    }
    for(let i=0;i<w*h/130;i++){
      rect(x+rand(w-4),y+rand(h-2),1+rand(4),1+rand(2),rand(2)?"#42314c32":"#ffe4bd38");
    }
    for(let i=0;i<w/5;i++)rect(x+rand(w-5),y,1+rand(4),3+rand(h*.7),"#31314214");
  }
  paint({rect,rule,rand,bevel,bolt,concrete,c});
  // Suppress crawling mortar lines in the distance. All levels are prepared
  // once, while the landscape itself still uses nearest-neighbour sampling.
  const levels=[base];
  for(let j=1;j<=3;j++){
    const copy=document.createElement("canvas");
    copy.width=round(w/2**j);copy.height=round(h/2**j);
    copy.getContext("2d").drawImage(levels[j-1],0,0,copy.width,copy.height);
    levels.push(copy);
  }
  return levels;
}

// 青山トンネル. Relief lettering on the bronze dedication tablet.
const nameplate=[
  [16,254,16,254,16,511,130,254,130,254,134],
  [16,16,16,16,273,273,273,273,273,511,257],
  [128,128,128,224,152,134,129,128,128,128,128],
  [0,0,192,32,0,1,2,4,24,224,0],
  [32,16,254,4,8,16,56,84,146,273,16],
  [0,72,72,72,72,72,73,137,138,268,0]
];
function lintel({rect,rule,bevel,bolt,concrete}){
  concrete(0,0,1008,150);
  // Coping cap, expansion joints, rain stains and the recessed inner lip.
  rect(0,0,1008,23,"#27213547");
  bevel(0,0,1008,14,pale,edge,soot,3);
  for(let i=1;i<8;i++)rect(i*126,0,3,12,steel);
  rect(0,15,1008,3,seam);
  rect(0,18,6,132,pale);rect(1001,18,7,132,seam);
  bevel(94,102,820,48,steel,pale,soot,3);
  bevel(111,111,786,39,seam,stone,ink,3);
  rect(148,126,712,24,soot);rect(150,138,708,12,ink);
  rect(150,130,708,2,"#5e5060");
  for(let i=0;i<10;i++)rect(150+i*71,114,2,22,soot);
  // Galvanised feed and two signal hoods. Green lenses stay above the lintel.
  rect(126,78,756,10,"#35283c60");rect(126,76,756,6,seam);rect(126,76,756,2,pale);
  for(const x of [126,226,277,731,782,882]){
    bevel(x-5,70,10,18,steel);bolt(x,74);
  }
  for(const x of [126,882]){
    rect(x-3,80,8,33,seam);rect(x-2,80,2,33,pale);
    bevel(x-33,94,66,45,soot,stone,ink,3);
    bevel(x-27,99,54,33,ink,seam,steel);
    rect(x-22,105,44,21,"#177966");rect(x-19,108,38,15,"#69efa6");
    rect(x-16,110,32,7,"#c6ffb5");rect(x-23,103,46,3,"#184a4b");
    for(let i=-15;i<=15;i+=5)rect(x+i,108,1,15,"#357c6d52");
    bevel(x-31,93,62,9,steel,pale,ink);
    for(const y of [105,128])bolt(x-30,y);
  }
  rect(319,32,376,73,"#2f203b78");
  bevel(313,25,382,76,seam,pale,soot,4);
  bevel(320,31,368,63,"#383740","#bea77c",ink,3);
  for(const x of [331,677])for(const y of [42,83])bolt(x,y);
  nameplate.forEach((glyph,i)=>{
    glyph.forEach((bits,y)=>{
      for(let k=0;k<9;k++)if(bits&(256>>k)){
        const u=343+55*i+5*k,v=40+4*y;
        rect(u+1,v+2,5,4,ink);rect(u,v,5,4,cream);
      }
    });
  });
  // Diagonal gussets at the ends of the header.
  for(const side of [-1,1]){
    const x=504+side*307;
    rule(x,97,x+side*24,116,soot,5);rule(x,95,x+side*24,114,pale,3);
  }
}

function jamb({rect,rule,rand,bevel,bolt,concrete},left){
  concrete(0,0,150,420);
  // Use local coordinates measured inwards from the outside of either pier.
  const x=(u,w)=>left?u:150-u-w;
  const bar=(u,y,w,h,color)=>rect(x(u,w),y,w,h,color);
  const plate=(u,y,w,h,...colors)=>bevel(x(u,w),y,w,h,...colors);
  bar(0,0,6,420,left?pale:seam);
  bar(94,0,56,420,steel);bar(94,0,3,420,pale);
  bar(111,0,39,420,seam);bar(111,0,3,420,stone);
  bar(146,0,4,420,soot);bar(105,0,4,420,soot);
  for(let y=17;y<224;y+=35){
    bar(114,y,31,2,soot);bar(114,y+2,31,1,steel);
    bolt(x(122,1),y+8);
  }
  // Ceramic skirting, with a glazed horizontal green course.
  plate(5,194,90,196,steel,edge,soot);
  for(let j=0;j<14;j++)for(let k=0;k<3;k++){
    const v=196+j*13,u=7+k*29;
    const tile=j===2||j===3?[teal,"#47777b","#456a71"]:["#b3aa9e","#b4aa9d","#a69997"];
    bar(u,v,28,12,tile[rand(3)]);bar(u,v,28,1,"#ffeccb67");
    bar(u+27,v+1,1,11,"#5944513a");
    if(!rand(3))bar(u+1,v+1,7+rand(14),2,"#fff4d329");
    if(!rand(4))bar(u+rand(21),v+10,5,2,"#52435c42");
  }
  for(let i=0;i<39;i++){
    const dy=rand(63);
    bar(8+rand(81),378-dy,1+rand(4),dy,"#4b374520");
  }
  bar(6,191,88,6,soot);bar(6,191,88,2,pale);
  // Downpipe with joining sleeves, pipe straps and a rectangular drain.
  bar(15,0,19,382,"#2b263a69");bar(11,0,17,380,seam);
  bar(12,0,12,380,steel);bar(14,0,4,380,pale);bar(17,0,2,380,edge);
  for(const y of [35,143,268,348]){
    plate(6,y,27,10,steel,pale,soot);bar(10,y,17,3,edge);bolt(x(30,1),y+5);
    bar(11,y+10,17,4,"#34253f57");
    for(let j=0;j<4;j++)bar(12+rand(12),y+10,1+rand(3),1+rand(12),"#974e3447");
  }
  plate(3,377,92,43,seam,stone,ink,3);
  plate(9,384,78,29,ink,soot,stone);
  for(let k=14;k<85;k+=8)bar(k,386,3,23,steel);
  bar(11,395,74,2,steel);
  // Telephone and electrical access. The illuminated handset is on the
  // driving side, the opposite box has a louvred door and red beacon.
  plate(39,98,49,83,soot,pale,ink,3);
  if(left){
    bevel(44,103,39,40,"#147561",edge,teal);
    rule(54,114,72,132,cream,4);
    rect(51,111,9,12,cream);rect(53,109,9,6,cream);
    rect(65,129,11,8,cream);rect(72,126,6,9,cream);
    bevel(44,147,39,29,rust,amber,ink);rect(53,153,19,3,cream);
    rect(71,163,6,9,soot);
  }else{
    plate(44,105,39,70,stone,pale,ink);
    for(let i=0;i<5;i++)bar(49,114+5*i,29,3,seam);
    bar(50,151,5,13,soot);plate(56,84,15,14,"#d94136",amber,rust);
  }
  // Shock guards and down-sloping retroreflective stripes. Each terminates
  // at the vertical arris, never inside the clear width of the roadway.
  plate(96,206,54,214,soot,stone,ink,3);
  bar(101,214,46,195,ink);
  for(let i=0;i<5;i++){
    for(let u=0;u<46;u++){
      const y=214+37*i+floor(u*.61);
      bar(101+u,y,1,18,"#ed9848");bar(101+u,y,1,12,amber);
      bar(101+u,y,1,3,"#ffda88");
    }
  }
  bar(103,214,3,195,"#fff9be42");bar(141,214,6,195,"#49213850");
  for(let i=0;i<64;i++)bar(102+rand(37),214+rand(195),1+rand(6),1,rand(2)?"#2817294a":"#eccdae39");
  for(const y of [210,414])for(const u of [103,142])bolt(x(u,1),y);
  bar(0,416,150,4,"#20193579");
  for(const y of [68,177]){
    plate(115,y,28,20,ink,stone,soot);
    bar(119,y+4,20,12,"#c85135");bar(121,y+5,16,8,amber);
    bar(122,y+5,14,3,cream);
  }
}

const header=texture(1008,150,2,lintel);
const west=texture(150,420,8,pen=>jamb(pen,true));
const east=texture(150,420,18,pen=>jamb(pen,false));

// At the town entrance the cut carries a street; in the hills its stone
// wing walls step down into the bank. At 25 texels/m the foreground masonry
// stays detailed as it passes the side window. Reuse local trees at the crest.
function bank({rect,rule,rand,bevel,c},town,frost,foliage,shapes){
  const w=town?730:1120,base=540,mid=w/2;
  const greens=frost?["#344461","#50647e","#718da1","#b0c9d3","#e5f0ec"]:
    ["#1a2e40","#203f48","#35534e","#547357","#829451"];
  const height=x=>town?207:Math.max(30,round(326+15*Math.cos(x/33)-Math.abs(x-mid)*.53));
  function bush(x,y,r){
    for(let j=0;j<14;j++){
      const u=x+rand(r*2)-r,v=y-floor(j*r/14)+rand(8);
      const a=5+rand(11),k=Math.min(3,floor(j/5)+rand(2));
      for(let i=-a;i<=a;i+=2){
        const dy=round(Math.sqrt(a*a-i*i)*.67);
        rect(u+i,v-dy,2,2*dy+2,greens[k]);
        rect(u+i,v-dy-rand(3),2,3,greens[k+1]);
      }
    }
  }
  const pine=frost?"snowpine":"pine";
  for(let x=55;x<w-48;x+=town?108:55){
    const y=base-height(x)+15;
    const tree=shapes?.[town||!rand(3)?foliage:pine];
    if(tree){
      const h=Math.min(y-5,(town?77:110)+rand(86)),width=round(tree.width*h/tree.height);
      c.drawImage(tree,x-floor(width/2),y-h,width,h);
    }
  }
  for(let x=0;x<w;x+=2){
    const y=base-height(x);
    rect(x,y,2,base-y,greens[1]);
  }
  for(let x=24;x<w-18;x+=20)bush(x,base-height(x)+6,town?11:20);
  if(town){
    rect(0,base-206,w,206,"#584e5b");
    for(let x=0;x<w;x+=84){
      bevel(x,base-205,84,205,"#726673","#9e9090",soot);
      for(let j=0;j<10;j++)rect(x+rand(80),base-205,2+rand(3),rand(145),"#24213724");
      for(let j=1;j<=5;j++)rect(x,base-204+j*32,84,1,seam);
      rect(x,base-235,4,31,soot);rect(x,base-235,1,31,pale);
      for(let j=1;j<12;j++)rect(x+j*7,base-228,2,22,steel);
    }
    for(const y of [235,229,208]){
      rect(0,base-y,w,4,soot);rect(0,base-y,w,1,pale);
    }
    rect(0,base-205,w,10,seam);rect(0,base-205,w,3,stone);
  }else{
    for(let j=0;j<3;j++)for(let x=38;x<w-27;x+=28)
      bush(x,base-height(x)+34+j*30,14+rand(12));
    // Stepped rubble masonry and capstones along the two shoulders.
    for(let side of [-1,1])for(let i=0;i<10;i++){
      const x=mid+side*(162+i*38)-(side<0?38:0);
      const top=base-18*(11-i);
      rect(x,top,38,base-top,soot);
      for(let y=top;y<base;y+=9){
        for(let u=x;u<x+38;){
          const dx=Math.min(38+x-u,12+rand(12));
          const color=[seam,"#514d58","#635967","#615965","#545661"][rand(5)];
          rect(u,y,dx-1,8,color);rect(u,y,dx-1,1,steel);
          rect(u+1,y+2,Math.min(4,dx-1),2,"#fff2c61d");
          u+=dx;
        }
      }
      bevel(x,top-5,38,8,steel,pale,soot);
      for(let k=0;k<5;k++){
        const u=x+rand(31);
        rect(u,top-8,4,10+rand(16),greens[2]);
        rule(u,top-9,u+4,top-13,greens[3],2);
      }
    }
  }
  for(const side of [-1,1]){
    const x=mid+(side<0?-177:168);
    rect(x,base-190,9,190,"#17182971");
    for(let j=0;j<16;j++)bush(mid+side*(199+rand(w/2-244)),base-6,8+rand(15));
  }
}

const banks=new Map();
export function hillside(c,s,p,shapes){
  const {x,y,f}=p, left=round(x-4.72*f),right=left+round(9.44*f),top=round(y-5.6*f);
  if(top<=0&&left<=leftEdge&&right>=rightEdge)return;
  const at=round(s.distance+lens.f/f),kind=area(s,sectorAt(at)).kind;
  const town=kind==="city",{spring,autumn,winter}=seasonWeights(s,at);
  const frost=snowAt(s,at,winter);
  const width=round((town?730:1120)*f/25),h=round(540*f/25),x0=round(x-width*.5),y0=round(y)-h;
  c.save();
  c.beginPath();
  c.rect(x0,y0,width,h);
  c.rect(left,top,right-left,round(y)-top);
  c.clip("evenodd");
  const opacity=c.globalAlpha;
  let total=0;
  function coat(foliage,weight){
    if(weight<.001)return;
    const key=town+"-"+foliage;
    let wall=banks.get(key);
    if(!wall){
      wall=texture(town?730:1120,540,58,pen=>bank(pen,town,foliage==="snowpine",foliage,shapes));
      if(banks.size>=4)banks.delete(banks.keys().next().value);
      banks.set(key,wall);
    }
    // Identical masonry stays opaque while the trees change colour.
    total+=weight;
    c.globalAlpha=opacity*weight/total;
    c.drawImage(wall[f<4?3:f<8?2:f<17?1:0],x0,y0,width,h);
  }
  const dry=(1-frost)/Math.max(.0001,1-winter);
  if(kind==="tropical")coat("palm",1-frost);
  else{
    coat("tree",dry*(1-spring-autumn-winter));
    coat("sakura",dry*spring);
    coat("maple",dry*autumn);
  }
  coat("snowpine",frost);
  c.restore();
}

export function portalFacade(c,p,unit){
  // Reuse the exact integer bounds of the clipping aperture in drawLandscape.
  const left=round(p.x-4.72*unit),right=left+round(9.44*unit);
  const start=round(p.x-6.72*unit),end=round(p.x+6.72*unit);
  const roof=round(p.y-7.6*unit),top=round(p.y-5.6*unit),h=round(p.y)-top;
  const level=unit<12?3:unit<25?2:unit<50?1:0;
  c.drawImage(header[level],start,roof,end-start,top-roof);
  c.drawImage(west[level],start,top,left-start,h);
  c.drawImage(east[level],right,top,end-right,h);
}
