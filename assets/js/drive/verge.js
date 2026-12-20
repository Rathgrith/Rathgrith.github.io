import { area, branchAt, canopyWeights, ease, hash, plantingAt, sectorAt, tunnel, warAt } from "./road.js";
import {depthPainter} from "./relief.js";
import {biomeHeights,paintBiomes} from "./biome-art.js";

// Heights are in metres. All of these silhouettes rest at bottom centre.
const flowersAndStones = {
  buttercups:.44, daisies:.36, sedge:.52, fern:.64, scree:.39,
  frostRock:.42, straw:.49, cinders:.32, fallen:.22, petals:.21
};
export const vergeHeights={...flowersAndStones,...biomeHeights};

// The original canvas identities and aspect ratios are shared by the
// windscreen, mirrors and album. Give the nearest branches twice the detail.
export function refineTrees(shapes) {
  let c, seed=1977;
  const {sin,cos,PI,round,abs,max,min,sqrt}=Math;
  const random=n=>((seed=Math.imul(seed,1664525)+1013904223>>>0)*n/4294967296)|0;
  const painter=depthPainter();
  function layer(depth){c=painter.layer(depth);}
  function start(key,w,h,depth=0) {
    const canvas=shapes[key]||(shapes[key]=document.createElement("canvas"));
    canvas.width=w;
    canvas.height=h;
    c=painter.start(canvas,depth);
  }
  const box=(x,y,w,h,col)=>{
    c.fillStyle=col;
    c.fillRect(round(x),round(y),w,h);
  };
  function line(x,y,u,v,col,w=1) {
    const n=max(1,Math.ceil(max(abs(u-x),abs(v-y))));
    c.fillStyle=col;
    for(let j=0;j<=n;j++)c.fillRect(round(x+(u-x)*j/n),round(y+(v-y)*j/n),w,w);
  }
  function oval(x,y,rx,ry,col) {
    c.fillStyle=col;
    for(let j=-ry;j<=ry;j++) {
      const w=round(rx*sqrt(1-j*j/(ry*ry)));
      c.fillRect(round(x)-w,round(y)+j,w*2+1,1);
    }
  }

  const bark=["#1c2037","#372739","#533241","#774451","#a96154","#ce8c62"];
  const green=["#1a2b43","#243d4b","#315352","#42695a","#648153","#8e9c50","#b9b862","#ffe59a"];
  const cherry=["#482948","#723455","#a74968","#cf627e","#ed8190","#ff9d9f","#ffc9b2","#fff0d0"];
  const maple=["#43263e","#732d46","#9d3642","#c14534","#df5b32","#fa8439","#ffb849","#ffe497"];
  const snow=["#314466","#435d80","#6787ab","#84a6bf","#aad0dc","#c5e3e8","#def2f1","#fff9df"];
  const needles=["#172339","#1d3246","#234651","#2a5858","#39705b","#5c8558","#8c9d52","#c4c677"];

  // Tapered branches, forks, fissures, and partly buried roots.
  function branch(x,y,u,v,w,bend) {
    const n=round(max(abs(u-x),abs(v-y)));
    for(let pass=0;pass<3;pass++) {
      for(let j=0;j<=n;j++) {
        const t=j/n,r=max(0,round(w*(1-t*.95)));
        const h=round(y+t*(v-y)+bend*4*t*(1-t));
        const a=round(x+t*(u-x));
        if(!pass)box(a-r,h-r,2*r+1,2*r+1,bark[0]);
        else if(pass===1&&r>0)box(a-r+1,h-r+1,2*r-1,2*r-1,bark[2]);
        else if(r>1&&j%8)box(a-r+1,h-r+1,r-1,1,bark[j%4===0?4:3]);
      }
    }
  }
  function trunk(x,base,top,w) {
    for(let y=top;y<=base;y++) {
      const t=(y-top)/(base-top), root=t**8;
      const a=x+round(w*.32*sin(6*t));
      const r=round(w*(.62+t*.32+1.3*root));
      box(a-r,y,r*2+1,1,bark[0]);
      box(a-r+1,y,max(1,round(r*1.6)),1,bark[1]);
      const warm=round(.66*r+.9*sin(17*t));
      box(a-r+2,y,max(1,warm),1,bark[t>.74?3:2]);
      if(y%7)box(a-r+2,y,1+random(2),1,bark[t>.7?4:3]);
      if(y%5)box(a+round(r*.29),y,1,1,bark[2]);
    }
    for(let i=0;i<w*2;i++) {
      const u=x-random(w)+2,v=base-random(base-top-4);
      line(u,v,u+random(3)-1,v-3-random(7),bark[random(4)]);
    }
    line(x-w*.7,base-9,x-2*w,base-1,bark[4]);
    line(x+2,base-8,x+1.6*w,base-1,bark[2],2);
    for(let i=0;i<16;i++)box(x-w*2+random(4*w),base-random(3),2+random(4),1,green[random(3)]);
  }

  // Each crown is assembled from sprays with a lit upper rim and a cool
  // lower plane. Vary their heights and leave gaps for light and branches.
  function spray(x,y,r,h,palette,sun) {
    oval(x,y,r,h,palette[max(0,sun-2)]);
    for(let row=4;row>=-4;row--) {
      const spread=sqrt(1-(row/4.4)**2);
      for(let j=-r*spread;j<r*spread;j+=3+random(4)) {
        const a=round(x+j+random(5)-2),b=round(y+row*h/4+random(5)-2);
        const k=max(0,min(6,round(sun-.93*row/2-j*.79/r+random(3)*.57-.6)));
        const size=3+random(4);
        oval(a,b,size,size-2,palette[k]);
        box(a-size+1,b-size+2,3,1,palette[k+1]);
        for(let n=0;n<5;n++) {
          const u=a+random(size*2+5)-size-2,v=b+random(size+4)-size;
          const tone=palette[max(0,min(7,k+random(3)-1))];
          box(u,v,1+random(3),1+random(2),tone);
        }
        if(k>3&&random(4)===0) {
          box(a-2,b-1,3,1,palette[7]);
          box(a-1,b-2,1,3,palette[6]);
        }
      }
    }
  }
  function broadleaf(name,palette) {
    start(name,200,178,.09);
    // Back branches remain visible through the gaps in the foreground.
    for(const [x,y] of [[20,86],[58,74],[85,47],[123,66],[157,78],[182,89]]) {
      branch(101,123,x,y,3,1);
      branch(100+(x-100)*.64,130+(y-130)*.64+4,x+random(23)-11,y-16,2,-3);
    }
    layer(0);
    trunk(100,177,78,9);
    branch(98,133,29,89,4,7);
    branch(70,121,57,97,2,-3);
    branch(98,126,78,63,5,-5);
    branch(101,132,145,55,5,1);
    branch(100,141,172,83,4,5);
    branch(135,117,145,87,2,2);
    branch(143,112,166,108,2,3);
    layer(.078);
    for(const [x,y,r,h,tone] of [
      [53,89,31,18,1],[110,85,39,19,1],[152,85,26,18,1],
      [28,86,17,11,2],[71,96,21,12,1],[130,94,26,15,2],[170,76,18,13,2],
      [40,68,24,16,3],[150,60,25,16,2],[93,65,31,19,2],[67,57,29,20,3],
      [127,44,29,21,3],[64,38,20,14,3],[99,32,29,18,4]
    ]){
      if(x===28||x===40||x===127)layer(x===28?-.018:x===40?-.108:-.046);
      spray(x+random(7)-3,y+random(9)-4,r,h,palette,min(4,tone+random(2)));
    }
    layer(-.153);
    for(const [x,y] of [[27,96],[43,101],[149,99],[170,99]]) {
      if(random(4))spray(x+random(11)-5,y,8+random(7),5+random(3),palette,1+random(2));
    }
    // A few isolated leaves around the rim soften the cutout.
    for(let i=0;i<55;i++) {
      const x=14+random(170),y=95+random(35);
      if(random(3)===0)box(x,y,2,1,palette[2+random(4)]);
    }
    if(name!=="tree")for(let i=0;i<49;i++) {
      const x=32+random(132),y=i<24?112+random(59):173+random(5);
      box(x,y,1+random(3),1,palette[3+random(4)]);
    }
    layer(0);
    for(let i=0;i<8;i++) {
      const x=87+random(25),y=172+random(6);
      line(x,y,x+random(13)-6,y-random(10),green[2+random(3)]);
    }
  }
  broadleaf("tree",green);
  broadleaf("maple",maple);
  broadleaf("sakura",cherry);

  // A staggered spiral of cedar boughs, each with a broken fringe. Snow
  // sits on the upper face and sags between the branch tips.
  function cedar(frost) {
    const w=frost?124:108,h=frost?216:202, mid=w/2;
    start(frost?"snowpine":"pine",w,h);
    trunk(mid,h-1,55,5);
    layer(.006);
    for(let i=0;i<=12;i++) {
      if(i===5||i===10)layer(i===5?-.007:-.023);
      const crown=4+round((h-66)*i/12),width=(w/2-7)*(.11+.89*i/12);
      const fall=round(11+i*2.5);
      for(const side of [-1,1]) {
        const len=round(width*(.82+random(19)/100));
        const hue=side<0?1:0;
        for(let j=0;j<=len;j++) {
          const t=j/len, x=mid+j*side;
          const y=crown+round(fall*(1-(1-t)**1.35))+random(4)-1;
          const l=round((1-t)*24)+3+random(4);
          box(x,y,1,l,needles[hue]);
          box(x,y,1,max(2,round(l*.61)),needles[hue+1]);
        }
        for(let j=1;j<=len;j+=2) {
          const t=j/len, x=mid+j*side;
          const y=crown+round(fall*(1-(1-t)**1.35));
          const light=1+hue+random(3);
          const d=2+random(6);
          line(x,y-1,x+side*d,y+random(6)+3,needles[light],2);
          line(x,y+4,x+side*(d-1),y+d+5,needles[max(0,light-1)]);
          if(i===12) {
            const edge=y+round((1-t)*22);
            line(x,edge,x+side*d,edge+d,needles[hue+1],2);
            line(x,edge+1,x+side*(d-2),edge+d+2,needles[hue]);
          }
          if(random(3)===0)line(x,y,x+side*3,y+4,needles[light+1]);
          if(frost) {
            const rim=y-2+random(3);
            box(x-1,rim,4,4+random(5),snow[hue+1]);
            box(x-1,rim-1,4,3+random(4),snow[hue+3]);
            box(x-2,rim-2,4,3,snow[5+hue]);
            if(random(3)===0)box(x-1,rim-3,2,2,snow[7]);
          } else if(side<0&&random(3)===0)box(x-1,y-1,3,1,needles[6]);
        }
      }
    }
    // Shorter boughs project towards the eye, breaking up the centre seam.
    layer(-.018);
    for(let i=2;i<13;i++) {
      if(i===6||i===10)layer(i===6?-.052:-.082);
      const y=6+round((h-65)*i/12);
      const d=i%3===0?-1:1;
      const dx=round(d*i*.55);
      for(let j=0;j<10+i;j++) {
        const x=mid+round(dx*j/(10+i))+random(3)-1;
        const w=round((1-j/(11+i))*(i*.64+1));
        box(x-w,y+j,w*2+1,2,needles[1]);
        box(x-w,y+j,w+1,1,needles[3]);
        if(frost&&j>2) {
          box(x-w,y+j,2*w+1,2,snow[3]);
          box(x-w,y+j,w+1,2,snow[5]);
          if(random(3)===0)box(x-w,y+j,2,2,snow[7]);
        } else if(random(3)===0)box(x-w,y+j,2,1,needles[5]);
      }
    }
    if(frost) {
      layer(0);
      oval(mid,212,25,3,snow[3]);
      oval(mid-2,211,19,2,snow[6]);
    }
  }
  cedar(false);
  cedar(true);

  const hay=["#3d3840","#595041","#76633f","#a17b42","#bd9554","#dbae5d","#f1ce85","#fff1b9"];
  function grass(x,y,r,h,n,p=green) {
    for(let j=0;j<n;j++) {
      const u=x+random(r)-r/2;
      const len=5+random(h-4), bend=random(h)-h/2+len*.09;
      const k=min(5,random(4)+round(len/h*2));
      line(u,y,u+bend*.29,y-len*.63,p[max(0,k-2)],2);
      line(u+bend*.29,y-len*.63,u+bend,y-len,p[k]);
      if(len>h*.7)box(u+bend,y-len,2,1,p[k+1]);
    }
  }
  function leaf(x,y,side,r,k) {
    for(let i=0;i<=r;i++) {
      const a=x+i*side,b=y-round(i*.49+3*sin(i*PI/r));
      const w=round(sin(i*PI/r)*r*.34)+i%2;
      box(a,b-w,1,w*2+1,green[k]);
      box(a,b-w,1,w,green[k+1]);
      if(i%4===1)line(a,b,a+side*2,b-w,green[min(6,k+2)]);
    }
    line(x,y,x+r*side,y-r*.5,green[max(1,k-1)]);
  }
  start("grass",112,74,.18);
  grass(54,73,49,52,116,hay);
  layer(0);
  for(let i=0;i<24;i++) {
    const x=28+random(57),side=x<57?-1:1;
    const u=x+side*random(17),v=16+random(32);
    line(x,73,u,v,hay[3+i%3]);
    for(let j=0;j<14;j++) {
      const a=u+round(j*.55)*side,b=v-j;
      box(a,b,1+random(3),2,hay[4+random(3)]);
      if(j%2===0)box(a-1,b,1+random(3),1,hay[7]);
    }
  }
  layer(-.22);
  grass(55,73,60,27,70,hay);

  start("hydrangea",108,64,.15);
  for(let j=0;j<76;j++)leaf(17+random(75),35+random(34),j%2?1:-1,8+random(10),random(4));
  for(const [x,y,r] of [[19,31,13],[34,20,13],[61,18,16],[87,39,12],[28,45,11],[53,36,12],[72,40,10]]) {
    if(x===19||x===87)layer(x===19?.052:-.118);
    const p=random(2)?["#302957","#51427e","#8156a5","#be81bf","#ebaddd","#ffead9"]:
      ["#263663","#354985","#5769a8","#7d9bdd","#b0d9f5","#f0fffa"];
    oval(x,y,r,r-2,p[0]);
    for(let i=0;i<110;i++) {
      const dx=random(2*r+1)-r,dy=random(2*r+1)-r;
      if(dx*dx+dy*dy>r*r)continue;
      const a=x+dx,b=y+dy,k=max(0,min(4,round(2.2-(dx+dy)*.14)));
      box(a-2,b,4,2,p[k]);
      box(a-1,b-1,2,4,p[k]);
      box(a-1,b-1,2,1,p[k+1]);
      if(i%5===0)box(a+1,b,1,1,p[5]);
    }
  }
  layer(-.21);
  for(let j=0;j<12;j++)leaf(17+random(75),58+random(8),j%2?1:-1,8+random(8),1+random(3));

  start("sunflower",136,90,.1);
  for(let i=0;i<7;i++) {
    if(i)layer((i%3-1)*.16);
    const x=13+i*18,y=13+random(26);
    line(x,y,x+2,89,green[1],3);
    line(x,y,x+2,89,green[4]);
    for(let j=0;j<4;j++)leaf(x,y+18+j*10,(i+j)%2?1:-1,12+random(7),2+random(3));
    oval(x,y,10,9,"#c7682c");
    for(let j=0;j<14;j++) {
      const a=j*PI/7;
      line(x,y,x+cos(a)*11,y+sin(a)*10,j%2?"#ffbc39":"#ffde56",2);
    }
    oval(x,y,6,6,bark[1]);
    oval(x-1,y-1,5,5,bark[3]);
    oval(x,y,4,4,bark[2]);
    for(let j=0;j<9;j++)box(x-3+random(7),y-4+random(7),1,1,hay[4]);
  }
  layer(-.19);
  grass(67,89,116,23,72);

  function rock(x,y,r,frost,ash) {
    const p=ash?["#211e30","#3c3543","#554450","#745b54","#a18169"]:
      ["#263047","#3f475a","#5e6471","#83827c","#b8ad90"];
    for(let j=0;j<=r;j++) {
      const w=round(sqrt(1-(j/r)**2)*r*1.36),a=x-w+round(j*.3);
      box(a,y-j,2*w+1,1,p[0]);
      box(a,y-j,round(1.4*w),1,p[1]);
      box(a,y-j,w,1,p[2]);
      if(j>r*.43)box(a,y-j,round(w*.67),1,p[3]);
      if(j>r*.73)box(a,y-j,w+1,1,p[4]);
      if(frost&&j>r*.53) {
        box(a-1,y-j,2*w+3,2,snow[3]);
        box(a-1,y-j,w+4,1,snow[6]);
      }
      if(w>3&&j<r*.68)box(a+random(w),y-j,2,1,p[1+random(4)]);
    }
  }
  for(const key of Object.keys(flowersAndStones)) {
    const flowers=key==="daisies"||key==="buttercups";
    const stones=key==="frostRock"||key==="scree"||key==="cinders";
    const low=key==="petals"||key==="fallen";
    const h=low?17:stones?28:42;
    start(key,80,h,.16);
    const dry=key==="fallen"||key==="straw"||key==="cinders";
    const p=dry?hay:green;
    for(let i=0;i<35;i++)box(5+random(67),h-1-random(4),1+random(5),1,p[random(4)]);
    layer(0);
    if(stones) {
      for(const [x,y,r] of [[31,23,15],[55,25,10],[15,26,6],[42,27,4],[68,27,4]]){
        if(x===15)layer(-.31);
        rock(x,y,r,key==="frostRock",key==="cinders");
      }
      if(key!=="frostRock")grass(50,h-1,12,15,14,p);
    } else if(low) {
      grass(41,h-1,55,12,25,p);
      layer(-.21);
      for(let i=0;i<42;i++)box(3+random(72),h-1-random(7),2+random(3),1+random(2),(dry?maple:cherry)[2+random(5)]);
    } else if(key==="fern") {
      grass(40,h-1,42,19,28);
      layer(-.15);
      for(let i=0;i<26;i++)leaf(19+random(42),25+random(18),i%2?1:-1,11+random(10),1+random(4));
    } else {
      grass(40,h-1,47,flowers?22:36,67,p);
      layer(-.18);
      if(flowers)for(let j=0;j<15;j++) {
        const a=10+random(59),b=7+random(23);
        line(a,b,a+random(11)-5,h-1,green[2+random(3)]);
        const tint=key==="daisies"?"#fff4cc":"#ffcb5d";
        box(a-3,b,6,2,tint);
        box(a-1,b-2,2,6,tint);
        box(a-1,b,2,2,key==="daisies"?"#ffaf49":"#bd522a");
      }
      grass(41,h-1,50,12,32,p);
    }
  }
  paintBiomes({start,layer,box,line,oval,random,grass,rock,green,hay,snow});
  painter.finish();
}

