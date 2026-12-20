// Two straight-on textures for the projecting shrine. The gable occupies
// the first 97 rows of the return. The street-facing roof is drawn in 3D.
export function shrineWalls(style,night) {
  const {sin,cos,PI,round,abs,sqrt}=Math;
  const ink=night?"#141327":"#241c32",dark=night?"#251932":"#46273a";
  const wood=night?"#48243a":"#814349",oak=night?"#793d46":"#b86249";
  const gold=night?"#dc8d47":"#ffc46b",gilt=night?"#965435":"#c28141";
  const cream=night?"#fec18a":"#ffebc1",white=night?"#fff1ba":"#fff6cf";
  const red=(night?["#a22c38","#79233e","#774032","#972c36"]:
    ["#da3a31","#a32f3c","#a65433","#c53f32"])[style];
  const edge=night?"#db513a":style===2?"#e28756":"#ff7450";
  const shadow=night?"#541c33":"#8a2c37";
  const cloth=["#3c375b","#254751","#6a3544","#283958"][style];
  const silk=["#625384","#327473","#a0444d","#435a86"][style];
  let seed=4567+style;
  const rnd=n=>((seed=Math.imul(seed,1664525)+1013904223>>>0)*n/4294967296)|0;
  function canvas(w,h) {
    const image=document.createElement("canvas");
    image.width=w;
    image.height=h;
    return image;
  }
  const face=canvas(500,240),end=canvas(350,337);
  let c=face.getContext("2d");
  function box(x,y,w,h,col) {
    c.fillStyle=col;
    c.fillRect(round(x),round(y),w,h);
  }
  function line(x,y,u,v,col,w=1) {
    const n=Math.max(1,Math.ceil(Math.max(abs(u-x),abs(v-y))));
    c.fillStyle=col;
    for(let j=0;j<=n;j++)c.fillRect(round(x+(u-x)*j/n),round(y+(v-y)*j/n),w,w);
  }
  function oval(x,y,r,h,col) {
    for(let i=-h;i<=h;i++) {
      const d=round(r*sqrt(1-i*i/(h*h)));
      box(x-d,y+i,2*d+1,1,col);
    }
  }
  function halo(x,y,r,brightness) {
    if(!night)return;
    const light=c.createRadialGradient(x,y,2,x,y,r);
    light.addColorStop(0,"#ffce64");
    light.addColorStop(.42,"#f56239");
    light.addColorStop(1,"#eb493600");
    c.globalAlpha=brightness;
    box(x-r,y-r,r*2,r*2,light);
    c.globalAlpha=1;
  }
  function crest(x,y,r,col,back) {
    const count=style%2?6:8;
    for(let k=0;k<count;k++) {
      const a=PI*2*k/count;
      oval(x+sin(a)*r*.65,y+cos(a)*r*.65,round(r*.35),round(r*.35),col);
    }
    oval(x,y,round(r*.48),round(r*.48),col);
    oval(x,y,round(r*.34),round(r*.34),back);
    box(x-1,y-1,3,3,col);
  }

  function beam(x,y,w,h) {
    box(x,y,w,h,ink);
    box(x,y+1,w,h-4,shadow);
    box(x,y+1,w,h-6,red);
    box(x,y+1,w,1,edge);
    for(let i=0;i<w/9;i++)box(x+rnd(w-8),y+2+rnd(h-5),3+rnd(6),1,"#411c3444");
  }
  function pillar(x) {
    box(x-11,17,22,170,ink);
    box(x-9,17,18,167,shadow);
    box(x-9,17,13,167,red);
    box(x-8,26,3,148,edge);
    box(x-7,51,1,101,"#ffd08f74");
    for(let i=0;i<30;i++)box(x-8+rnd(16),46+rnd(117),1,2+rnd(13),"#31182938");
    for(const y of [40,162]) {
      box(x-10,y,20,14,dark);
      box(x-8,y+2,16,9,cloth);
      box(x-10,y,20,2,gilt);
      box(x-9,y,13,1,cream);
      box(x-10,y+12,20,1,gold);
      for(const u of [-6,0,6])box(x+u-1,y+5,2,2,gold);
    }
    box(x-12,176,24,10,ink);
    box(x-11,177,22,5,cloth);
    box(x-11,177,18,1,silk);
    // Interlocking bracket arms under the tie beam.
    for(let i=0;i<3;i++) {
      const w=58-i*12,y=17+i*7;
      beam(x-w/2,y,w,10);
      for(const dx of [-w/2,w/2-8]) {
        box(x+dx,y+1,8,6,ink);
        box(x+dx+1,y+1,6,5,cream);
        box(x+dx+2,y+2,3,3,gilt);
      }
    }
  }
  function lattice(x,y,w,h,lit) {
    box(x-6,y-6,w+12,h+13,ink);
    box(x-4,y-4,w+8,h+8,oak);
    box(x-3,y-3,w+6,h+7,wood);
    box(x,y,w,h,lit?(night?"#ffb756":"#f6b071"):night?"#44304b":"#a6655f");
    if(lit) {
      const glow=c.createRadialGradient(x+w*.42,y+h*.49,2,x+w*.5,y+h*.5,h*.7);
      glow.addColorStop(0,night?"#fffad0":"#ffe3a3");
      glow.addColorStop(1,"#d8664b");
      box(x,y,w,h,glow);
      for(let i=0;i<w;i++)box(x+rnd(w),y+rnd(h),1,1,"#fff5aa64");
    }
    for(let i=0;i<=w;i+=9) {
      box(x+i,y,2,h,dark);
      box(x+i,y+1,1,h-2,wood);
    }
    for(let i=0;i<=h;i+=13) {
      box(x,y+i,w,2,dark);
      box(x,y+i,w,1,oak);
    }
    box(x+w/2-2,y-3,5,h+7,dark);
    box(x+w/2-1,y-3,1,h+6,oak);
    box(x-5,y+h+5,w+10,2,oak);
    box(x,y,w,6,"#331f3650");
  }
  function lantern(x,y) {
    box(x-1,22,3,y-22,ink);
    box(x,25,1,y-26,gilt);
    oval(x,y,16,25,ink);
    oval(x,y,15,24,red);
    oval(x,y,13,22,"#f47244");
    oval(x-1,y,11,21,night?"#ffcb6b":"#ffb463");
    oval(x-3,y,7,17,white);
    for(let i=-20;i<=20;i+=4) {
      const w=round(14*sqrt(1-i*i/550));
      box(x-w,y+i,w*2,1,"#982b3d8c");
    }
    crest(x,y,8,shadow,cream);
    for(const dy of [-27,22]) {
      box(x-9,y+dy,19,6,ink);
      box(x-8,y+dy+1,17,1,gilt);
      box(x-6,y+dy+2,6,1,gold);
    }
    box(x-2,y+28,5,9,shadow);
    box(x-1,y+29,2,7,edge);
    halo(x,y,55,.29);
  }
  function base(w,posts) {
    box(0,0,w,240,ink);
    // Wood siding under the eaves.
    for(let x=0;x<w;x+=10) {
      box(x,37,9,145,wood);
      box(x,39,2,143,oak);
      box(x+7,39,2,143,dark);
      for(let j=0;j<14;j++)box(x+rnd(8),42+rnd(117),1,4+rnd(17),"#39223245");
    }
    box(0,38,w,25,"#180f2d6a");
    beam(0,51,w,10);
    beam(0,150,w,13);
    box(0,185,w,8,wood);
    box(0,185,w,2,gilt);
    for(let i=0;i<3;i++) {
      const y=195+i*16;
      for(let x=-30*(i%2);x<w;x+=57) {
        const color=night?"#333045":["#6f6474","#756470","#655d6d"][rnd(3)];
        box(x,y,56,15,color);
        box(x+1,y,54,2,night?"#605066":"#99837c");
        box(x+2,y+13,54,2,"#271e3554");
        for(let j=0;j<12;j++)box(x+1+rnd(51),y+2+rnd(11),1+rnd(4),1,"#291f3840");
      }
    }
    box(0,1,w,20,ink);
    for(let i=0;i<w;i+=13) {
      box(i,2,10,14,shadow);
      box(i,3,8,11,red);
      box(i+1,6,6,8,cream);
      box(i+2,7,4,5,oak);
    }
    beam(0,14,w,13);
    box(0,21,w,2,gilt);
    beam(0,38,w,12);
    for(let x=0;x<w;x+=7)box(x,29,3,6,wood);
    for(const x of posts)pillar(x);
  }
  function rail(x,w) {
    box(x,169,w,9,shadow);
    box(x,170,w,2,edge);
    for(let u=x+3;u<x+w-2;u+=10)box(u,149,3,32,red);
    for(let u=x+6;u<x+w;u+=36) {
      box(u-4,136,8,48,ink);
      box(u-3,137,6,46,red);
      box(u-3,137,1,44,edge);
      oval(u,135,5,4,cloth);
      oval(u-1,134,3,3,gilt);
      box(u-2,131,3,2,cream);
    }
    beam(x,143,w,9);
  }

  base(500,[14,137,363,486]);
  for(const x of [40,388])lattice(x,73,72,66,true);
  for(const x of [164,253]) {
    box(x-3,49,89,134,ink);
    for(let i=0;i<8;i++) {
      box(x+i*10,58,10,118,wood);
      box(x+i*10,58,1,118,oak);
      box(x+i*10+8,58,2,118,dark);
    }
    for(const y of [77,115,164]) {
      box(x,y,80,9,dark);
      box(x,y+1,80,2,oak);
      for(let i=4;i<80;i+=12)box(x+i,y+3,3,3,gilt);
    }
    for(const u of [x+12,x+68]) {
      oval(u,106,5,5,ink);
      oval(u,105,4,4,gilt);
      oval(u-1,104,2,2,gold);
    }
  }
  // Dyed valance above the doors and two rows of embroidered trimming.
  for(let i=0;i<6;i++) {
    const x=151+33*i;
    box(x,36,32,40,cloth);
    box(x+2,37,4,36,silk);
    box(x+21,38,3,36,"#22133460");
    box(x,71,32,2,gilt);
    box(x,73,32,1,cream);
    crest(x+16,57,9,cream,cloth);
  }
  // Braided shimenawa, folded paper strips and a bell pull.
  for(let x=137;x<=363;x++) {
    const t=(x-250)/113,y=round(69-28*t*t);
    const r=round(6-3*t*t);
    box(x,y-r,1,2*r+4,dark);
    box(x,y-r,1,2*r,gilt);
    box(x,y-r,1,r,gold);
    if(x%6===0) {
      line(x-1,y+r,x+3,y-r,oak);
      line(x-2,y+r,x+2,y-r,cream);
    }
  }
  for(const x of [161,191,220,280,309,339]) {
    const y=round(72-28*((x-250)/113)**2);
    for(let j=0;j<3;j++) {
      line(x-4,y+j*8,x+3,y+j*8+3,gold,5);
      line(x+3,y+j*8+3,x-3,y+j*8+7,white,5);
    }
  }
  box(246,36,8,109,wood);
  for(let y=39;y<140;y+=8) {
    line(246,y+5,251,y,cream,3);
    line(246,y+8,251,y+3,red,3);
  }
  oval(250,83,11,10,ink);
  oval(250,82,10,9,gilt);
  oval(247,79,6,5,gold);
  box(242,78,6,2,white);
  box(241,83,18,2,dark);
  box(248,83,4,9,dark);
  box(244,133,12,11,red);
  box(244,135,12,3,gold);
  // Bronze fittings on a cedar offering box and shallow approach steps.
  box(194,145,112,40,ink);
  box(197,147,106,34,wood);
  for(let y=148;y<=178;y+=7) {
    box(199,y,102,2,oak);
    box(199,y+5,102,1,dark);
  }
  for(const x of [198,213,279,294]) {
    box(x,146,7,37,ink);
    for(const y of [153,175])box(x+2,y,3,3,gilt);
  }
  for(const x of [228,250,272])crest(x,165,8,gold,wood);
  beam(189,142,122,12);
  for(let i=0;i<8;i++) {
    const w=148+i*12,x=250-w/2,y=184+i*7;
    box(x,y,w,7,ink);
    box(x,y,w,5,night?"#3d374d":"#786776");
    box(x,y,w,1,night?"#967064":"#dfab86");
  }
  rail(1,147);
  rail(352,147);
  for(const x of [40,460])lantern(x,84);
  if(style%2)for(const x of [111,389])lantern(x,84);
  halo(250,94,91,.12);

  c=end.getContext("2d");
  c.translate(0,97);
  base(350,[14,120,230,336]);
  for(const x of [31,139,247])lattice(x,74,72,65,x===139||night&&style!==2);
  rail(2,346);
  for(const x of [36,314])lantern(x,82);
  if(style===0||style===2)lantern(175,82);

  // The plaster gable is masked a row at a time so both sloping edges
  // meet the roof without antialiasing or an opaque rectangular sky.
  c.resetTransform();
  box(0,0,350,97,night?"#493543":"#e6aa74");
  for(let x=0;x<350;x+=9)box(x,0,2,97,"#4a213744");
  for(let i=-3;i<=3;i++) {
    const x=175+i*44;
    box(x-7,0,14,96,dark);
    box(x-6,0,10,93,red);
    box(x-5,0,2,89,edge);
    beam(x-13,80,26,10);
  }
  beam(0,44,350,11);
  beam(0,86,350,12);
  for(const side of [-1,1]) {
    for(const [dy,w,col] of [[1,14,ink],[3,10,red],[5,2,edge],[11,2,gilt]]) {
      line(174,dy,174+side*175,97+dy,col,w);
    }
  }
  oval(175,54,30,30,dark);
  oval(175,54,28,28,gilt);
  oval(175,54,25,25,cloth);
  crest(175,54,19,gold,cloth);
  crest(175,54,9,cream,cloth);
  for(let y=0;y<97;y++) {
    const edge=round((97-y)*175/97);
    c.clearRect(0,y,edge,1);
    c.clearRect(350-edge,y,edge,1);
  }
  return {face,end};
}
