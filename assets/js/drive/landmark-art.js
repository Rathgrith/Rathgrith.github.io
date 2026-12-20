// Roadside landmarks use the same integer-pixel drawing tools as the
// smaller roadside props. No fonts, network assets or per-frame drawing.
export function paintLandmarks({sprite,box,line,poly,oval,roof,windowPane,rand}, palette) {
  const {ink,shade,blue,slate,night,gold,cream,white,brick,red,coral,
    wood,sand,tan,wall,pink,glass,reflection}=palette;
  const mint="#c2ffea", steel="#9396b6", snow="#d1e6ef", teal="#268895";
  const tracks=[];
  // The larger animated attractions use a half-unit grid for trusses,
  // enamel edging and tiny lights. Keep their original projection ratios.
  let pen;
  function detail(x,y,w,h,col) {
    pen.fillStyle=col;
    pen.fillRect(Math.round(x*2)/2,Math.round(y*2)/2,w,h);
  }
  function stroke(x,y,u,v,col,w=.5) {
    const n=Math.max(1,Math.ceil(2*Math.max(Math.abs(u-x),Math.abs(v-y))));
    for(let i=0;i<=n;i++)detail(x+(u-x)*i/n,y+(v-y)*i/n,w,w,col);
  }
  function disc(x,y,r,col) {
    for(let j=-r;j<=r;j+=.5) {
      const w=Math.round(2*Math.sqrt(r*r-j*j))/2;
      detail(x-w,y+j,2*w+.5,.5,col);
    }
  }
  function loop(name,w,h,count,hz,paint) {
    const frames=[];
    for(let i=0;i<count;i++) {
      const image=sprite(name,w*2,h*2);
      pen=image.getContext("2d");
      pen.scale(2,2);
      frames.push(image);
      paint(i);
    }
    tracks.push({name,frames,hz});
  }
  const point=(x,y,r,i,n)=>[x+Math.round(2*r*Math.sin(2*Math.PI*i/n))/2,
    y-Math.round(2*r*Math.cos(2*Math.PI*i/n))/2];
  function ring(x,y,r,n,col,w=1) {
    for(let i=0;i<n;i++) stroke(...point(x,y,r,i,n),...point(x,y,r,i+1,n),col,w);
  }
  function sparkle(x,y,col) {
    box(x-1,y-1,3,3,col);
    box(x-3,y,7,1,col);
    box(x,y-4,1,9,col);
  }
  function railing(x,y,w,h,metal=shade) {
    box(x,y+h,w,3,ink);
    box(x,y+h,w,1,slate);
    box(x,y,w,2,metal);
    for(let i=0;i<w;i+=6) box(x+i,y,1,h,metal);
  }
  function lantern(x,y) {
    oval(x,y,6,8,"#ff94682e");
    oval(x,y,4,6,brick);
    oval(x,y,3,5,coral);
    box(x-2,y-4,4,8,gold);
    for(const dy of [-6,5]) box(x-2,y+dy,5,2,ink);
    for(const dy of [-3,2]) box(x-3,y+dy,7,1,red);
    box(x-2,y-2,2,4,cream);
  }

  // Preserve the original composite for previews and save each architectural
  // element on transparent pixels for independent depth projection on site.
  function elevations(image){
    const c=image.getContext("2d"),parts=image.parts={};
    return (name,last=false)=>{
      const layer=document.createElement("canvas");
      layer.width=image.width;layer.height=image.height;
      layer.getContext("2d").drawImage(image,0,0);
      parts[name]=layer;
      c.clearRect(0,0,image.width,image.height);
      if(last)for(const part of Object.values(parts))c.drawImage(part,0,0);
    };
  }

  // Open slit dome. The telescope barrel projects beyond the silhouette.
  const observatory=elevations(sprite("observatory",148,120));
  box(3,89,142,31,night);
  box(5,91,137,26,blue);
  for(let x=8;x<141;x+=12) windowPane(x,96,9,16,x<40||x>118);
  railing(2,81,143,7);
  for(const x of [16,129]) {
    box(x,55,2,33,shade);
    line(x,62,x-5,65,blue);
    box(x-5,68,11,1,shade);
    box(x-1,54,4,3,red);
    box(x,54,2,1,white);
  }
  observatory("wings");
  box(38,59,78,61,ink);
  box(39,66,76,51,slate);
  box(40,65,60,52,sand);
  box(43,67,43,49,wall);
  box(49,67,20,49,cream);
  for(let x=43;x<111;x+=12) windowPane(x,76,9,13,x!==91);
  box(39,91,76,4,tan);
  box(38,91,77,2,blue);
  box(63,96,26,24,ink);
  box(65,97,22,18,glass);
  for(const x of [66,77]) windowPane(x,99,9,14,true);
  for(let i=0;i<3;i++) box(60-i*3,114+i*2,32+i*6,1,steel);
  observatory("tower");
  // Draw only the visible upper hemisphere, with a broad cool shadow.
  for(let i=0;i<=41;i++) {
    const hw=Math.round(Math.sqrt(41*41-i*i));
    const y=60-i;
    box(77-hw,y,2*hw+1,1,ink);
    for(const [span,col] of [[1,blue],[.91,slate],[.77,steel],[.65,snow],[.39,white]])
      if(hw)box(78-hw,y,Math.floor(2*hw*span)-1,1,col);
    if(i%10===0) box(79-hw,y,2*hw-3,1,"#71688566");
    if(hw>14) {
      box(77+Math.round(hw*.58),y,1,1,blue);
      box(75+Math.round(hw*.58),y,1,1,snow);
    }
  }
  poly(ink,48,60,50,37,56,24,66,18,83,18,77,25,73,37,72,60);
  poly(shade,51,58,53,34,60,23,67,20,78,20,69,37,68,58);
  line(50,38,58,22,slate,2);
  line(76,25,71,48,steel,2);
  observatory("dome");
  poly(ink,18,14,29,0,72,32,65,49);
  poly(steel,21,14,29,3,69,33,64,45);
  line(29,4,65,31,white,3);
  line(21,12,64,42,blue,3);
  for(const x of [19,28,45,57]) {
    const y=Math.round((x-19)*.71)+11;
    line(x-1,y+1,x+8,y-11,ink,4);
    line(x,y+1,x+9,y-11,slate,2);
    line(x+6,y-8,x+9,y-11,cream,2);
  }
  line(17,12,25,1,night,4);
  line(17,12,24,2,reflection,2);
  sparkle(22,6,white);
  observatory("scope");
  for (const [y,h,col] of [[57,9,ink],[58,5,blue],[58,1,snow],[62,1,slate]])
    box(32,y,90,h,col);
  railing(31,64,93,6);
  for(let x=35;x<120;x+=11) box(x,70,4,1,cream);
  observatory("deck",true);

  // The animated timber mill now lives in waterfront.js.
  loop("waterwheel",148,103,1,7,frame=>{
    box(16,34,119,67,night);
    box(18,33,112,65,wood);
    box(20,38,108,22,wall);
    box(18,36,115,8,tan);
    for(let x=20;x<131;x+=18) {
      box(x,40,4,55,wood);
      box(x,41,1,54,sand);
      if(x<125) {
        windowPane(x+5,45,12,13,x%3===2);
        detail(x+5,45,12,.5,sand);
        for(const j of [8,14])detail(x+j,45,.5,13,tan);
        for(const j of [47,53,56])detail(x+5,j,12,.5,"#8a433e97");
      }
    }
    box(14,60,121,38,ink);
    for(let x=15;x<135;x+=5) {
      box(x,61,4,34,wood);
      box(x,61,1,32,tan);
      detail(x+2,66+x%8,.5,19,shade);
      detail(x+1.5,89-x%9,.5,6,sand);
    }
    roof(10,6,129,31);
    box(22,9,100,1,steel);
    for(let i=0;i<26;i++) {
      const x=11+i*5,u=32+i*3.3;
      stroke(u,7,x,36,night);
      stroke(u-1,7,x-1,36,i<16?steel:slate);
      detail(x,36.5,2,.5,steel);
      detail(x,38,1,.5,slate);
    }
    for(let y=12;y<=34;y+=4) {
      const dx=Math.round((36-y)*.7);
      detail(11+dx,y,126-2*dx,.5,"#30274477");
    }
    roof(8,58,133,8);
    box(83,68,25,29,shade);
    for(let x=85;x<108;x+=3) box(x,69,1,24,sand);
    for(const x of [80,93,106,129]) box(x,68,3,29,night);
    box(84,71,22,9,glass);
    for(const x of [87,94,101]) {
      box(x,73,4,5,reflection);
      stroke(x,75.5,x+3,73,mint);
      detail(x,76,4,.5,teal);
      detail(x,78,4,.5,night);
    }
    windowPane(112,71,15,17,true);
    for(let x=114;x<127;x+=3)detail(x,71,.5,17,wood);
    for(let y=73;y<88;y+=4)detail(112,y,15,.5,tan);
    lantern(79,75);
    for(let y=72;y<80;y+=2)detail(76.5,y,5,.5,red);
    box(11,96,131,5,shade);
    box(76,95,58,2,tan);
    for(let x=16;x<136;x+=14) box(x,99,11,2,blue);
    box(1,92,71,9,glass);
    for(let i=0;i<30;i++) box(rand(66),92+rand(10),3+rand(8),1,[reflection,slate,mint][rand(3)]);
    // Offset back rim and double spokes make the paddles read as a solid drum.
    for (const [x,r,w,col] of [[41,26,6,ink],[41,27,3,wood],[36,26,6,ink],[36,27,3,tan]])
      ring(x,66,r,28,col,w);
    for(let i=0;i<16;i++) {
      const [a,b]=point(37,67,28,i+frame/6,16);
      stroke(36,66,a,b,ink,4);
      stroke(37,67,a,b,tan,2);
      stroke(...point(37,67,10,i+frame/6,16),a,b,wall);
      detail(a-3,b-2,10,5,ink);
      detail(a-3,b-2,8,3,wood);
      detail(a-3,b-2,5,2,b>92?reflection:sand);
      detail(a-2,b-2,4,.5,b>92?mint:wall);
      detail(a-1,b-1,1,1,ink);
    }
    ring(36,66,18,24,wood,3);
    ring(36,66,19,24,sand);
    for(let i=0;i<16;i++) {
      const [x,y]=point(37,67,18,i+frame/6,16);
      detail(x,y,1,1,ink);
      detail(x,y,.5,.5,cream);
    }
    oval(37,67,8,8,ink);
    oval(37,67,6,6,tan);
    oval(36,66,4,4,wood);
    box(33,63,5,5,shade);
    box(33,63,4,1,steel);
    ring(36,66,6,16,wall,.5);
    for(let i=0;i<12;i++)detail(8+i*5,95+(i+frame)%3,3,.5,mint);
    for(let i=0;i<15;i++) box(10+rand(26),88+rand(9),2,1,white);
  });

  // Keep a preview for consumers of makeObjects(). The road view projects
  // the complete wheel, its moving gondolas and the pier in ferris.js.
  loop("ferris",152,162,1,4,frame=>{
    const wheelPoint=(r,i)=>point(75,75,r,i+frame/6,20);
    for(let i=0;i<20;i++) {
      const tint=i%2?teal:red;
      stroke(...wheelPoint(9,i),...wheelPoint(68,i),blue,1);
      stroke(...wheelPoint(12,i),...wheelPoint(55,i+.5),steel);
      stroke(...wheelPoint(31,i),...wheelPoint(45,i+.5),tan);
      stroke(...wheelPoint(45,i+.5),...wheelPoint(31,i+1),tan);
      for(const j of [-.5,.5])stroke(...wheelPoint(66,i),...wheelPoint(55,i+j),shade,1);
      stroke(...wheelPoint(19,i),...wheelPoint(37,i),tint,1);
      detail(...wheelPoint(31,i),1.5,1.5,white);
    }
    for(const [r,w,col] of [[31,.5,tan],[45,1,slate],[55,2,night],[55,1,wall],
      [58,.5,cream],[64,.5,brick],[66,3,ink],[66,2,red],[66,1,cream]])
      ring(75,75,r,80,col,w);
    // The gondolas hang vertically from the rotating truss. Glazed side
    // panels, door rails and vented roofs are drawn on the finer grid.
    for(let i=0;i<20;i++) {
      const [x,y]=wheelPoint(68,i);
      const tint=i%2?teal:red,light=i%2?mint:cream;
      detail(x-1,y-4,3,8,ink);
      detail(x-.5,y-4,1,1,steel);
      detail(x-4,y-3,9,10,ink);
      detail(x-5,y-1,11,6,ink);
      detail(x-4,y,9,5,tint);
      detail(x-4,y-2.5,9,2.5,tint);
      detail(x-4.5,y-1.5,10,.5,light);
      detail(x-3.5,y-.5,8,4,night);
      for(const dx of [-3,.5]) {
        detail(x+dx,y,3,3,i%2?mint:white);
        detail(x+dx,y,3,.5,i%2?reflection:gold);
        stroke(x+dx,y+2,x+dx+1.5,y+.5,snow);
        detail(x+dx+2,y+2.5,1,.5,steel);
      }
      detail(x-4,y+3.5,9,.5,light);
      detail(x-2,y+5,5,1,tint);
      detail(x-.5,y+4,1.5,.5,cream);
      detail(x-3,y+6,7,.5,shade);
      detail(...wheelPoint(55,i),2,2,white);
      detail(...wheelPoint(45,i+.5),1.5,1.5,cream);
      detail(...wheelPoint(66,i+.5),2,1.5,white);
      for(const j of [.25,.75])detail(...wheelPoint(64,i+j),1,1,cream);
    }
    for(const x of [42,102]) {
      stroke(x,153,71,73,ink,9);
      stroke(x+1,153,72,73,brick,7);
      stroke(x+1,153,72,73,coral,4);
      stroke(x+1,153,72,73,cream,2);
      for(let j=0;j<8;j++) {
        const u=x+(71-x)*j/8,v=153-10*j;
        detail(u+1,v,7,1.5,shade);
        detail(u+1,v,5,.5,white);
        detail(u+2,v+2,1,1,brick);
      }
      box(x-4,152,17,10,night);
      box(x-3,153,15,4,blue);
    }
    disc(75,75,14,night);
    disc(75,75,12.5,red);
    disc(75,75,10.5,gold);
    disc(75,75,9,glass);
    for(let j=0;j<16;j++)detail(...point(75,75,11.5,j,16),1,1,white);
    stroke(71,71,79,79,teal);
    stroke(71,79,79,71,teal);
    sparkle(75,75,white);
    // Boarding platform, two ticket windows and an illuminated canopy.
    box(21,145,110,17,ink);
    for(let x=24;x<128;x+=8) {
      windowPane(x,148,7,10,x%3!==0);
      detail(x,148,7,.5,wall);
      detail(x+.5,153,6,.5,steel);
    }
    box(17,143,118,5,brick);
    box(17,143,118,2,gold);
    detail(17,146,118,.5,coral);
    for(let x=18;x<134;x+=5)box(x,143,2,2,white);
    box(65,146,21,16,shade);
    box(67,148,17,14,ink);
    for(const x of [68,77]) {
      detail(x,150,5.5,9,blue);
      detail(x,150,5.5,3,cream);
      detail(x+.5,151,4,1,gold);
      detail(x+1,154,3,.5,night);
      detail(x+1,156,1,1,coral);
    }
    detail(66,146,19,1,mint);
    railing(22,155,35,4);
    railing(94,155,35,4);
  });

  // Backlit fascia lettering drawn from a narrow 5 by 7 signwriter's grid.
  function signText(text,x,y,k,col) {
    const font={
      A:[14,17,17,31,17,17,17], E:[31,16,16,30,16,16,31],
      G:[15,16,16,23,17,17,15], M:[17,27,21,21,17,17,17],
      O:[14,17,17,17,17,17,14], I:[31,4,4,4,4,4,31], L:[16,16,16,16,16,16,31],
      "7":[31,1,2,4,8,8,8]
    };
    for(const ch of text) {
      font[ch].forEach((row,i)=>{
        for(let j=0;j<5;j++)if(row&(16>>j))box(x+k*j,y+k*i,k,k,col);
      });
      x+=6*k;
    }
  }

  // Satellite Arcade. Saturn above a bright pink marquee, rows of cabinets
  // behind the entrance, and a change machine by the door.
  loop("arcade",132,117,4,4,frame=>{
    const rose="#ff577a",violet="#764786",neon="#73eff3";
    box(8,33,116,84,ink);
    box(10,35,112,78,shade);
    box(12,38,108,74,violet);
    box(19,27,94,13,night);
    for(let i=0;i<8;i++) {
      const x=19+12*i, y=28-3*(i%2);
      box(x,y,7,9,ink);
      box(x+2,y+1,3,6,(i+frame)%4===0?white:i%2?rose:mint);
    }
    for(const [r,col] of [[18,night],[16.5,rose],[14,cream],[12.5,red]])
      disc(65,20,r,col);
    disc(62,18,9.5,coral);
    disc(61,15,6.5,gold);
    for(let j=0;j<32;j++)detail(...point(65,20,15.5,j,32),1,1,j%4===frame?white:pink);
    stroke(56,15,60,11,cream,1);
    stroke(60,11,65,10,cream,.5);
    stroke(68,27,74,23,rose);
    stroke(60,29,73,24,gold);
    poly(rose,30,33,36,25,50,20,51,23,42,27,60,23,90,11,79,13,78,11,99,5,95,14,57,30);
    stroke(32,32,96,8,white,2);
    stroke(41,31,90,12,pink);
    stroke(68,22,89,14,white);
    sparkle(94,9,frame%2?mint:white);
    sparkle(34,16,frame%2?white:pink);
    box(2,35,128,32,ink);
    box(4,36,124,28,violet);
    box(5,37,122,25,night);
    for(const y of [37,60]) {
      box(4,y,124,3,rose);
      detail(4,y+2.5,124,.5,brick);
      for(let x=6;x<127;x+=5) {
        const phase=((x-6)/5+(y===37?4-frame:frame))%4;
        box(x,y,3,2,phase===0?white:phase===1?gold:brick);
        detail(x+.5,y+.5,1.5,.5,phase<2?white:coral);
      }
    }
    for(const y of [40.5,58.5])detail(6,y,120,.5,violet);
    signText("GAME",44,45,2,rose);
    signText("GAME",43,44,2,pink);
    signText("GAME",42,43,2,frame===2?mint:white);
    for(let i=0;i<4;i++) {
      const x=42+i*12;
      detail(x,57.5,10,.5,"#fc376fa0");
      detail(x+2,44,5,.5,"#fff4dd80");
    }
    for(const x of [22,109]) {
      for(const d of [-1,1]) {
        line(x,48,x+d*9,48,teal,3);
        line(x,48,x+d*9,48,mint);
      }
      line(x-3,50,x,53,rose,3);
      line(x,53,x+3,50,rose,3);
      sparkle(x,47,frame%2?gold:neon);
      for(const d of [-1,1]) {
        detail(x+d*11,47.5,1,1,mint);
        stroke(x+d*3,53,x+d*7,51,coral,.5);
        detail(x+d*6,45,.5,1.5,white);
      }
    }
    box(4,65,124,6,night);
    box(5,66,122,2,neon);
    box(8,68,116,1,white);
    box(16,72,100,39,ink);
    for(const x of [11,39,90,118]) {
      box(x,71,3,39,rose);
      box(x,71,1,36,pink);
      detail(x-.5,71,.5,38,white);
      detail(x+2,71,.5,38,brick);
      for(const y of [78,90,102])detail(x,y,3,.5,shade);
    }
    for(let i=0;i<5;i++) {
      const x=45+8*i, y=77+(i%2)*3, color=[rose,mint,gold,neon][(i+frame)%4];
      box(x,y,8,29,shade);
      box(x,y,7,2,color);
      box(x+1,y+4,6,8,glass);
      box(x+2,y+5,4,5,(i+frame)%2?reflection:violet);
      box(x+1,y+13,6,1,pink);
      box(x+1,y+17,6,8,ink);
      detail(x+.5,y+1,5,.5,white);
      detail(x+.5,y+2.5,6,.5,blue);
      detail(x+1.5,y+4.5,5,6.5,night);
      detail(x+2,y+5,4,4.5,i%2?violet:glass);
      stroke(x+2,y+6.5,x+4,y+5,reflection);
      detail(x+2+(i+frame)%3,y+7,1,1,color);
      detail(x+2.5,y+9,3,.5,mint);
      // One joystick, two buttons, coin slot and a recessed service panel.
      detail(x+2,y+11.5,.5,2,steel);
      detail(x+1.5,y+11.5,1.5,1,rose);
      detail(x+4,y+12.5,1,.5,gold);
      detail(x+5.5,y+12.5,1,.5,neon);
      detail(x+1,y+14,6,.5,brick);
      detail(x+3,y+15,2,.5,gold);
      detail(x+1.5,y+18,5,5,shade);
      for(const j of [20,21,22])detail(x+2,y+j,4,.5,ink);
      detail(x+.5,y+26,6,1,ink);
    }
    box(18,75,18,28,blue);
    box(19,76,16,26,violet);
    disc(27,87,7,rose);
    disc(25,85,5,coral);
    detail(20,77.5,14,1.5,white);
    stroke(20,93,32,83,night,1);
    stroke(22,92,31,83,white,1.5);
    stroke(26,86,26,90,mint,1);
    stroke(24,88,28,88,mint,1);
    detail(29,81,1,1,cream);
    detail(22,85,1,1,white);
    box(21,97,12,1,pink);
    box(21,99,9,1,pink);
    box(96,79,17,32,slate);
    box(97,80,14,3,gold);
    box(98,85,12,10,ink);
    box(100,87,7,3,reflection);
    box(99,98,10,1,night);
    box(99,101,10,5,blue);
    detail(96,79,.5,30,snow);
    detail(111.5,80,1,30,blue);
    detail(98,80.5,8,.5,white);
    detail(98,82,5,.5,cream);
    detail(99,86,10,6,glass);
    for(const x of [103,106]) {
      detail(x,87,2,4,mint);
      detail(x+.5,87.5,1,3,glass);
    }
    detail(101,87,1,4,mint);
    detail(100,87.5,1,.5,mint);
    detail(99,96,8,.5,cream);
    detail(108,96,2,1,rose);
    detail(99,100,10,.5,steel);
    detail(100,102,8,2.5,ink);
    detail(101,104,6,.5,steel);
    detail(98,108,12,.5,blue);
    box(9,110,114,3,night);
    box(40,110,51,2,steel);
    box(37,114,57,2,slate);
    detail(37,114,57,.5,snow);
    detail(40,110,51,.5,mint);
    for(let x=41;x<91;x+=4)detail(x,111,.5,1,blue);
  });

  // The desert filling station is faded enamel, an old mechanical pump
  // island, and a tall sunburst sign visible well before the canopy.
  const fuel=elevations(sprite("fuel",158,94));
  box(20,48,103,45,ink);
  box(21,50,101,40,tan);
  box(22,54,98,32,wall);
  box(22,79,98,6,brick);
  for(let x=25;x<119;x+=24) windowPane(x,57,20,16,x>=49&&x<97);
  box(50,55,18,36,night);
  box(52,57,14,27,glass);
  box(53,58,12,13,reflection);
  box(53,74,12,9,blue);
  box(14,48,110,5,shade);
  box(15,48,108,2,coral);
  fuel("shop");
  for(const x of [28,93]) {
    box(x,35,8,57,wood);
    box(x,42,6,47,sand);
    box(x,46,3,34,cream);
    box(x,80,7,11,red);
    for(const j of [-1,1])line(x+2,48,x+2+10*j,37,wood,3);
  }
  fuel("posts");
  box(0,22,127,18,ink);
  box(1,23,125,14,brick);
  box(1,23,111,11,red);
  box(1,24,111,2,coral);
  box(1,31,125,4,cream);
  box(1,31,110,2,white);
  box(1,35,110,2,gold);
  for(let x=10;x<115;x+=30)box(x,39,14,2,white);
  for(let i=0;i<18;i++)box(4+rand(99),24+rand(6),rand(3)+1,1,brick);
  fuel("canopy");
  box(124,25,7,69,shade);
  box(124,25,3,69,wall);
  oval(128,19,26,19,ink);
  oval(128,19,24,18,red);
  oval(128,19,22,16,gold);
  oval(128,19,20,14,brick);
  signText("OIL",112,13,2,wood);
  signText("OIL",111,12,2,white);
  for(const y of [40,49]) {
    box(113,y,31,9,shade);
    box(114,y,29,7,cream);
    box(116,y+1,7,5,y===40?red:teal);
    // The two prices on the enamel strips read 107 and 98.
    const digits=y===40?[2,6,2,2,7,7,5,5,5,7,7,1,2,2,2]:[7,5,7,1,7,7,5,7,5,7];
    digits.forEach((bits,i)=>{
      const x=(y===40?128:133)+Math.floor(i/5)*5;
      for(let j=0;j<3;j++)if(bits&(4>>j))box(x+j,y+1+i%5,1,1,brick);
    });
  }
  fuel("sign");
  box(6,88,111,6,shade);
  box(6,88,111,2,cream);
  fuel("island");
  for(const x of [17,76]) {
    box(x+15,62,5,21,ink);
    box(x+14,66,3,14,sand);
    box(x,57,15,32,ink);
    box(x+1,56,13,31,brick);
    box(x+1,57,10,28,red);
    box(x+1,58,13,14,cream);
    box(x+3,60,9,6,night);
    box(x+4,61,7,3,mint);
    box(x+3,68,7,1,wood);
    box(x+2,73,1,11,coral);
    box(x+5,75,5,4,gold);
    box(x+14,61,3,5,blue);
  }
  fuel("pumps");
  for(const x of [10,106,131]) {
    box(x,81,4,12,brick);
    box(x,80,3,12,gold);
    box(x,84,3,3,ink);
  }
  fuel("bollards",true);

  // Container crane, pier seven. An open lattice boom, a suspended load
  // and stacks of corrugated containers preserve a clear skyline.
  sprite("harbor",176,140);
  function container(x,y,col,edge) {
    box(x,y,42,16,ink);
    box(x+1,y+1,40,14,col);
    box(x+1,y+1,39,1,edge);
    for(let j=2;j<38;j+=4)box(x+j,y+2,2,12,edge);
    box(x+31,y+4,8,5,white);
    box(x+32,y+5,5,1,wood);
    box(x+32,y+7,4,1,tan);
    box(x+1,y+14,40,1,shade);
  }
  for(const x of [62,104]) {
    container(x,121,glass,reflection);
    container(x,106,wood,sand);
  }
  for(const [x,base] of [[92,68],[117,133]]) {
    line(x,42,base,126,ink,10);
    line(x+1,42,base+1,126,brick,8);
    line(x+1,43,base+1,125,red,5);
    line(x+1,43,base+1,125,coral,2);
    box(base-3,121,16,16,shade);
    box(base-1,121,13,6,red);
    box(base-1,125,13,2,cream);
  }
  line(84,85,126,49,wood,4);
  line(84,84,126,48,red,2);
  box(83,81,45,6,brick);
  box(83,81,45,2,coral);
  for(const [x,end] of [[102,11],[106,62],[119,163]]) {
    line(x,4,end,40,shade,2);
    line(x,4,end,40,tan);
  }
  for(const x of [101,119]) {
    box(x,4,6,42,ink);
    box(x+1,4,4,41,red);
    box(x+1,4,1,41,wall);
    box(x+1,15,4,7,white);
    box(x+1,2,4,3,red);
    box(x+2,2,2,2,white);
  }
  box(99,5,28,4,brick);
  box(99,5,28,2,coral);
  box(3,37,170,3,ink);
  box(4,37,168,2,red);
  for(let x=5;x<166;x+=12) {
    line(x,46,x+6,39,brick,2);
    line(x+6,39,x+12,46,red,2);
  }
  box(3,46,170,6,brick);
  box(3,46,170,3,coral);
  box(3,46,170,1,cream);
  box(141,35,28,24,shade);
  box(142,36,23,20,red);
  box(142,36,23,2,cream);
  signText("7",149,39,2,white);
  railing(136,54,36,5);
  box(86,50,18,15,night);
  box(87,51,16,12,wall);
  windowPane(88,52,13,8,true);
  box(29,48,32,7,ink);
  box(30,49,30,4,slate);
  for(const x of [32,55]) {
    box(x,54,1,33,ink);
    box(x+3,54,1,33,ink);
  }
  box(23,86,44,4,shade);
  for(let x=24;x<64;x+=6)line(x,89,x+3,86,gold,2);
  container(24,90,brick,red);
  container(0,121,teal,reflection);
  container(130,121,brick,red);
  container(130,106,tan,gold);
  box(0,136,176,4,night);
  box(0,136,176,1,slate);

  // A descending pair of cables leads into the open bay of the station.
  const ropeway=elevations(sprite("ropeway",172,121));
  for(const x of [10,28]) {
    line(18,12,x,114,night,5);
    line(19,12,x+1,114,slate,2);
  }
  for(let y=30;y<111;y+=15) {
    const d=Math.floor(y/12);
    line(20-d,y,20+d,y+14,shade,2);
    line(20+d,y,20-d,y+14,blue);
  }
  box(3,9,34,5,night);
  box(4,8,32,3,snow);
  box(17,0,2,10,blue);
  box(16,0,4,3,red);
  for(const x of [7,29]) {
    oval(x,13,4,4,ink);
    oval(x,13,2,2,steel);
  }
  ropeway("pylon");
  for(const x of [7,29])line(x,15,x+113,70,shade,2);
  ropeway("cable");
  box(41,21,10,3,ink);
  line(42,23,48,31,night,2);
  box(47,31,3,8,ink);
  box(32,39,34,24,ink);
  box(30,43,38,16,ink);
  box(32,42,34,18,brick);
  box(33,41,30,19,red);
  box(33,40,31,3,snow);
  box(33,44,32,9,night);
  for(let x=34;x<64;x+=8) {
    box(x,45,6,7,glass);
    box(x,45,6,4,x===42?cream:reflection);
  }
  box(33,55,31,2,cream);
  box(37,62,24,2,shade);
  ropeway("gondola");
  // Snow hanging off the pitched roof, with irregular icicles.
  box(83,52,76,66,ink);
  box(85,52,72,62,wood);
  for(let x=85;x<158;x+=4)box(x,52,2,61,tan);
  poly(ink,70,57,119,13,170,57);
  poly(wood,78,55,119,20,163,55);
  poly(tan,84,54,119,23,119,54);
  for(const x of [70,159]) {
    line(x,55,114,14,ink,10);
    line(x+1,54,115,13,slate,8);
    line(x+1,52,115,11,snow,8);
    line(x+1,51,115,10,white,4);
    for(let i=0;i<16;i++) {
      const j=rand(39);
      box(x+4+Math.round((114-x)*j/41),55-j,2,3+rand(8),snow);
    }
  }
  windowPane(111,33,16,16,true);
  box(90,55,61,31,ink);
  box(92,57,30,23,shade);
  box(94,64,27,16,night);
  box(99,69,19,9,brick);
  box(99,69,19,5,reflection);
  windowPane(127,59,20,17,true);
  railing(79,75,82,7);
  box(77,85,88,4,snow);
  box(78,89,86,2,ink);
  for(const x of [88,109,130])windowPane(x,94,17,17,x<120);
  ropeway("lodge");
  for(let i=0;i<26;i++) {
    const x=9+rand(152);
    oval(x,116,8,4,reflection);
    oval(x,114,8,3,snow);
  }
  for(const x of [79,149])oval(x,115,19,5,snow);
  ropeway("snow",true);

  // Five storeys, each with its own balcony and upturned copper eaves.
  const pagoda=elevations(sprite("pagoda",128,191));
  box(63,1,3,40,ink);
  box(63,1,1,38,gold);
  oval(64,4,3,4,wood);
  oval(63,3,2,2,gold);
  for(let i=0;i<9;i++) {
    const d=3+Math.floor(i/2);
    box(64-d,9+i*3,d*2+1,2,wood);
    box(64-d,9+i*3,d*2-1,1,gold);
  }
  pagoda("spire");
  for(let i=4;i>=0;i--) {
    const d=39+i*5, y=41+28*i, span=18+4*i, x=64-span;
    box(x,y+4,2*span,23,night);
    box(x+1,y+5,span,21,wood);
    for(const j of [-1,1]) {
      const sx=64+j*(span-7)-4;
      windowPane(sx,y+10,9,13,i%2===0||j===-1);
      box(62+j*span,y+4,5,24,brick);
      box(62+j*span,y+4,2,23,coral);
    }
    if(i===4) {
      box(47,y+8,34,20,wood);
      for(let j=48;j<81;j+=3)box(j,y+10,1,17,tan);
      for(const j of [51,62,74])box(j,y+8,4,21,brick);
      for(const j of [38,90])lantern(j,y+17);
    } else {
      box(62,y+5,4,22,red);
      railing(x-6,y+20,2*span+13,5,red);
      box(x-6,y+20,2*span+13,1,gold);
    }
    box(x-7,y+5,2*span+15,4,brick);
    box(x-8,y+6,2*span+16,1,coral);
    for(let j=x-9;j<130-x+9;j+=5)box(j,y+2,3,4,red);
    pagoda("room"+i);
    const apex=i===0?12:9;
    for(let j=-d;j<=d;j++) {
      const t=Math.abs(j)/d;
      const top=y+2-Math.round(apex*(1-t)**2+6*t**9);
      const base=y+4-Math.round(6*t**9);
      box(64+j,top,1,base-top+1,ink);
      box(64+j,top+1,1,base-top-1,j<d*.35?blue:shade);
      if(j%4===0)box(64+j,top,1,base-top,slate);
      box(64+j,base-1,1,1,j%3===0?cream:gold);
    }
    for(const sx of [64-d,64+d]) {
      box(sx,y-7,2,7,ink);
      box(sx,y-6,1,4,gold);
      box(sx,y,1,5,wood);
      box(sx-1,y+4,3,3,gold);
    }
    pagoda("roof"+i);
  }
  box(18,180,92,10,night);
  box(14,179,100,3,blue);
  for(let i=0;i<4;i++) {
    box(46-i*4,179+i*3,36+i*8,3,slate);
    box(46-i*4,179+i*3,36+i*8,1,wall);
  }
  pagoda("steps",true);

  // White-plaster keep, dark fired tiles, paired ridge ornaments and
  // the sloping, irregular courses of a stone foundation.
  const castle=elevations(sprite("castle",166,151));
  for(let i=0;i<6;i++) {
    const x=18-i*3;
    box(x,115+i*6,166-2*x,6,night);
    for(let j=x+1;j<162-x;) {
      const w=Math.min(165-x-j,6+rand(10));
      box(j,115+i*6,w-1,5,[blue,slate,shade,slate][rand(4)]);
      box(j,115+i*6,w-2,1,j<98?steel:blue);
      j+=w;
    }
  }
  castle("stone");
  function keep(x,y,w,h) {
    const half=w/2;
    box(x,y,w,h,ink);
    box(x+1,y+2,w-2,h-3,wall);
    box(x+2,y+4,w-14,h-6,white);
    box(x+w-12,y+1,11,h-2,steel);
    for(let j=x+5;j<x+w-17;j+=10) {
      box(j,y+6,6,8,ink);
      box(j+1,y+7,3,7,glass);
      box(j+3,y+7,1,7,night);
      box(j-1,y+14,8,1,tan);
    }
    roof(x-9,y-14,w+17,14,true);
    for(const dir of [-1,1]) {
      const sx=x+half+dir*(half-7);
      line(sx,y-14,sx+dir*5,y-20,wood,3);
      line(sx,y-14,sx+dir*5,y-20,gold,2);
    }
  }
  function gable(x,y,r) {
    poly(ink,x-r,y,x,y-r+2,x+r,y);
    poly(white,x-r+4,y,x,y-r+6,x+r-4,y);
    for(const dir of [-1,1]) {
      line(x-1,y-r+2,x+dir*r-1,y-2,shade,4);
      line(x-1,y-r+2,x+dir*r-1,y-2,steel,2);
    }
    box(x-2,y-9,5,7,night);
    box(x,y-9,1,7,tan);
  }
  keep(33,97,100,20);
  castle("keep0");
  keep(39,74,88,20);
  gable(56,91,15);
  gable(107,91,15);
  castle("keep1");
  keep(46,51,74,20);
  gable(83,68,21);
  castle("keep2");
  keep(56,28,54,20);
  gable(83,26,23);
  castle("keep3");
  for(const x of [16,112])keep(x,98,38,19);
  castle("turrets");
  gable(83,109,24);
  box(71,110,24,13,shade);
  box(73,111,20,11,ink);
  for(let j=74;j<93;j+=3)box(j,112,1,10,wood);
  for(let i=0;i<7;i++) {
    box(72-i*2,123+i*4,22+i*4,4,shade);
    box(72-i*2,123+i*4,22+i*4,1,sand);
  }
  castle("gate",true);
  return tracks;
}
