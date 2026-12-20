// Ground decals share the projection and the signed metre counter of the
// asphalt. A pixel in the tile covers 1/12 m across and 1/16 m along the road.
import {hash,wrap,ease} from "./road.js";
import {leftEdge,rightEdge} from "./frame.js";

const {floor,round,max,min,sin}=Math;
const tiles=new Map();
function groundTile(key){
  if(tiles.has(key))return tiles.get(key);
  const tile=document.createElement("canvas"),w=tile.width=768,h=tile.height=512;
  const pen=tile.getContext("2d");
  const city=key==="city",ice=key==="snow",sand=key==="desert";
  const palette=ice?["#526da43c","#9f98ba4c","#ffe5d247","#ffffff98","#f0f9ff70"]:
    sand?["#66353450","#ac56323c","#f4b15b4c","#ffe89396","#ffe3b77e"]:
    city?["#180f2c64","#39304388","#3f497346","#e0b9a846","#768da153"]:
    key==="autumn"?["#41224378","#762d246e","#e59a3459","#ffbf5691","#ef723763"]:
    ["#132c4574","#1e49276e","#b5bb5345","#e4e7878f","#bcde8b64"];
  const dot=(x,y,dx,dy,color)=>{
    pen.fillStyle=color;pen.fillRect(x,y,dx,dy);
    if(y+dy>h)pen.fillRect(x,y-h,dx,dy);
  };
  if(city){
    // Flagstones, staggered joints, brass studs and inset inspection lids.
    for(let j=0;j<32;j++)for(let i=0;i<48;i++){
      const x=i*16+(j%2)*8,y=j*16;
      dot(x,y,15,15,palette[floor(hash(i+79*j)*3)]);
      dot(x,y+15,16,1,"#181b3241");dot(x,y+14,15,1,"#ffeacc29");
      if(i%6===0&&j%4===0)dot(x+4,y+8,2,2,"#f8be7c8d");
      if(i%13===1&&j%9===4){
        dot(x,y,14,15,"#3431479b");dot(x+1,y+1,12,13,"#19193286");
        for(let k=0;k<4;k++)dot(x+3,y+3+3*k,8,1,"#78869c73");
      }
    }
  }else{
    // Wide, broken patches of grass, needles or wind-carved drifts, with
    // much finer clusters along their edges. All layers repeat at the seam.
    for(let i=1;i<685;i++){
      const x=floor(hash(i*989)*w),y=floor(hash(i*241)*h);
      const sx=6+floor(hash(i*69+5)*39),sy=3+floor(hash(i*7)*14);
      const color=palette[floor(hash(i*173)*4)];
      for(let k=0;k<7;k++){
        const u=x+floor(hash(i*29+k)*sx*.83),v=y+floor(hash(i*358+k)*sy);
        dot(u,v,2+floor(sx*hash(i*13+k)),1+floor(sy*.24),color);
      }
      if(sand||ice){
        dot(x+2,y+sy,round(sx*.76),1,palette[4]);
        dot(x+sx,y+sy-1,round(sx*.8),1,palette[3]);
      }
    }
    for(let i=1;i<6200;i++){
      const x=floor(hash(i*313)*w),y=floor(hash(i*263+1)*h),j=floor(hash(91*i)*5);
      const size=1+floor(hash(79*i)*3);
      dot(x,y,size,1,palette[j]);
      if(i%3===0&&!ice&&!sand){
        dot(x+1,y+1,1,size,palette[0]);
        dot(x+2,y+size,2,1,key==="spring"&&i%2?"#ffb9c3ba":palette[3]);
      }
    }
  }
  tiles.set(key,tile);
  return tile;
}

export function terrain(c,s,z,at,x,y,n,f,edge,right,kind,bank,blend){
  if(z>61)return;
  const {spring,autumn}=s.seasonal;
  const strength=ease((61-z)/43)*(.84-.33*s.night);
  const frost=s.frost;
  const tile=k=>k==="city"||k==="desert"?k:"grass";
  const from=tile(blend?.from??kind),to=tile(blend?.to??kind);
  const row=wrap(floor(at*16),512);
  const u0=max(leftEdge,bank),u1=min(rightEdge,round(x+32*f));
  const span=(a,b)=>{
    a=max(round(a),u0);b=min(round(b),u1);
    if(b<=a)return;
    const u=(a-x)*12/f+384,w=(b-a)*12/f;
    const draw=(key,weight)=>{
      if(weight<=.003)return;
      c.globalAlpha=strength*weight;
      c.drawImage(groundTile(key),u,row,w,1,a,y,b-a,n);
    };
    const coat=(key,power)=>{
      if(key!=="grass")return draw(key,power);
      const bare=power*(1-frost);
      draw("spring",spring*bare);
      draw("summer",(1-spring-autumn)*bare);
      draw("autumn",autumn*bare);
      draw("snow",frost*power);
    };
    if(from===to)coat(from,1);
    else{
      coat(from,1-blend.t);
      coat(to,blend.t);
    }
  };
  span(u0,edge);span(right,u1);
  c.globalAlpha=1;
}

// Packed snow remains between wheel tracks and builds up more heavily
// against the kerbs. Smooth, irregular shoulders make the ice legible even
// when snow is no longer falling.
function packedSnow(){
  const tex=document.createElement("canvas");
  tex.width=320;tex.height=512;
  const ctx=tex.getContext("2d"),image=ctx.createImageData(320,512);
  for(let y=0;y<512;y++){
    const drift=sin(y*Math.PI/128)*3+sin(y*Math.PI/32)*1.5;
    for(let x=0;x<320;x++){
      const u=wrap(x+drift,160);
      const wheel=min(Math.abs(u-42),Math.abs(u-116));
      const edge=max(0,1-min(x,319-x)/24);
      const noise=hash(x*39+floor(y/8)*389)+hash(x+y*320)*.5;
      const fill=max(edge*.93,ease((wheel-10+noise*8)/29)*.7);
      const a=4*(x+y*320),t=hash(x*511+y)*22;
      image.data[a]=201+t;image.data[a+1]=213+t;image.data[a+2]=233+t;
      image.data[a+3]=max(0,fill+noise*.28-.22)*224;
    }
  }
  ctx.putImageData(image,0,0);
  return tex;
}
let slush;
export function snowLine(c,s,z,at,x,y,n,f,edge){
  if(s.frost<.01||z>=73)return;
  slush??=packedSnow();
  c.globalAlpha=s.frost*ease((73-z)/32)*(.83-.54*s.night-.13*s.dusk);
  const a=round(x-3.56*f),left=round(edge),row=wrap(floor(at*16),512);
  c.drawImage(slush,0,row,320,1,a,y,round(7.12*f),n);
  if(a>left){
    const span=max(1,round((a-left)*320/(7.12*f)));
    c.drawImage(slush,160-span,row,span,1,left,y,a-left,n);
  }
  c.globalAlpha=1;
}
