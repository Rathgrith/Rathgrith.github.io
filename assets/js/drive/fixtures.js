// Four native texels per pixel of the original roadside silhouettes. These
// canvases share the old ground anchors, billboard sizes and lamp positions.
import {box,line} from "./sky.js";

const ink="#211f37",shade="#403955",steel="#7c7e97",silver="#c2bec0";
const cream="#ffe7b6",white="#fff9d8",gold="#ffb660",rust="#a45946";
const brick="#953049",red="#e7443f",coral="#ff815c",cherry="#642b43";
const glass="#385378",sky="#74b9ca",blue="#215998";

// Small painted lettering, independent of platform fonts. A glyph occupies
// either five or seven columns, with one blank column between characters.
const letters={
  山:[8,8,73,73,73,73,127],口:[127,65,65,65,65,65,127],
  行:[39,64,32,95,36,36,44],ラ:[62,0,127,1,2,4,24],
  ム:[8,8,16,18,33,63,65],ネ:[8,62,4,8,28,42,73],
  Y:[17,17,10,4,4,4,4],a:[0,0,14,1,15,17,15],m:[0,0,26,21,21,21,21],
  g:[0,0,15,17,17,17,15,1,14],u:[0,0,17,17,17,19,13],c:[0,0,15,16,16,16,15],
  h:[16,16,22,25,17,17,17],i:[4,0,12,4,4,4,14],k:[16,16,18,20,24,20,18],
  1:[4,12,4,4,4,4,14],4:[2,6,10,18,31,2,2],9:[14,17,17,15,1,2,12]
};
const digits=["75557","26227","71747","71717","55711","74717","74757","71111","75757","75717"];

function paint(w,h,draw) {
  const canvas=document.createElement("canvas");
  canvas.width=w*4;canvas.height=h*4;
  const c=canvas.getContext("2d");
  const rect=(x,y,w,h,color)=>box(c,x,y,w,h,color);
  const rule=(x,y,u,v,color,n=1)=>line(c,x,y,u,v,color,n);
  function oval(x,y,rx,ry,color) {
    for(let i=-ry;i<=ry;i++){
      const r=Math.round(rx*Math.sqrt(1-(i/ry)**2));
      rect(x-r,y+i,2*r+1,1,color);
    }
  }
  function panel(x,y,w,h,face,lip,rim){
    rect(x+1,y,w-2,h,rim);rect(x,y+1,w,h-2,rim);
    rect(x+1,y+1,w-2,h-2,face);
    rect(x+1,y,w-2,1,lip);rect(x,y+1,1,h-2,lip);
  }
  function text(word,x,y,n,color){
    for(const ch of word){
      const w=ch.charCodeAt(0)>255?7:5;
      letters[ch].forEach((bits,row)=>{
        for(let k=0;k<w;k++)if(bits&(1<<k))rect(x+(w-k-1)*n,y+row*n,n,n,color);
      });
      x+=(w+1)*n;
    }
  }
  function bolt(x,y) {
    rect(x-1,y-1,3,3,"#16152666");rect(x-1,y-1,2,2,silver);
    rect(x-1,y-1,1,1,white);
  }
  function number(value,x,y,color){
    for(const digit of value){
      for(let i=0;i<5;i++)for(let j=0;j<3;j++){
        if(digits[digit][i]&(4>>j))rect(x+j,y+i,1,1,color);
      }
      x+=4;
    }
  }
  draw({rect,rule,oval,panel,text,bolt,number});
  return canvas;
}