// Stands are anchored on the same signed mileage as the smaller verges.
// Farming plots start beyond the railway reservation on the inland side.
function stands(s,add,changing) {
  const first=Math.floor(s.distance/12);
  // Tall rock formations need the renderer's full distance fade. Small
  // plants are already subpixel well before the end of this interval.
  for(let i=first;i<=first+20;i++){
    const d=i*12+3+hash(i*743)*6;
    const gap=d-s.distance;
    if(gap< -3||gap>=232||tunnel(d-9)||tunnel(d+9)||branchAt(s,d-8)!==null)continue;
    const sector=sectorAt(d),kind=area(s,sector).kind;
    if(kind!=="snow"&&kind!=="desert"&&kind!=="fields")continue;
    // Small plants used to enter all at once in a band 113 m away.
    // Treat the rows as individual sites, also at the end of the field.
    const near=ease((130-gap)/34);
    function row(key,at,x,scale,weight=1){
      if(weight>0&&at>=s.distance+1.95&&sectorAt(at)===sector)add(key,at,x,scale,near*weight);
    }
    const war=warAt(s,d)>.35;
    const season=plantingAt(s,d),coats=changing?canopyWeights(s,d):null;
    const winter=coats?.winter??Number(season==="winter");
    for(const side of [-1,1]) {
      const k=i*607+side*49;
      const a=hash(k),b=hash(k+1),q=hash(k+2);
      if(kind==="desert"&&!war) {
        if(a<.38)add(q>.6?"redCliffs":q>.25?"windShelf":"chimneyRock",d,side*(26+18*b),.82+q*.49);
        if(!near)continue;
        if(a>.29)row("dryWash",d+1.6,side*(18+8*b),.83+.21*a);
        if(b>.34)row(a>.52?"brokenLedge":"redShale",d+.8,side*(9.2+q*5),.73+.44*b);
        if(q<.79)row(b>.44?"agave":"sagebrush",d+2.3,side*(6.15+1.7*a),.72+.46*q);
        if(q>.44)row("dryTuft",d+3.7,side*(6.34+2*b),.73+.36*a);
        continue;
      }
      if(!near)continue;
      if(winter&&b<=(war?.31:.7)) {
        const off=kind==="fields"&&side===1?13:6.84+q*1.51;
        row(q>.63?"iceBank":"snowdrift",d,off*side,.73+.44*a,winter);
        if(q>.63&&kind==="snow"&&!war)row("snowdrift",d+2.7,side*(10+5*b),.93+a*.32,winter);
      }
      if(winter<1&&kind==="fields") {
        if(war&&q>.23)continue;
        const off=side===1?13:7.54;
        if(q>.22)row("meadow",d,off*side,.73+.33*b,1-winter);
        if(war||a<.23)continue;
        const spring=coats?.spring??Number(season==="spring");
        const autumn=coats?.autumn??Number(season==="autumn");
        for(let j=0;j<3;j++){
          const at=d+1.4+j*.32,x=side*(off+4.2*(j+1)+b),scale=.93+.15*q;
          row("canola",at,x,scale,spring);
          row("ripening",at,x,scale,autumn);
          row("paddy",at,x,scale,1-winter-spring-autumn);
        }
        for(let j=0;j<2;j++){
          const x=side*(off+17+7.8*j),scale=.89+.17*q;
          row("goldRows",d+4.9,x,scale,autumn);
          row("riceRows",d+4.9,x,scale,1-winter-autumn);
        }
        if(b<.35)row("hayRolls",d+4.5,side*(off+3),.88+a*.32,autumn);
      }
    }
  }
}

