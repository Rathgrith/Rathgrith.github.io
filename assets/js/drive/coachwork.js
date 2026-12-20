// Detail the existing silhouettes at three pixels per original texel. Both
// mirrors and the road can share these immutable canvases and their tint cache.
import { box, line } from "./sky.js";

const atlas=new Map();
const round=Math.round;
const names=["car","carFront","taxi","taxiFront","van","vanRear","convoy","convoyFront","bike","bikeFront"];
const ink="#19192e", navy="#272840", steel="#52597a", chrome="#aaaec3", pearl="#fff3d4";
const red="#db3441", pink="#ff9b87", amber="#ffae42", cream="#ffdf9a";
const olive="#696d4f", army="#444e44", khaki="#bba16e", leather="#86505a";

// Paint codes are tied to the car, never to its position or direction.
// Each lacquer has a sun edge, a shoulder tone, a shadow and a trim colour.
// Pinstripes, black mouldings and two-tone bumpers continue around the sides.
const finishes=[
  ["#f89c96","#ae3e53","#672b49","#edbe82","sport"],
  ["#8cc6df","#3f71a6","#2c416c","#c3d1dc","chrome"],
  ["#fff8dc","#e1daca","#958c9c","#386c74","stripe"],
  ["#8dd5c9","#418f90","#295667","#efcf94","stripe"],
  ["#fee5b2","#c59b76","#855a5a","#e8bf8c","chrome"],
  ["#abb4ce","#56566e","#34324b","#aeabbc","sport"],
  ["#97bba2","#456c62","#2b4046","#c4a374","chrome"]
].map(([light,body,dark,trim,style],id)=>({id,light,body,dark,trim,style}));

export function carFinish(car) {
  return car?.paint>0 ? finishes[(car.paint-1)%finishes.length] : null;
}

const originals=new Map();
export function vehicleArt(shapes,key,car) {
  const base=shapes[key], finish=carFinish(car);
  if(!finish||!base||!(key==="car"||key==="carFront"||key==="van"||key==="vanRear"))return base;
  const id=key+finish.id;
  if(!atlas.has(id))atlas.set(id,detail(key,originals.get(key)||base,finish));
  return atlas.get(id);
}