function vending({rect,rule,oval,panel,text,bolt,number}) {
  // Enamel cabinet, service door and the louvred side panel.
  panel(4,4,116,180,cherry,ink,ink);
  rect(6,6,110,173,brick);rect(8,6,106,2,coral);
  for(let i=0;i<2;i++){
    const x=11+i*73;
    panel(x,181,25,7,shade,steel,ink);rect(x+1,185,22,2,ink);
    for(let j=0;j<8;j++)rect(103,16+i*133+j*3,10,2,cherry);
  }
  rect(114,9,2,166,"#bc4144");
  panel(6,6,94,175,red,coral,cherry);
  rect(8,7,1,168,"#ffab74");rect(9,7,88,2,coral);
  rect(96,9,2,169,"#c72d3a");rect(10,177,85,2,brick);
  for(const y of [21,151])panel(98,y,3,15,brick,coral,cherry);
  for(const x of [12,92])bolt(x,12);
  panel(11,16,84,92,ink,cherry,coral);
  rect(13,17,80,89,glass);rect(14,18,78,87,white);

  // Different shoulder profiles keep cans, screw-tops and glass soda
  // bottles distinct even when their labels shrink to a single pixel.
  const drinks=[
    [red,cherry,white],[sky,glass,white],["#719b5d","#355856",cream],
    ["#ffa536","#b45638",white],[glass,ink,gold],["#814847","#492d43",cream]
  ];
  const rows=[[0,1,1,2,2,3],[1,0,0,3,3,4],[4,4,5,5,2,3]];
  for(let row=0;row<3;row++){
    const y=20+28*row;
    rect(15,y,76,19,"#e7f4e4");rect(15,y,76,3,"#c2dad9");
    rect(16,y,74,1,white);rect(16,y+12,74,7,white);
    rect(15,y+19,76,8,glass);rect(15,y+19,76,1,silver);
    for(let i=0;i<6;i++){
      const x=19+12*i,kind=rows[row][i],hot=row===2&&i<4;
      const [body,dark,label]=drinks[kind];
      const top=y+(kind===4||kind===5?7:kind===0?4:6);
      rect(x,y+18,10,1,steel);
      if(kind>0&&kind<4){
        rect(x+2,y+1,4,5,sky);rect(x+2,y+1,4,2,dark);
        rect(x+3,y+3,1,2,white);rect(x+1,y+5,6,1,body);
      }else rect(x,top-1,8,1,steel);
      rect(x,top,8,y+18-top,dark);rect(x,top,6,y+17-top,body);
      rect(x+1,top,1,y+17-top,"#fff8d48c");rect(x+1,y+17,5,1,silver);
      if(kind===0)rule(x,y+14,x+6,y+8,white,2);
      else if(kind===3)oval(x+4,y+11,2,3,label);
      else if(kind===2)rect(x+3,y+7,2,8,label);
      else {
        rect(x,y+9,7,4,label);rect(x+2,y+10,4,1,dark);
        rect(x+2,y+12,3,1,dark);
      }
      rect(x-1,y+20,10,2,hot?red:"#2192c2");rect(x+2,y+20,4,1,white);
      rect(x,y+23,8,4,ink);rect(x+1,y+23,6,3,hot?coral:gold);
      rect(x+2,y+23,4,1,white);rect(x+3,y+25,2,1,red);
    }
  }
  for(const [x,w] of [[39,6],[48,2],[85,4]])rule(x,19,x-24,99-w,"#ffffff39",w);
  rect(14,18,78,1,white);rect(14,19,1,85,cream);

  // Ramune poster, change lever and illuminated coin/bill acceptor.
  panel(14,114,41,20,cream,white,brick);
  rect(16,116,37,2,sky);rect(16,129,37,3,sky);
  text("ラムネ",23,120,1,glass);
  for(const [x,y] of [[19,121],[48,125],[49,119],[20,127]])oval(x,y,1,1,sky);
  panel(60,111,33,33,shade,brick,coral);
  panel(62,113,20,10,ink,steel,cherry);rect(64,114,16,7,"#6be3b9");
  number("100",67,115,glass);
  oval(87,118,4,5,ink);oval(87,117,3,4,silver);rect(86,114,2,7,ink);
  panel(62,125,20,9,ink,steel,steel);rect(64,127,16,2,"#83edbd");
  rect(67,131,10,2,silver);rect(84,126,6,4,coral);rect(85,127,5,1,gold);
  panel(71,136,19,6,ink,steel,steel);rect(73,137,15,2,glass);
  bolt(66,139);rect(16,137,14,3,cream);rect(17,138,10,1,rust);
  panel(19,147,69,21,brick,cherry,coral);
  panel(21,149,65,17,ink,shade,rust);
  rect(23,152,61,11,glass);rect(23,152,61,3,shade);
  rule(38,155,33,161,"#8fb6c254",2);rule(44,155,39,161,"#8fb6c254",2);
  rect(24,161,59,2,steel);rect(46,160,15,2,silver);
  for(let j=0;j<3;j++)for(let k=0;k<2;k++)rect(17+k*34,171+j*2,31,1,brick);
}