// Offset from the 8 m prop grid. Keep shoulders bare near junctions, on
// bridges, around tunnel mouths and on the seaward side of coastal roads.
export function verges(s,add) {
  const changing=s.seasonFade||s.snowPack>0&&s.snowPack<1;
  stands(s,add,changing);
  const first=Math.floor(s.distance/6);
  for(let i=first;i<first+18;i++) {
    const d=i*6+2+hash(i*57)*2;
    const fade=ease((98-(d-s.distance))/21);
    if(!fade||d-s.distance<1.95||tunnel(d-2)||tunnel(d+2)||branchAt(s,d)!==null)continue;
    const kind=area(s,sectorAt(d)).kind;
    if(kind==="bridge"||kind==="city")continue;
    const coast=kind==="water"||kind==="tropical";
    const season=plantingAt(s,d),battle=warAt(s,d)>.42;
    const coats=changing?canopyWeights(s,d):null;
    const snow=coats?.winter??Number(season==="winter");
    for(const side of [-1,1]) {
      if(coast&&side<0)continue;
      const n=hash(i*487+side),q=hash(i*179-side);
      if(n>(battle?.42:kind==="desert"?.49:.74))continue;
      const scale=.72+hash(i*135+side)*.4,x=(5.42+.96*n)*side;
      if(battle){add("cinders",d,x,scale,fade);continue;}
      if(snow)add("frostRock",d,x,scale,fade*snow);
      if(snow===1)continue;
      if(coats&&kind!=="desert"&&q>=.68){
        add("fallen",d,x,scale,fade*coats.autumn);
        add("petals",d,x,scale,fade*coats.spring);
        add("buttercups",d,x,scale,fade*coats.summer);
      }else{
        const key=kind==="desert"?q<.55?"straw":"scree":
          q<.19?"scree":q<.37?"sedge":q<.53?"fern":q<.68?"daisies":
            season==="autumn"?"fallen":season==="spring"?"petals":"buttercups";
        add(key,d,x,scale,fade*(1-snow));
      }
    }
  }
}
