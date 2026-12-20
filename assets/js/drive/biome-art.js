// Metres at the base of each sprite. The widths follow the canvas proportions.
export const biomeHeights={
  redCliffs:7.4,windShelf:5.2,chimneyRock:9.4,brokenLedge:1.54,redShale:.78,
  agave:1.15,sagebrush:.78,ripening:.96,paddy:.85,canola:1.02,
  hayRolls:1.61,meadow:.78,snowdrift:.78,iceBank:1.29,
  riceRows:.76,goldRows:.76,dryTuft:.61,dryWash:.76
};

// Each stand of plants and its ground shadow is baked only once. There
// are no frame-dependent random samples in the silhouettes or the soil.
export function paintBiomes({start,layer,box,line,oval,random,grass,rock,green,hay,snow}) {
  const {abs,sin,max,min,round}=Math;
  const r=random;
  const rockTone=["#3a273f","#592e40","#794142","#99483b","#bb5636","#d97642","#f39c59","#ffc981","#ffe3a1"];
  const sage=["#293140","#3b463f","#535c46","#6f774c","#96934c","#c0ae59","#e1be6c","#ffe8a6"];
  const rice=["#273444","#30483d","#3f623f","#5e833b","#7ba043","#abc44a","#d2dd62","#fff7a4"];

  // Three planes, changing ledge width, erosion grooves and tilted strata
  // keep the sandstone faces legible even down at twelve screen pixels.
  function block(x,y,w,h,tilt) {
    const layers=[];
    for(let j=0;j<h+9;j+=3+r(9))layers.push([j,r(3),r(5)]);
    for(let j=0;j<h;j++) {
      const v=j/h;
      const slant=round(tilt*v);
      const radius=round(w*(.58+.27*v+.19*v**5+.048*sin(j*.28)));
      const erode=round(1.5*sin(.54*j)+sin(j*.27)+r(2));
      const l=x-radius+slant+erode,u=x+radius+slant-round(erode*.7);
      const crease=x+round(w*(.06+v*.22)+sin(j*.18)*1.5);
      const side=x-round(w*(.54-.1*v))+slant;
      box(l,y+j,u-l+1,1,rockTone[0]);
      box(l+1,y+j,u-l-2,1,rockTone[2]);
      box(l+1,y+j,crease-l,1,rockTone[4]);
      box(l+1,y+j,max(1,side-l),1,rockTone[5]);
      if(j<3)box(l+1,y+j,u-l-2,1,rockTone[7-j]);
      if(v>.78)box(crease+2,y+j,max(1,u-crease-3),1,rockTone[1]);
      if(j%6!==1)box(l+1,y+j,1+r(3),1,rockTone[6]);
      for(let k=0;k<3;k++){
        const a=l+2+r(max(1,u-l-4));
        box(a,y+j,1+r(3),1,rockTone[(a<crease?3:1)+r(3)]);
      }
    }
    for(const [j,t,n] of layers) {
      const rad=round(w*(.58+.27*j/h));
      const ox=round(x+tilt*j/h);
      for(let k=-rad;k<=rad;k++){
        const yy=round(y+j+k*.05+sin(k*.12+j)*.83);
        if(yy<y||yy>=y+h)continue;
        const i=k>0?1:3;
        box(ox+k,yy,1,1+(n<2?1:0),rockTone[i+t]);
        if((k+n)%13)box(ox+k,yy+1,1,1,rockTone[i+t+1]);
      }
    }
    for(let i=0;i<min(12,w*.29);i++){
      let u=x+round((r(100)*.01-.5)*w*1.05);
      const top=y+r(max(1,h*.4)),length=r(max(2,h*.43));
      for(let k=0;k<length;k++){
        if(k%4===0)u+=r(3)-1;
        box(u,top+k,1,1,rockTone[u<x?2:1]);
        if(k%7)box(u+1,top+k,1,1,rockTone[u<x?5:3]);
      }
    }
  }

  function scree(x,y,n,spread) {
    for(let j=0;j<n;j++) {
      const a=x+r(spread)-spread*.5,b=y-r(3);
      const w=1+r(8);
      box(a-w,b,w*2+2,2,rockTone[1]);
      box(a-w*.67,b-1,w+1,2,rockTone[3]);
      box(a-w*.45,b-2,w,1,rockTone[6]);
    }
  }
  for(const [name,w,h,blocks] of [
    ["redCliffs",350,132,[[107,29,56,92,3],[173,4,47,116,-9],[212,15,26,105,-5],[265,61,31,63,4],
      [64,77,24,45,1],[103,61,25,64,6],[158,92,40,35,1],[236,81,23,45,0],[285,104,36,20,3],[31,111,17,12,-2]]],
    ["windShelf",362,98,[[102,19,42,70,-8],[71,44,21,46,-4],[191,57,69,30,0],[262,24,25,61,2],
      [294,5,21,83,0],[300,40,27,51,8],[124,34,33,54,9],[70,65,36,23,-4],[246,51,25,41,1],[45,76,17,14,0]]],
    ["chimneyRock",244,193,[[53,79,17,96,6],[98,27,29,151,4],[129,7,23,171,0],[156,99,33,84,3],
      [87,128,39,54,0],[145,144,21,39,-3],[188,153,21,30,2],[43,150,19,31,0],[213,172,12,9,2]]],
    ["brokenLedge",223,85,[[112,6,42,66,3],[67,30,22,42,3],[174,34,18,38,0],[143,45,23,31,3],[54,53,27,22,0]]],
    ["redShale",204,52,[[85,15,35,30,2],[126,7,25,35,0],[50,29,23,16,0],[149,28,27,18,0]]]
  ]) {
    start(name,w,h);
    oval(w*.5,h-6,w*.46,5,"#54334288");
    // Rear buttes, broken outcrops and the scree apron have independent
    // depths. Tall, distant spires clear the foreground ledge first.
    layer(.25);
    for(const [i,spec] of blocks.entries()){
      if(i===2||i===4)layer(i===2?.019:-.17);
      block(...spec);
    }
    layer(-.28);
    for(let j=0;j<w/11;j++) {
      const x=17+r(w-34);
      const z=3+r(max(4,h*.12));
      block(x,h-z-5,4+r(11),z,r(3)-1);
    }
    scree(w/2,h-3,w*.4,w-19);
    if(h<100){
      grass(w*.2,h-4,19,23,25,sage);
      grass(w*.78,h-5,21,14,21,hay);
    }
  }

  // A flowering succulent and a lower windblown shrub, with space between
  // the blades so that they remain separate shapes against the sand.
  start("agave",159,102);
  scree(80,100,29,127);
  grass(45,98,25,36,25,hay);
  for(const [x,h,w] of [[80,73,54],[31,41,24],[125,32,20]]) {
    layer(x===80?.08:-.18);
    if(x===80){
      line(x,94,x-8,7,rockTone[1],3);
      for(let j=0;j<13;j++){
        const y=8+j*2,u=x-8+(j%2?1:-1)*(3+r(7));
        line(x-6,y+4,u,y,sage[3],2);oval(u,y,2,3,rockTone[5+r(3)]);
      }
    }
    for(let j=0;j<17;j++){
      const angle=j*2.4;
      const a=Math.sin(angle),b=Math.cos(angle);
      const size=.5+r(50)*.01;
      const u=x+a*w*size,v=96-h*(1-abs(a)*.65)*size;
      const tone=b<0?1:2+r(2);
      for(let k=0;k<=33;k++){
        const f=k/33,dx=sin(f*Math.PI)*w*.092;
        const px=x+(u-x)*f*f,py=96+(v-96)*f;
        box(px-dx,py,1+round(dx*2),2,sage[tone]);
        box(px-dx,py,1+round(dx*.8),1,sage[tone+2]);
        if(k>22)box(px-dx,py,1,1,sage[6]);
      }
    }
  }
  start("sagebrush",151,60);
  scree(75,56,21,124);
  for(let i=0;i<63;i++) {
    if(i%21===0)layer(.19-i*.009);
    const x=24+r(98),y=8+r(27)+abs(x-72)*.32;
    line(67+r(18),56,x,y,sage[1+r(2)],2);
    for(let j=0;j<7;j++) {
      const k=2+r(4),a=x-7+r(15),b=y+r(7)-4;
      box(a,b,3+r(4),3,sage[k]);box(a+1,b,2,1,sage[k+1]);
      if(j===2)box(a,b-2,2,2,rockTone[6]);
    }
  }
  grass(70,59,73,24,55,hay);
  start("dryTuft",176,57);
  scree(88,55,22,112);
  for(const [x,height] of [[33,29],[80,48],[115,27],[139,17]]){
    layer(x===80?.14:-.16);
    grass(x,54,31,height,80,hay);
    for(let i=0;i<9;i++){
      const u=x+r(26)-13,v=51-height*.5-r(height*.46);
      line(x,54,u,v,hay[4]);line(u,v,u+3,v-4,hay[6],2);
    }
  }

  // Grain heads, bent rice leaves and the yellow flower banks of spring.
  for(const name of ["ripening","paddy","canola","meadow"]) {
    const p=name==="ripening"?hay:name==="paddy"?rice:green;
    start(name,283,65);
    oval(141,62,129,3,"#211d3255");
    for(let i=0;i<21;i++) {
      if(i%7===0)layer(.19-i*.027);
      const x=19+i*12;
      const h=33+r(14)-round(abs(i-10)*1.24);
      grass(x,62,13,h,28,p);
      for(let j=0;j<8;j++){
        const u=x+r(12)-5,v=65-r(h*.74)-h*.51;
        line(x,62,u,v,p[2+r(3)]);
        if(name==="paddy"||name==="ripening") {
          const n=3+r(7);
          for(let k=0;k<n;k++){
            const y=round(v-k*.61+Math.max(0,k-4)**1.3);
            box(u+k,y,2,2,p[4+r(3)]);
            if(!(k%3))box(u+k,y-1,2,1,p[7]);
          }
        } else {
          const hue=name==="canola"?"#ffcb3b":j%3?"#f3d8a4":"#ff765f";
          box(u-2,v,6,2,hue);box(u,v-2,2,6,hue);box(u-1,v,2,2,"#fff3bb");
        }
      }
    }
    layer(-.33);
    grass(140,64,240,26,138,p);
  }
  for(const name of ["riceRows","goldRows"]){
    const p=name==="riceRows"?rice:hay;
    start(name,520,56);
    for(let j=0;j<4;j++){
      if(j)layer(-j*.59);
      const base=36+6*j;
      const x0=17+r(23);
      const end=483+r(24);
      for(let x=x0;x<end;x+=2) {
        const h=11+round((3-j)*5+2*sin(x*.083))+r(5);
        const tone=j%2?2:3;
        box(x,base-h,3,h,p[tone]);
        box(x,base-h,3,5,p[tone+1]);
        box(x,base-h,2,2,p[tone+2+r(2)]);
        if(x%5===0)line(x,base-h+2,x+3,base-h-4,p[6]);
        if(r(7)===0)box(x,base-r(h),1,4,p[1]);
      }
    }
  }
  start("hayRolls",224,92);
  for(const [x,y,n] of [[113,44,39],[54,53,32],[158,56,29]]){
    layer(x===113?.27:x===54?0:-.14);
    for(let k=24;k>=0;k--){
      const a=round(x+k),b=y-round(k*.16);
      if(k%3===0)oval(a,b,n,n,hay[1]);
      if(k%3===0)oval(a,b,n-2,n-2,hay[3+r(2)]);
    }
    oval(x,y,n,n,hay[1]);
    for(let j=n-2;j>0;j--)oval(x,y,j,j,hay[3+r(4)]);
    for(let j=0;j<n*7;j++){
      const a=r(n*2)-n,b=r(n*2)-n;
      if(a*a+b*b<n*n)box(x+a,y+b,1+r(4),1,hay[2+r(6)]);
    }
  }
  layer(-.38);
  grass(109,90,191,23,98,hay);

  for(const key of ["snowdrift","iceBank"]) {
    start(key,229,69);
    const big=key==="iceBank";
    for(const [x,y,width,height] of [[111,59,68,33],[62,61,52,26],[170,62,50,19],[108,65,37,13]]) {
      if(x!==111)layer((59-y)*.053);
      if(big)rock(x+6,y,height+13,true,false);
      for(let n=height;n>=0;n--){
        const w=round(width*Math.sqrt(1-(n/height)**2));
        const dx=round(n*.6);
        box(x-w+dx,y-n,w*2,2,snow[n<4?2:3]);
        box(x-w+dx,y-n,round(w*(1.27+n*.013)),1,snow[5]);
        if(n>height*.42)box(x-w+dx,y-n,w,1,snow[6]);
        if(n>height*.83)box(x-w+dx,y-n,w+2,1,snow[7]);
      }
    }
    for(let k=0;k<11;k++) {
      const x=47+r(15),y=48+r(10);
      line(x,y,x-19+r(28),y-8-r(25),snow[1]);
      box(x-3,y-1,9,2,snow[6]);
    }
    for(let j=0;j<50;j++)box(15+r(191),58+r(11),3+r(11),1,snow[2+r(5)]);
  }

  // A ribbed saguaro. Thin, irregular golden edges catch the setting sun,
  // while the smaller arms and the foot stay in cool shadow.
  start("cactus",122,212);
  const stem=["#23333c","#284344","#345850","#47705b","#668859","#91a45d","#ccbf6a","#ffe498"];
  function stalk(x,y,bottom,radius,lean){
    for(let j=-radius;j<bottom-y;j++){
      const t=j/(bottom-y),dx=round(lean*t+sin(t*7)*.68);
      const w=round(j<0?Math.sqrt(radius**2-j**2):radius*(1-.19*t+.06*sin(t*5)));
      const a=x+dx-w,b=y+j;
      box(a,b,w*2+1,1,stem[0]);
      if(!w)continue;
      box(a+1,b,w*2-1,1,stem[2]);
      box(a+1,b,round(w*1.38),1,stem[4]);
      box(a+1,b,round(w*.68),1,stem[5]);
      for(let k=1;k<6;k++){
        const u=a+round(k*w*.32);
        const tone=5-Math.floor(k*.74);
        box(u,b,1,1,stem[tone]);
        if(j%6)box(u+1,b,1,1,stem[tone+2]);
        if((j+k*3)%8===0)box(u-1,b,2,1,stem[k<4?7:4]);
      }
      if(j%9===0)box(a-2,b,3,1,stem[7]);
    }
  }
  for(const [x,y,width,base] of [[18,66,10,129],[103,89,10,151],[40,43,8,83]]){
    layer(x===18?.061:x===103?.026:-.021);
    const side=x<61?1:-1;
    for(let j=0;j<=width*2;j++){
      const t=j/(width*2);
      const col=stem[t<.14?1:t<.38?5:t<.57?3:2];
      line(x-width*side+j*side,base-2,60,base+32-j*.84,col,2);
    }
    stalk(x,y,base,width,x<61?1:-1);
  }
  layer(-.032);
  stalk(62,21,204,15,2);
  for(const [x,y] of [[58,5],[67,7],[15,56],[24,59],[101,80]]) {
    if(x===15||x===101)layer(x===15?.061:.026);
    oval(x,y,5,4,rockTone[1]);
    oval(x,y-1,4,3,"#e45148");box(x-2,y-4,3,2,"#ffcf69");
  }
  layer(-.1);
  scree(61,210,11,84);grass(51,210,38,31,21,sage);
  grass(83,210,20,21,24,hay);

  // Low banks of sediment remain below eye level on landmark approaches.
  start("dryWash",382,52);
  for(const [x,w,h] of [[38,19,19],[82,29,25],[112,32,15],[230,57,41],[270,22,26],[310,38,16]]){
    if(x===82||x===270)layer(x===82?-.11:-.32);
    block(x,47-h,w,h,4);
    grass(x-12,47,25,h,15,sage);
  }
  scree(190,50,82,342);
  grass(188,51,74,24,38,hay);
}