function busstop({rect,rule,oval,panel,text,bolt,number}) {
  // Sun-faded enamel roundel and a fluted post set in a concrete shoe.
  panel(48,40,16,190,shade,cherry,ink);
  rect(50,42,6,180,"#bf8467");rect(51,42,2,180,cream);
  rect(56,43,3,179,rust);rect(49,176,14,9,"#22193470");
  panel(44,213,24,12,steel,silver,ink);
  panel(20,220,68,12,shade,silver,ink);
  rect(22,221,63,5,steel);rect(23,221,42,1,cream);bolt(34,224);bolt(75,224);
  oval(56,48,48,48,cherry);oval(54,46,47,46,brick);
  oval(52,44,45,44,coral);oval(53,45,44,44,red);
  oval(53,45,39,39,brick);oval(53,45,37,37,cream);
  oval(52,44,36,35,white);oval(53,47,35,33,cream);
  for(const x of [19,87])bolt(x,44);
  bolt(53,13);bolt(53,77);

  // Blue single-decker with split screens, mirrors and sealed-beam lamps.
  for(const x of [35,62])panel(x,57,9,12,ink,glass,ink);
  panel(31,24,44,39,glass,ink,ink);
  rect(33,22,40,5,glass);rect(36,21,34,1,ink);
  panel(40,23,26,5,cream,ink,ink);rect(44,25,18,1,rust);
  for(const x of [35,54]){
    panel(x,29,17,17,sky,ink,steel);
    rect(x+1,30,15,5,"#5491ae");rule(x+9,30,x+2,41,"#b0e6db",2);
    rule(x+13,31,x+6,42,"#b0e6db");
    rule(x+3,42,x+13,44,glass);rect(x+1,44,15,1,glass);
  }
  for(const x of [26,76]){
    rect(x,31,5,2,ink);panel(x,31,4,10,glass,steel,ink);
  }
  rect(32,48,42,3,white);rect(32,51,42,2,red);
  for(const x of [38,68]){
    oval(x,56,3,3,ink);oval(x,56,2,2,white);
    rect(x-2,47,5,2,gold);
  }
  panel(46,55,14,6,ink,steel,steel);rect(49,57,8,2,cream);
  rect(33,61,40,2,steel);rect(48,61,10,3,"#397662");

  // Timetable under glass. The red rule separates hours from departures.
  panel(24,96,64,84,shade,silver,ink);
  panel(27,99,58,78,cream,ink,steel);
  rect(28,100,56,16,glass);rect(28,100,56,2,sky);
  text("山口行",45,105,1,white);
  const times=["25 55","10 25 40 55","10 25 40 55","15 35 55","25 55","25 55","15 35 55"];
  times.forEach((row,j)=>{
    const y=118+8*j;
    rect(30,y,52,7,j%2?cream:white);rect(30,y+7,52,1,"#be9376");
    number(String(6+j).padStart(2,"0"),32,y+1,glass);
    row.split(" ").forEach((minute,k)=>number(minute,46+9*k,y+1,shade));
  });
  rect(41,119,2,54,red);rect(31,174,35,1,brick);
  for(const x of [31,80])bolt(x,107);
}

