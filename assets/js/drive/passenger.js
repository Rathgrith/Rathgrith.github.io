// Flat, unlit materials for the passenger fascia. All coordinates are local
// texels, including the stamped lettering, lock cylinder and folded paper.
const W = 340;
const ink = "#0c0c1a", rubber = "#1b1929", edge = "#61516a";
const alphabet = {
  S:[15,16,16,14,1,1,30], R:[30,17,17,30,20,18,17],
  A:[14,17,17,31,17,17,17], I:[31,4,4,4,4,4,31],
  B:[30,17,17,30,17,17,30], G:[15,16,16,23,17,17,15]
};

function stamp(c,text,cx,y) {
  const start=cx-Math.floor((text.length*7-2)/2);
  // The lower edge of the compressed grain catches the light.
  for(const [dy,colour] of [[1,"#675365"],[0,"#201c30"]]) {
    c.fillStyle=colour;
    for(let i=0;i<text.length;i++) {
      const rows=alphabet[text[i]];
      if(!rows) continue;
      for(let v=0;v<7;v++) for(let u=0;u<5;u++) {
        if(rows[v] & (16>>u)) c.fillRect(start+i*7+u,y+dy+v,1,1);
      }
    }
  }
}

function material(height,paint) {
  const canvas=document.createElement("canvas");
  canvas.width=W; canvas.height=height;
  const c=canvas.getContext("2d",{alpha:false});
  const fill=(x,y,w,h,colour)=>{
    c.fillStyle=colour;
    c.fillRect(x,y,w,h);
  };
  let seed=height;
  const random=n=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return Math.floor(seed*n/4294967296);
  };
  // Close-grained moulded vinyl. The pattern stays fixed to the surface.
  const glove=height===100;
  fill(0,0,W,height,glove?"#292438":"#392e43");
  for(let y=0;y<height;y+=2) {
    fill(0,y,W,2,"rgba(11,10,25,"+(.3*y/height)+")");
  }
  for(let i=0;i<height*68;i++) {
    const x=random(W),y=random(height);
    fill(x,y,1+random(2),1,i%2?"#110e211c":"#ce91a010");
  }
  paint(c,fill,random);
  return canvas;
}

function upper(c,fill,random) {
  fill(0,0,W,1,"#765a71");
  fill(0,1,W,2,"#58435b");
  fill(0,3,W,2,"#493950");
  fill(0,5,W,4,"#a4788916");
  // Folded seam, alternating needle holes and slightly compressed thread.
  fill(0,9,W,1,"#251f31");
  fill(0,10,W,1,"#523e52");
  for(let x=2;x<W;x+=7) {
    fill(x,6,6,1,"#211c2d"); fill(x+1,6,4,1,random(2)?edge:"#685365");
  }
  stamp(c,"SRS AIRBAG",80,28);
  fill(0,49,W,2,"#211d2d");
  fill(0,51,W,1,"#514054");

  // Mahogany veneer under a narrow lacquered lip. The grain bends around
  // a pair of small knots, rather than repeating a tiled noise pattern.
  fill(0,53,W,20,ink);
  fill(0,54,W,1,"#896572");
  fill(0,55,W,14,"#633941");
  for(let x=0;x<W;x++) {
    const wave=Math.sin(x*.065)+.7*Math.sin(x*.15);
    const a=(x-91)/22, b=(x-243)/31;
    for(let j=1;j<13;j+=2) {
      const bow=(j-6)*(.5*Math.exp(-a*a)+.36*Math.exp(-b*b));
      const y=Math.round(55+j+wave*.52+bow+.53*Math.sin(x*.05+j));
      if(y<56||y>68) continue;
      fill(x,y,1,1,j%4===1?"#472a38":"#764345");
    }
  }
  for(let i=0;i<162;i++) fill(random(W),56+random(12),2+random(13),1,
    i%2?"#dfa07421":"#230f2526");
  fill(0,55,W,1,"#9e6661");
  fill(0,56,W,3,"#eebc9930");
  fill(0,67,W,2,"#26142666");
  fill(0,69,W,1,"#95706c");
  fill(0,70,W,1,"#3b2837");
  fill(0,73,W,1,"#514054");
  fill(0,74,W,1,rubber);
}

function lid(c,fill) {
  fill(0,0,W,3,ink);
  fill(0,3,W,1,"#655169");
  fill(0,4,W,2,"#41354d");
  for(let y=6;y<96;y++) {
    const inset=Math.max(0,y-85);
    for(const x of [inset,336-inset]) {
      fill(x,y,3,1,ink);
      fill(x+3,y,1,1,"#46384c");
    }
  }

  // Recessed rectangular paddle. A shallow finger well sits below the hinge.
  for(let y=0;y<26;y++) {
    const dx=Math.max(0,4-y,y-20);
    fill(116+dx,16+y,108-2*dx,1,y===25?edge:y===24?"#443a50":ink);
    if(y>1&&y<22) fill(118+dx,16+y,104-2*dx,1,y<19?rubber:"#292638");
  }
  fill(121,19,68,19,ink);
  fill(122,20,66,10,"#483e50");
  fill(123,20,64,1,"#897078");
  fill(124,21,62,2,"#5b5061");
  fill(123,28,64,2,"#322d41");
  fill(126,30,58,1,"#241e30");
  fill(125,36,60,1,"#201e30");
  fill(191,20,1,17,"#43374a");
  for(const [radius,col] of [[10,ink],[9,edge],[8,"#242033"],[7,"#91848a"],[6,"#554e61"]]) {
    for(let j=-radius;j<=radius;j++) {
      const half=Math.round(Math.sqrt(radius*radius-j*j));
      fill(204-half,28+j,half*2+1,1,col);
    }
  }
  fill(201,22,7,1,"#c8b6a7");
  fill(202,24,4,9,"#827787");
  fill(203,24,2,9,ink);
  fill(205,29,1,3,ink);
  fill(17,92,306,1,"#44384e");
  fill(12,93,316,5,ink);
  fill(13,98,314,1,"#463950");
  fill(0,99,W,1,rubber);

  // The corner of a creased touring map caught in the lower seam.
  for(let x=0;x<84;x++) {
    const y=74+Math.floor(x/13)+Math.floor(x/28);
    fill(46+x,y,3,96-y,ink);
  }
  for(let x=0;x<84;x++) {
    const y=74+Math.floor(x/13)+Math.floor(x/28);
    fill(47+x,y+1,1,93-y,x<28?"#b79c85":x<56?"#927774":"#c1a386");
    fill(47+x,y+1,1,1,"#dfb999");
    const river=Math.round(85+3*Math.sin(x*.11)-Math.sin(x*.24));
    fill(47+x,river,1,3,"#647f88");
    if(x>7&&x<59) fill(47+x,81+Math.floor(x*.2),1,1,"#974e4e");
    if(x>52) fill(47+x,93-Math.floor((x-52)*.34),1,1,"#974e4e");
  }
  fill(75,79,1,15,"#dfb898");
  fill(102,81,1,13,"#6d535b");
  fill(103,81,1,13,"#deb597");
  fill(88,88,4,4,"#9e514b");
  fill(89,89,2,2,"#e7bb94");
  fill(45,92,88,2,"#18172866");
}

let textures;
export function passengerTextures() {
  if(!textures) textures={pad:material(75,upper),glove:material(100,lid)};
  return textures;
}
