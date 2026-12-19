import { frame, leftEdge, rightEdge } from "./frame.js";
import {clamp, mix, hash, ease} from "./road.js";

export function tint(a,b,t) {
  const rgb=[16,8,0].map(n=>Math.round(mix(a>>n&255,b>>n&255,t)));
  return "rgb("+rgb.join(",")+")";
}
const round=Math.round, sin=Math.sin, cos=Math.cos;
export function box(c,x,y,w,h,color) {
  c.fillStyle=color; c.fillRect(round(x),round(y),round(w),round(h));
}
export function line(c,x,y,u,v,col,w=1) {
  const n=Math.ceil(Math.max(Math.abs(x-u),Math.abs(y-v)));
  if(!n || n>1800)return;
  c.fillStyle=col;
  for(let i=0;i<=n;i++) c.fillRect(round(mix(x,u,i/n)),round(mix(y,v,i/n)),w,w);
}
function disc(c,x,y,r,color) {
  for(let i=-r;i<=r;i++){
    const w=Math.sqrt(r*r-i*i);
    box(c,x-w,y+i,w*2+1,1,color);
  }
}
function color(a,b,t) {
  return [16,8,0].reduce((n,k)=>n+(round(mix(a>>k&255,b>>k&255,t))<<k),0);
}
export function shade(s,day,dusk,night,rain) {
  return color(color(color(day,dusk,s.dusk),night,s.night),rain,s.rain*.52);
}
function cloud(c,x,y,size,k,palette) {
  // Clusters of uneven, flat-bottomed cumulus. Each shelf catches the last sunlight.
  const scale=size*.01;
  const cols=palette;
  for(let j=0;j<18;j++) {
    const r=(6+hash(k+j)*10)*scale, dx=(hash(k+j*91)-.5)*size;
    const dy=(1-Math.abs(dx)/(size*.65))*hash(61*j+k)*size*.14;
    for(let h=0;h<r+dy;h+=2) {
      const w=Math.sqrt(Math.max(0,r*r-(h-dy)**2))+.55*r;
      const i=h<3?2:h<5?1:h+3>r+dy?0:1;
      box(c,x+dx-w,y-h,2*w,2,cols[i]);
    }
  }
  for(let j=0;j<7;j++) box(c,x+(hash(8*j+k)-.6)*size*1.43,y+hash(16*j+k)*9,scale*(5+hash(k-j)*29),1,cols[j%3]);
}
export function sky(c,s,h,pan) {
  const rgb=(...colors)=>shade(s,...colors);
  const a=rgb(0x3984b6,0x655088,0x0b102c,0x30354e);
  const b=rgb(0x91d6e4,0xf78878,0x253860,0x72758a);
  const end=rgb(0xfff5ce,0xffd381,0x914e75,0xb0a2b3);
  const horizon=Math.round(h);
  for(let y=0;y<=horizon;y+=2) {
    const t=y/horizon;
    box(c,leftEdge,y,frame.width,2,t<.55?tint(a,b,t/.55):tint(b,end,(t-.55)/.45));
  }
  const clock=(s.hour-6)*Math.PI/12;
  const sunX=round(328-129*cos(clock)+pan*.42), sunY=round(h-19-154*sin(clock));
  if(s.night>.05){
    c.globalAlpha=s.night*(1-s.rain*.76);
    for(let i=1;i<=150;i++){
      const x=(hash(i*11)*frame.width+pan*.38+frame.width)%frame.width+leftEdge,y=hash(i*33)*100;
      box(c,x,y,1+(i%19===0?1:0),1,i%4?"#cfb6c8":"#fff5bd");
      if(i%19===0&&sin(s.time*2+i)>.14)box(c,x+1,y-1,1,3,"#fff6c8");
    }
    const mx=round(393+pan*.38+cos(clock)*130),my=round(h-22+69*sin(clock));
    disc(c,mx,my,11,"#fff7d2");
    disc(c,mx+4,my-3,10,tint(a,b,.44));
    c.globalAlpha=1;
  }
  if(sunY<h+26) {
    for(let r=58;r>18;r-=8) {
      c.globalAlpha=.087*(1-s.rain);
      disc(c,sunX,sunY,r,"#ffca69");
    }
    c.globalAlpha=1-.74*s.rain;
    disc(c,sunX,sunY,16,"#ffea9d");
    disc(c,sunX,sunY,14,"#fff9cd");
    for(let i=0;i<4;i++)box(c,sunX-14,sunY+5+i*3,30,1,"#ffdf98");
    c.globalAlpha=1;
  }
  const palette=[tint(rgb(0xfff4db,0xffd286,0x414668,0x88879b),a,.07),
    tint(rgb(0xe8f2e7,0xfca380,0x323660,0x666880),a,.22),
    tint(rgb(0xb5dbea,0xe57978,0x2c335c,0x484f6c),b,.24)];
  for(let i=0;i<14;i++) {
    const x=(hash(i*37)*1040+pan*.42+s.time*.92+1100)%1040-200;
    if(x>-230&&x<880)cloud(c,x,14+hash(i*5+1)*81,49+hash(i+10)*103,i*55,palette);
  }
  // The distant snow line and foreground foothills move at different depths.
  const peakX=350+pan*.55+60*sin(s.distance*.00056);
  const mountain=rgb(0x8294af,0xa06783,0x444164,0x676979);
  const cap=tint(rgb(0xfffbed,0xffddad,0xa4a7c8,0xbdb6bf),mountain,.12);
  for(let x=leftEdge;x<rightEdge;x+=2) {
    const u=x-peakX, level=Math.max(0,1-Math.abs(u)/113);
    const base=h-11-5*sin(u*.055)-4*cos(u*.017)-hash(x>>1)*2;
    const y=h-12-49*level**1.6-2*cos(u/13);
    const top=Math.min(base,y);
    box(c,x,top,2,h-top+2,tint(mountain,x>peakX?0x553e6a:0xebaba1,level*.15));
    const snow=h-50+3*sin(u*.72)+5*sin(u*.29)+hash(x)*4;
    if(y<snow && level>.60)box(c,x,y,2,snow-y,x>peakX?cap:tint(mountain,0xf3c4c2,.65));
  }
  const town=s.area.kind==="city"||s.area.name==="port"||s.area.kind==="bridge";
  for(let layer=0;layer<2;layer++){
    const col=tint(mountain,rgb(0x426779,0x563e63,0x161c38,0x293552),layer?.93:.54);
    const scroll=Math.floor(pan*(.8+layer*.17)+s.distance*.048);
    for(let x=leftEdge-2;x<rightEdge+4;x+=2){
      const u=x-scroll;
      const v=10+sin(u*.037)*4+sin(u*.021+layer*3)*6+cos(u*.127)*1.5+hash(u>>1)*3;
      const y=h-v*(layer?1:1.45)-2;
      box(c,x,y,2,h-y+2,col);
    }
    if(town) {
      for(let i=-15;i<58;i++) {
        const u=i-Math.floor(scroll/15);
        const x=i*15+(scroll-15*Math.floor(scroll/15))-7,w=8+hash(u)*13,y=h-10-hash(u*19)*(layer?34:59);
        box(c,x,y,w,h-y+1,col);
        if(u%5===1)box(c,x+3,y-7,1,8,col);
        if(s.night>.1)for(let j=0;j<12;j++)if(hash(j+u)>.55)box(c,x+2+(j%3)*3,y+4+Math.floor(j/3)*5,2,1,"#ffbd87");
      }
    }
  }
  const water=tint(rgb(0x3b92ae,0x966387,0x1d2c52,0x4c5871),end,.14);
  box(c,leftEdge,h,frame.width,180,water);
  for(let i=0;i<270;i++){
    const t=hash(i+116),y=t*t*64;
    const x=(hash(i*47)*1040+pan*.84+s.time*2.4+1200)%1040-192;
    const light=Math.abs(x-sunX)<(5+y*.9+hash(i)*16);
    box(c,x,h+y,3+t*hash(i*7)*33,1,light&&s.night<.55?"#ffd992":tint(end,a,.45+t*.33));
  }
  return {sunX,end};
}
