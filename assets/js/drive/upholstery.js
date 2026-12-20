// All light fields are rasterised once in the local space of the material.
// Snap the irradiance into steps to keep highlights on the same pixel grid
// as the printed legends. During a drive only opacity and position vary.
import {hash,clamp} from "./road.js";

const {round,floor,abs,max,hypot,exp}=Math;
const bump=x=>exp(-x*x);
function texture(width,height,paint){
  const sheet=document.createElement("canvas");
  sheet.width=width;sheet.height=height;
  const c=sheet.getContext("2d");
  const frame=c.createImageData(width,height),rgba=frame.data;
  function dot(x,y,r,g,b,a=255){
    const k=(y*width+x)*4;
    rgba[k]=r;rgba[k+1]=g;rgba[k+2]=b;rgba[k+3]=a;
  }
  paint(dot);
  c.putImageData(frame,0,0);
  return sheet;
}

// The stamped lens retainer has two polished chamfers, a dark return and
// a silver lip. Behind the retainer the light guide is brightest at the rim.
export function dialFace(c,x,y,r,lit){
  const n=2*r+5;
  const lens=texture(n,n,dot=>{
    for(let v=-r-2;v<=r+2;v++)for(let u=-r-2;u<=r+2;u++){
      const d=hypot(u,v),edge=r-d;
      if(edge< -1.25)continue;
      const ax=u/(d||1),ay=v/(d||1);
      const sun=clamp(.33-.49*ay-.29*ax);
      const sparkle=bump((ax+.64)*7)*sun+bump((ax-.8)*10)*.45;
      let red,green,blue;
      if(edge<-.45){
        red=6;green=7;blue=14;
      }else if(edge<2.6){
        const slope=edge<.48 ? sun : edge<1.35 ? .19 : .48*(1-sun);
        const value=round(15*slope+9*sparkle)*8;
        red=(lit?62:63)+value;
        green=(lit?33:58)+value*(lit ? .65 : .95);
        blue=(lit?32:73)+value*(lit ? .32 : .78);
      }else{
        const halo=bump((edge-6)/7)*(.68+.32*sun);
        const glint=round(3*halo+sun*(d/r)*2);
        const centre=d<r*.41?-3:d<r*.59?0:2;
        const t=centre+(hash(u*137+v*749)>.84?3:0);
        red=(lit?23:13)+glint*(lit?7:2)+t;
        green=(lit?14:18)+glint*(lit?3:2)+t;
        blue=(lit?21:31)+glint*(lit?1:3)+t;
        if(edge<3.5){red=9;green=8;blue=16;}
      }
      dot(u+r+2,v+r+2,red,green,blue);
    }
  });
  c.drawImage(lens,x-r-2,y-r-2);
}

// A torus gives the leather a curved cross section. The grain and the seam
// rotate with the rim. Its reflection of the windows stays fixed in eye space.
export function wheelLeather(c){
  const rim=texture(256,256,dot=>{
    for(let y=-126;y<=126;y++)for(let x=-126;x<=126;x++){
      const d=hypot(x,y);
      if(d>126.4||d<107.5)continue;
      const t=(d-117)/10,depth=Math.sqrt(max(0,1-t*t)),grain=hash(x*71+y*914);
      const worn=bump((abs(x/d)-.782)/.13);
      const shoulder=bump((t-.28)/.4)*(1+.55*worn);
      let shade=round((.7*depth+.17*t+.28*shoulder)*14)+floor(grain*3);
      if(d>124.7||d<108.5)shade=1;
      else if(d>123.7)shade+=3;
      else if(d<110)shade-=3;
      dot(x+128,y+128,10+shade*2.34,10+shade*1.72,24+shade*2.03);
    }
  });
  c.drawImage(rim,-128,-128);
}

function wheelReflections(){
  return texture(256,196,dot=>{
    for(let y=-124;y<68;y++)for(let x=-124;x<=124;x++){
      const d=hypot(x,y);
      if(d<109||d>124)continue;
      const u=x/d,v=y/d,t=(d-117)/10;
      const face=clamp(-u*.74-v*.87+.09);
      const grazing=bump((t-.42*face-.14)/.37);
      const sharp=bump((t-.55*face-.11)/.14);
      const windowLight=bump((u+.67)*3.8);
      const sparkle=hash(421*x+789*y);
      const highlight=face*(grazing*(.23+.78*windowLight)+sharp*.48*windowLight);
      const returnLight=bump((u-.81)/.14)*bump((t+.22)/.29)*.33;
      const alpha=5*round((highlight+returnLight)*19*(.69+.53*sparkle));
      dot(x+128,y+128,255,155,89,alpha);
    }
  });
}

// The sloped upper pad reflects the sky, the near-vertical face is darker,
// and the lacquer line below it takes a narrow streak from the side glass.
function dashReflection(){
  return texture(852,190,dot=>{
    for(let x=8;x<848;x++){
      // Both sides share the same sheet. Use the lower of the two cowl
      // edges when mirrored for morning light, including the rolled lip.
      const a=abs((x-426)/388);
      const lip=round(218+9*a*a+15*a**10);
      for(let y=max(lip,round(263-x*.48),round(214+(x-780)*.79));y<400;y++){
        const fall=clamp((396-y)/51);
        const z=y-lip, u=x-.77*(y-214);
        const doorway=bump((u-120)/129)+bump((u-784)/72)*.66;
        const shade=.19+.81*clamp((u-11)/30);
        const shaft=clamp((u-42)/18)*clamp((244-u)/38);
        const gloss=bump((y-300)/3)*bump((u-168)/68);
        const glare=clamp((u-148)/4)*clamp((202-u)/15)*bump((y-302)/8);
        const crown=bump((z-6)/6)+.43*bump((z-12)/14);
        const power=.24*doorway+.18*shaft+.51*crown+.72*gloss+.32*glare;
        const value=round(14*power*shade*fall*(.8+.29*hash(x*73+y*9)));
        dot(x,y-210,255,137,65,value*6);
      }
    }
  });
}

function coolCopy(source,color){
  const image=document.createElement("canvas");
  image.width=source.width;image.height=source.height;
  const c=image.getContext("2d");
  c.drawImage(source,0,0);
  c.globalCompositeOperation="source-in";
  c.fillStyle=color;c.fillRect(0,0,image.width,image.height);
  return image;
}

export function upholstery(){
  const sun=dashReflection(),rimSun=wheelReflections();
  return {sun,rimSun,sky:coolCopy(sun,"#97b1cf"),rimSky:coolCopy(rimSun,"#afbee3")};
}