function detail(name,small,finish) {
  const canvas=document.createElement("canvas");
  const w=canvas.width=small.width*3,h=canvas.height=small.height*3;
  const c=canvas.getContext("2d");
  c.imageSmoothingEnabled=false;
  c.drawImage(small,0,0,w,h);
  const r=(x,y,a,b,col)=>box(c,x,y,a,b,col);
  const l=(x,y,u,v,col,n)=>line(c,x,y,u,v,col,n);
  const front=name.endsWith("Front")||name==="van", taxi=name.startsWith("taxi");
  function oval(x,y,a,b,col){
    for(let i=-b;i<=b;i++){
      const k=Math.round(a*Math.sqrt(1-i*i/(b*b)));
      r(x-k,y+i,2*k+1,1,col);
    }
  }
  function plate(x,y,width,dark=false) {
    const color=dark?pearl:"#25404d", plate=dark?"#245158":pearl;
    r(x-2,y-2,width+4,19,ink);r(x,y,width,15,plate);
    r(x+3,y+2,2,2,color);r(x+width-5,y+2,2,2,color);
    for(let i=0;i<4;i++)r(x+width*.5-7+i*4,y+2,3-i%2,2,color);
    // A tiny stamped plate in the two-pair format.
    const digits=finish?["4832","1967","8510","2739","6095","3247","7812"][(finish.id+modelIndex)%7]:null;
    for(let i=0;i<4;i++){
      const u=x+Math.floor((width-25)/2)+i*6+(i>1?2:0);
      const mask=digits ? [125,80,55,87,90,79,111,81,127,95][digits[i]] : [125,79,55,95][(i+modelIndex)%4];
      for(let j=0;j<3;j++)if(mask&(1<<j))r(u,y+6+j*3,5,1,color);
      for(let k=0;k<4;k++)if(mask&(8<<k))r(u+4*(k%2),y+6+Math.floor(k/2)*3,1,4,color);
    }
    r(x+width*.5-1,y+9,3,1,color);
  }
  function lamp(x,y,width,height,left,lit) {
    r(x-2,y-1,width+4,height+3,ink);
    r(x,y,width,height,lit?"#c5a16c":"#8f303f");
    const side=Math.floor(width*.24),u=x+(left?side:0),length=width-side;
    const tone=lit?[pearl,"#fff6cd",cream,"#ffeaac"]:[red,"#fc4944","#cd353d","#f35548"];
    for(let i=0;i<length;i++)r(u+i,y+1,1,height-3,tone[i%4]);
    const turn=x+(left?0:length);
    r(turn,y+1,side,height-2,amber);r(turn+1,y+2,side-2,2,cream);
    r(u,y+2,length,2,lit?"#ffffed":pink);
    r(u,y+height-4,length,1,lit?"#fee7ba":"#942839");
    if(lit){
      oval(Math.round(u+length*.54),y+height*.5|0,5,3,"#fffbee");
      r(x,y+height,width,1,chrome);
    } else r(u+(left?length-9:1),y+height-4,8,3,pearl);
  }
  function wheels(x,width,y) {
    for(const u of [x,w-x-width]) {
      r(u,y,width,h-y-3,ink);
      for(let k=0;k<width-5;k+=5) {
        r(u+k+2,y,3,h-y-5,"#2b2a42");
        for(let j=y+3;j<h-6;j+=6)l(u+k+2,j,u+k+4,j+1,ink);
      }
      r(u+1,y,1,h-y-6,steel);
    }
  }
  function pane(x,y,width,height,slant,driver) {
    // A warm strip of sky and a broken tree line in the reflected glass.
    for(let i=0;i<height;i++){
      const dx=Math.round(slant*(1-i/height));
      const u=x+dx,v=x+width-dx;
      r(u-2,y+i,v-u+4,1,ink);
      r(u,y+i,v-u,1,i<3?"#c7b5b4":i<height*.76?"#436383":"#354765");
      const cut=Math.max(u,Math.min(v,x+width*1.8-i*width/height*2.35));
      if(cut>u && i>2)r(u,y+i,cut-u,1,i<7?"#94b8cd":"#789eb9");
    }
    l(x+slant+1,y+2,x+width*.61,y+2,pearl);
    for(let i=slant+2;i<width-slant-7;i+=8) {
      r(x+i,y+height-9-(i%7),7,8+(i%7),"#2d41545e");
    }
    const bottom=y+height;
    if(driver){
      const u=Math.round(x+width*.283);
      r(u-12,bottom-6,25,6,ink);
      oval(u,bottom-10,8,9,navy);r(u-6,bottom-9,12,2,ink);
      r(u+5,bottom-11,3,4,"#5a5365");
    }
    if(front){
      const arms=width>87?2:1;
      for(let i=0;i<arms;i++){
        const u=round(x+4+i*width/arms);
        l(u,bottom-1,u+width*.34/arms,bottom-7,ink,2);
        l(u+8,bottom-4,u+width*.8/arms,bottom-8,ink,2);
      }
    }else{
      for(let i=7;i<height-2;i+=5)r(x+slant,y+i,width-2*slant,1,"#d7997d70");
      for(const k of [.2,.69])r(x+k*width,bottom-10,17,10,navy);
    }
  }
  const modelIndex=Math.floor(names.indexOf(name)/2);
  function crate(x,y,width,height) {
    r(x-1,y-1,width+2,height+2,"#4f3642");r(x,y,width,height,"#b77859");
    for(let j=1;j<height;j+=6){
      r(x+1,y+j,width-2,4,"#cc8960");
      r(x+3,y+j,width-10,1,"#e8aa72");
    }
    for(const u of [x+2,x+width-6]) {
      r(u,y,4,height,"#80515a");r(u,y,1,height,khaki);
      for(const j of [y+1,y+height-3])r(u+1,j,2,2,navy);
    }
    r(x+width*.35,y+3,width*.3,4,"#664452");
    l(x+7,y+height-3,x+width-8,y+4,khaki,2);
  }
  if(name.startsWith("car")||taxi) {
    const paint=finish?.body??(taxi?"#f3a73f":"#c8bed0");
    const bright=finish?.light??(taxi?"#ffd798":"#efe4dd");
    const dark=finish?.dark??(taxi?"#984436":"#76738f");
    if(finish){
      // Lay in the sheet metal first. The glass, lamp lenses and chrome
      // hardware are separate so no paint can bleed into their highlights.
      r(48,18,87,3,paint);
      for(let y=0;y<36;y++){
        const left=y<3?48:39-round((y-3)*.5);
        r(left,21+y,189-left*2,1,paint);
        r(186-left,21+y,3,1,dark);
      }
      r(3,42,18,5,paint);r(162,42,18,5,paint);
      r(18,57,153,13,paint);r(15,66,156,39,dark);
      r(18,67,150,2,bright);r(21,68,144,1,paint);
      if(front){
        for(let y=0;y<8;y++)r(46-y*2,57+y,92-y*3,1,bright);
        l(61,57,49,64,pearl);r(48,57,36,1,pearl);
      }else{
        r(59,73,68,16,paint);r(65,79,56,11,dark);
        for(let i=0;i<4;i++)r(32+4*i,64,3,2,bright);
      }
      r(15,87,156,9,paint);r(18,87,150,1,ink);
      r(18,95,150,1,dark);
      r(17,front?96:99,152,2,finish.style==="sport"?navy:finish.trim);
    }
    wheels(21,27,108);
    pane(32,24,122,31,17,front);
    r(53,18,78,2,finish?bright:pearl);
    for(let i=0;i<4;i++){
      l(34+i,55,49+i,22,paint);l(151-i,55,136-i,22,paint);
    }
    l(36,51,48,25,bright);l(148,51,136,25,dark);
    for(const x of [4,162]){r(x,44,17,6,dark);r(x,44,17,2,bright);r(x+1,46,3,2,amber);}
    if(taxi){
      r(73,3,40,12,ink);r(75,4,36,9,amber);r(75,4,36,2,pearl);
      for(const [i,rows] of [[0,[7,2,2,2,2]],[1,[2,5,7,5,5]],[2,[5,5,2,5,5]],[3,[7,2,2,2,7]]]){
        rows.forEach((mask,j)=>{for(let k=0;k<3;k++)if(mask&(4>>k))r(81+i*7+k*2,7+j,2,1,navy);});
      }
    }
    if(front){
      r(85,26,16,5,ink);r(88,31,1,8,cream);r(87,38,3,3,red);
      for(const x of [38,147]){
        const sign=x<93?-1:1;
        l(x,57,x+sign*10,67,dark);l(x-sign*2,57,x+sign*8,67,bright);
      }
      r(61,69,64,18,ink);
      for(let j=0;j<4;j++){r(63,70+j*4,60,2,steel);r(64,70+j*4,57,1,chrome);}
      if(finish?.style==="sport"){
        r(63,70,60,16,ink);
        for(let i=0;i<3;i++)r(63,71+5*i,60,2,steel);
        r(69,71,11,3,red);r(71,71,2,3,pearl);
      }
      oval(93,77,7,5,pearl);oval(93,77,5,3,navy);l(90,79,95,75,chrome,2);
      r(20,89,146,2,bright);r(29,96,128,9,navy);
      for(const x of [27,139]){r(x,97,19,6,cream);r(x+2,98,14,3,pearl);}
      plate(76,94,34,taxi);
    }else{
      r(80,49,26,6,ink);r(82,50,22,3,red);
      r(19,59,148,6,paint);r(19,60,148,2,bright);r(62,68,62,9,navy);
      r(64,68,58,2,chrome);r(89,68,8,5,pearl);r(90,69,6,3,dark);
      for(let i=0;i<6;i++)r(130+i*3,64,2,2+i%2,chrome);
      r(17,92,151,3,bright);r(18,98,149,1,steel);r(21,102,143,2,dark);
      if(finish?.style==="sport"){
        for(const x of [43,137])r(x,57,6,6,dark);
        r(18,54,150,4,navy);r(21,54,144,2,paint);r(25,54,84,1,bright);
        r(130,64,6,3,red);
        oval(148,111,8,4,chrome);oval(148,111,6,3,ink);
      }
      oval(38,111,8,4,chrome);oval(38,111,6,3,ink);plate(75,82,36);
    }
    lamp(19,70,39,14,true,front);lamp(128,70,39,14,false,front);
  } else if(name.startsWith("van")) {
    if(finish) {
      const {body,light,dark,trim}=finish;
      r(30,3,108,7,body);r(32,3,97,2,light);
      r(27,9,114,61,body);r(24,12,120,6,body);
      r(30,12,105,2,light);r(27,18,2,51,light);r(138,18,3,51,dark);
      if(front){
        r(24,69,120,15,body);r(25,81,118,2,dark);
        r(24,74,120,3,trim);r(24,78,120,1,dark);
        r(24,102,120,8,dark);
      }else{
        r(24,72,120,30,body);r(24,94,120,3,trim);
        r(24,99,120,3,dark);
      }
    }
    wheels(27,24,121);
    pane(30,20,108,front?43:35,2,front);
    for(const x of [5,146]){r(x,32,15,23,navy);r(x+2,34,10,15,steel);r(x+3,35,2,9,chrome);}
    if(front){
      r(25,69,117,2,finish?.light??pearl);r(43,79,81,2,chrome);
      if(finish) {
        r(78,72,12,8,navy);r(80,73,8,2,chrome);
        l(81,75,84,78,pearl);l(84,78,87,75,pearl);
      }
      for(let i=0;i<4;i++){r(59,85+i*3,50,2,ink);r(60,85+i*3,48,1,chrome);}
      lamp(28,85,28,15,true,true);lamp(112,85,28,15,false,true);
      r(24,109,120,3,chrome);r(33,116,101,4,navy);
    }else{
      for(let x=33;x<138;x+=31){r(x,18,5,42,chrome);r(x,18,2,42,pearl);}
      crate(31,49,50,23);crate(87,49,50,23);
      r(23,71,122,5,finish?.light??pearl);r(25,76,118,3,chrome);
      r(38,82,91,12,steel);r(40,84,87,9,finish?.body??"#d5ccd0");
      if(finish){
        for(const x of [43,82]) {
          r(x,85,29,2,finish.light);r(x,90,29,1,finish.dark);
        }
        for(let i=0;i<3;i++)l(111+4*i,91,116+4*i,85,finish.trim,2);
      }
      for(const x of [31,75,131]){r(x,74,5,27,steel);r(x,74,2,23,pearl);r(x-2,97,9,4,navy);}
      lamp(28,105,23,12,true,false);lamp(117,105,23,12,false,false);
    }
    plate(67,104,34);
  } else if(name.startsWith("convoy")) {
    wheels(24,39,181);
    for(const x of [5,190]){r(x,55,14,22,ink);r(x+2,57,10,18,steel);r(x+3,57,1,16,chrome);}
    if(front){
      for(const x of [33,108]){
        pane(x,42,69,45,0,x===33);
        r(x+13,27,16,5,amber);r(x+15,28,10,2,cream);
      }
      r(29,98,151,3,khaki);
      r(57,113,96,52,ink);
      for(let x=61;x<150;x+=11){r(x,115,7,47,army);r(x,116,2,43,olive);r(x,115,6,1,khaki);}
      for(const x of [42,165]){
        r(x-9,117,18,7,amber);r(x-8,117,16,2,cream);
        oval(x,150,15,15,navy);oval(x,150,13,13,chrome);
        oval(x,150,11,11,cream);oval(x,148,8,6,pearl);
        for(let k=-7;k<10;k+=5)r(x+k,136,1,27,army);
      }
      plate(87,162,36,true);
    }else{
      pane(69,63,72,25,0,false);r(102,63,6,25,navy);
      crate(48,82,33,23);crate(129,82,33,23);
      for(let i=0;i<3;i++)r(28,108+i*14,152,2,khaki);
      for(const x of [35,68,138,171]){
        r(x,103,7,47,army);r(x,103,2,44,khaki);
        for(const y of [108,137]){r(x+1,y,4,4,ink);r(x+1,y,3,2,chrome);}
      }
      lamp(30,153,29,12,true,false);lamp(150,153,29,12,false,false);plate(87,151,36);
    }
    for(const x of [45,80,122,161]){
      l(x-5,15,x+5,23,leather,2);r(x,26,6,12,army);r(x,27,6,3,khaki);
    }
  } else {
    oval(42,20,20,19,ink);oval(42,19,18,17,pearl);
    r(25,12,35,5,red);r(30,6,17,2,"#fffcf0");
    for(const x of [4,69]){r(x,40,10,6,steel);r(x+1,41,8,2,chrome);}
    if(front){
      oval(42,21,18,10,ink);oval(42,20,16,8,"#426087");
      l(29,19,51,16,"#b7cddd",2);l(37,22,47,20,"#7eabc2");
      oval(42,75,16,16,steel);oval(42,75,13,13,cream);oval(42,72,10,7,pearl);
      r(27,75,29,1,chrome);r(41,62,1,26,chrome);
    }else{
      r(31,27,22,4,steel);r(32,27,17,1,chrome);
      for(let i=0;i<3;i++)r(27,53+i*3,30,2,i===1?amber:chrome);
      lamp(24,99,36,11,true,false);plate(29,112,26);
    }
  }
  return canvas;
}

export function refineTraffic(shapes) {
  for(const name of names){
    if(!shapes[name])continue;
    if(!atlas.has(name)){
      originals.set(name,shapes[name]);
      atlas.set(name,detail(name,shapes[name]));
    }
    shapes[name]=atlas.get(name);
  }
  return shapes;
}