function post({rect,oval,panel,bolt,number}) {
  // Cylindrical cast-iron pillar box, with a stepped dome and drip lip.
  rect(12,14,52,120,cherry);
  for(const [x,w,col] of [[14,45,brick],[15,34,red],[17,7,coral],[18,2,"#ffb47e"],
    [24,5,"#f95e49"],[44,6,"#ca3539"],[55,2,"#b83f46"]])rect(x,20,w,109,col);
  oval(37,18,32,18,brick);oval(34,15,28,14,red);
  oval(29,11,19,8,coral);oval(32,13,15,7,red);
  rect(18,6,11,2,"#ffb87a");rect(14,9,5,2,cream);
  panel(6,16,63,7,brick,coral,cherry);rect(9,17,36,2,red);rect(12,17,16,1,cream);
  rect(12,22,52,4,cherry);rect(14,26,46,2,"#93243984");
  panel(17,29,41,15,brick,cherry,coral);
  rect(20,32,35,9,ink);rect(21,38,33,2,shade);
  panel(16,27,43,6,red,coral,cherry);rect(20,27,21,1,cream);
  rect(22,49,31,4,white);rect(22,57,31,4,white);rect(35,61,5,13,white);
  panel(18,79,36,28,brick,coral,cherry);panel(20,81,32,24,cream,shade,silver);
  rect(22,83,28,4,brick);rect(26,84,17,1,cream);
  number("09",24,90,glass);number("30",36,90,rust);
  number("16",24,97,glass);number("00",36,97,rust);
  rect(32,88,1,15,red);bolt(56,97);
  panel(27,113,17,9,cherry,coral,cherry);
  oval(35,116,3,2,ink);rect(34,116,3,4,ink);
  panel(10,126,56,6,brick,coral,cherry);rect(12,127,23,2,red);
  panel(8,131,60,8,cherry,coral,ink);rect(11,132,35,3,brick);
  panel(0,136,76,8,shade,steel,ink);rect(5,137,50,2,steel);
  bolt(9,139);bolt(65,139);
}

function sign({rect,panel,text,bolt}) {
  panel(96,108,20,176,shade,steel,ink);
  rect(98,124,11,157,steel);rect(99,127,5,151,silver);
  rect(99,133,2,131,"#f6c794");rect(111,136,2,145,"#59607c");
  for(const y of [135,239]){
    panel(94,y,24,7,steel,silver,ink);
    rect(96,y+1,9,3,cream);bolt(110,y+3);
    rect(98,y+7,16,3,"#21193165");
  }
  panel(92,271,28,13,shade,steel,ink);rect(94,273,11,8,steel);
  panel(4,4,212,124,shade,steel,ink);
  panel(6,6,208,116,silver,white,ink);
  panel(8,8,204,112,cream,white,steel);
  panel(12,12,196,104,blue,"#3274a1",glass);
  rect(13,13,194,20,"#28639d");rect(13,104,194,11,"#204e8b");
  for(const x of [17,202])for(const y of [17,110])bolt(x,y);
  // Raised arrowheads and kilometre plate on the same blue enamel.
  rect(59,35,12,73,white);rect(29,72,31,9,white);
  for(let j=0;j<24;j++){
    rect(64-j,21+j,2*j+2,2,white);
    if(j<20)rect(17+j,76-j,2,2*j+1,white);
  }
  text("山口",114,19,5,white);
  text("Yamaguchi",96,57,2,cream);
  rect(95,76,107,2,sky);
  for(let y=0;y<30;y++){
    const half=Math.round(17-14*(y/30)**2);
    rect(113-half,81+y,half*2,1,white);
    if(y>1&&y<28)rect(115-half,81+y,half*2-4,1,blue);
  }
  text("9",106,84,3,white);
  text("14",135,83,3,white);
  text("km",173,90,2,white);
}

function streetLamp({rect,rule,panel,bolt,number}){
  // A tapered galvanized neck on a cast base. The centre of the lens
  // remains at (0.83, 0.11) for the front view and the side mirrors.
  rect(120,66,15,277,ink);rect(122,65,10,270,steel);
  rect(122,67,3,267,silver);rect(128,66,4,265,shade);
  rule(120,72,137,32,ink,13);rule(137,32,209,16,ink,10);
  rule(122,71,139,33,steel,8);rule(139,33,207,18,steel,6);
  rule(122,71,139,33,cream,2);rule(139,33,207,18,silver,2);
  panel(176,19,65,17,shade,steel,ink);
  rect(189,16,40,5,ink);rect(184,22,52,4,steel);
  for(let i=0;i<8;i++)rect(186+i*6,27,2,5,ink);
  rect(177,36,65,7,rust);rect(179,36,62,5,gold);rect(183,37,54,3,white);
  for(const y of [89,136,211,253]){
    panel(117,y,21,6,shade,silver,ink);bolt(120,y+3);
  }
  panel(114,261,26,76,shade,steel,ink);
  rect(116,264,7,70,steel);rect(117,265,3,68,silver);
  rect(133,264,4,72,"#262438");rect(115,267,23,3,ink);
  panel(119,283,17,36,glass,silver,ink);
  rect(122,288,11,3,steel);rect(122,294,10,2,steel);
  bolt(124,314);bolt(132,314);
  for(const y of [272,324]){rect(115,y,23,4,ink);rect(117,y,18,2,rust);}
  rect(112,333,31,11,ink);rect(114,335,27,4,steel);
  rect(120,201,14,21,silver);rect(120,201,14,5,blue);number("12",123,211,ink);
}

function powerPole({rect,rule,oval,panel,bolt,number}){
  // The three insulators at 15%, 50% and 85% line up with wireSpan.
  rect(85,7,22,440,ink);rect(87,9,16,439,"#8e7669");
  rect(88,11,5,437,"#d6af84");rect(99,9,5,437,"#4f424b");
  for(let i=0;i<39;i++)rect(91+(i*5)%11,16+11*i,1,7,i%3?shade:cream);
  for(const [y,w] of [[43,166],[116,132]]){
    for(const d of [-1,1]){
      rule(94+d*8,y+37,94+d*(w*.5-21),y,ink,4);
      rule(94+d*8,y+37,94+d*(w*.5-21),y,steel);
    }
    panel(95-w/2,y,w,12,shade,steel,ink);
    rect(95-w/2,y+3,w,2,silver);
    for(const x of [37,95,152])bolt(x,y+7);
    for(const x of y===43?[28,95,162]:[46,144]){
      rect(x-3,y-23,7,24,ink);
      for(let i=0;i<3;i++){
        oval(x,y-7-i*6,8,4,ink);oval(x,y-8-i*6,7,2,glass);
        rect(x-5,y-9-i*6,6,1,white);
      }
    }
  }
  for(const y of [77,152,201,236,312,348,429]){
    panel(82,y,28,7,shade,silver,ink);bolt(86,y+3);
  }
  for(const x of [42,114]){
    rule(x+17,100,x+8,145,ink,3);rule(x+8,145,x+25,161,ink,2);
    rect(x+7,136,23,22,ink);panel(x,149,37,61,glass,steel,ink);
    rect(x+4,152,5,55,steel);rect(x+26,152,8,55,shade);
    for(let j=0;j<5;j++)rect(x+6,166+j*5,25,2,ink);
    rect(x+3,196,31,4,steel);rect(x+8,155,17,7,cream);
    rect(x+10,157,10,2,rust);
  }
  rule(104,214,122,218,ink,3);rule(122,218,120,251,ink,3);
  rule(120,251,101,263,ink,3);
  panel(86,270,18,36,silver,white,ink);
  rect(88,272,14,9,blue);number("09",91,285,blue);number("22",91,294,blue);
  rect(84,358,24,70,ink);
  for(let j=0;j<4;j++){
    rule(86,372+j*15,99,362+j*15,gold,6);
    rule(87,372+j*15,99,362+j*15,cream,1);
  }
  panel(82,431,28,17,shade,steel,ink);
}

export function refineFixtures(shapes) {
  shapes.lamp=paint(64,86,streetLamp);
  shapes.pole=paint(48,112,powerPole);
  shapes.vending=paint(31,48,vending);
  shapes.post=paint(19,36,post);
  shapes.busstop=paint(28,58,busstop);
  shapes.sign=paint(55,71,sign);
}
