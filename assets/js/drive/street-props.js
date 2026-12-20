// Road furniture is drawn in metres, with the best existing art used on
// the actual enamel faces. A local X axis runs along the face, Z into it.
import { clamp, hash, mix, slope } from "./road.js";
import { leftEdge, rightEdge, windscreen } from "./frame.js";
import { lens } from "./cabin.js";
import { box, line, tint } from "./sky.js";
import { lampBeam } from "./lighting.js";
import { contact } from "./surface.js";
import { light } from "./light.js";
import { toned } from "./layers.js";

const {abs, min, max, round, sin, cos, PI}=Math;
const ink="#211f37",shade="#403955",steel="#7c7e97",silver="#c2bec0",gold="#ffb660";
const cream="#ffe7b6",white="#fff9d8",rust="#a45946",brick="#953049",red="#e7443f";
const coral="#ff815c",cherry="#642b43",glass="#385378",sky="#74b9ca";
const paints=new Map();
function paint(id,w,h,draw){
  if(!paints.has(id)){
    const canvas=document.createElement("canvas");
    canvas.width=w;canvas.height=h;
    const c=canvas.getContext("2d");
    c.imageSmoothingEnabled=false;
    const r=(x,y,u,v,col)=>box(c,x,y,u,v,col);
    const l=(x,y,u,v,col,n=1)=>line(c,x,y,u,v,col,n);
    function oval(x,y,a,b,col){
      for(let i=-b;i<=b;i++){
        const dx=round(a*Math.sqrt(1-i*i/(b*b)));
        r(x-dx,y+i,dx*2+1,1,col);
      }
    }
    draw(r,l,oval,c);
    paints.set(id,canvas);
  }
  return paints.get(id);
}

// Segment a receding vertical plane only as finely as needed to resolve
// a change in screen height. Distant faces usually need a single draw.
function screenFace(c,image,a,b,low,high,x=0,y=0,w=image.width,h=image.height){
  const start=round(a.x),end=round(b.x);
  const width=end-start||(b.x-a.x>.3?1:0);
  if(!width||min(start,end)>rightEdge||max(start,end)<leftEdge)return;
  const ay=a.y-a.f*high,by=b.y-b.f*high,ab=a.y-a.f*low,bb=b.y-b.f*low;
  if(min(ay,by)>270||max(ab,bb)<0)return;
  const n=min(abs(width),1+Math.floor(max(abs(ay-by),abs(ab-bb))*1.6+abs(width*(a.f-b.f)/(a.f+b.f))));
  let last=start,tex=x;
  for(let i=1;i<=n;i++){
    const next=round(start+width*i/n);
    const t=(next-start)/width;
    const m=((last+next)*.5-start)/width;
    const top=round(mix(ay,by,m)),bottom=round(mix(ab,bb,m));
    const u=x+w*t*b.f/mix(a.f,b.f,t);
    if(max(next,last)>leftEdge&&min(next,last)<rightEdge){
      c.drawImage(image,tex,y,u-tex,h,min(last,next),top,abs(next-last),max(1,bottom-top));
    }
    tex=u;last=next;
  }
}

function polygon(c,color,points){
  c.fillStyle=color;c.beginPath();
  for(let i=0;i<points.length;i++){
    const [x,y]=points[i];
    if(i)c.lineTo(round(x),round(y));else c.moveTo(round(x),round(y));
  }
  c.closePath();c.fill();
}
// Match the haze buckets in toned() on the moving rotor, timbers and
// exposed returns. Cache the small number of mixed solid paint colours.
const fogColors=[0xc6c1bd,0xc19f9b,0x83788b,0x584f70,0x3b405f];
const swatches=new Map();
const clear=color=>color;
function palette(mist,night){
  const fog=round(clamp(mist)*12),dark=round(clamp(night)*4);
  if(!fog)return clear;
  const id=fog+dark*16;
  if(!swatches.has(id)){
    const lookup=new Map();
    swatches.set(id,color=>{
      if(!lookup.has(color))lookup.set(color,tint(parseInt(color.slice(1),16),fogColors[dark],fog/12*.83));
      return lookup.get(color);
    });
  }
  return swatches.get(id);
}
const painters=Object.create(null);

// Pass a single anchored prop through clipping, including its contact
// shadow and any light it casts; return false for other scenery.
export function drawStreetProp(c,s,cam,item,shapes,mist,night,fade,limit){
  const {key,z,offset,scale=1}=item;
  const draw=painters[key];
  if(!draw)return false;
  if(fade<.01||z<=0)return true;
  const {x,y,f}=cam.project(z),u=x+offset*f,side=Math.sign(offset);
  const margin=(key==="wind"?19:key==="torii"?6:key==="lamp"?6:3)*scale*f;
  if(u+margin<leftEdge||u-margin>rightEdge)return true;
  const shouldClip=limit<y+.5*f;
  if(shouldClip){
    c.save();c.beginPath();c.rect(leftEdge,0,rightEdge-leftEdge,limit);c.clip();
  }
  const k=f*scale,road=slope(item.d??s.distance+z),vp=lens.x-windscreen+cam.pan+road*lens.f;
  const yaw=side*(angles[key]||0),cs=cos(yaw),sn=sin(yaw);
  function at(dx,dz){
    const factor=z/max(.65,z+(dz*cs-dx*sn)*scale);
    return {x:vp+(u-vp+(dx*cs+dz*sn)*k)*factor,y:cam.h+(y-cam.h)*factor,f:k*factor};
  }
  const point=(dx,dz,h)=>{const p=at(dx,dz);return [p.x,p.y-p.f*h];};
  const face=(image,a,b,low,high,...src)=>screenFace(c,toned(image,mist,night),a,b,low,high,...src);
  const shadow=(p,width,depth=.1)=>{
    if(p.y<275)contact(c,p.x,p.y,width*p.f,max(1,depth*p.f),fade*.65);
    c.globalAlpha=fade;
  };
  c.globalAlpha=fade;
  draw({c,s,item,shapes,side,x:u,y,f:k,eye:(y-cam.h)/k,color:palette(mist,night),at,point,face,shadow,fade,night});
  if(shouldClip)c.restore();
  c.globalAlpha=1;
  return true;
}
const angles={vending:1.05,post:.75,busstop:.54,sign:.085,crossing:.25,sandbags:PI/2,torii:PI/2,wind:.53};

// The wide face is towards the street. Each reveal uses its own material,
// including the underside when the cabinet is mounted above the eye.
function housing(g,x,z,width,depth,low,high,sideArt,under=shade,top=silver){
  const {c,at,face}=g;
  const a=at(x-width/2,z),b=at(x+width/2,z);
  const d=at(x-width/2,z+depth),e=at(x+width/2,z+depth);
  const lid=h=>[a,b,e,d].map(p=>[p.x,p.y-p.f*h]);
  if(low>g.eye)polygon(c,g.color(under),lid(low));
  else if(high<g.eye)polygon(c,g.color(top),lid(high));
  function wall(a,b){
    if(typeof sideArt==="string"){
      polygon(c,g.color(sideArt),[[a.x,a.y-a.f*low],[a.x,a.y-a.f*high],[b.x,b.y-b.f*high],[b.x,b.y-b.f*low]]);
    }else face(sideArt,a,b,low,high);
  }
  if(d.x<a.x)wall(d,a);
  if(e.x>b.x)wall(b,e);
  return [a,b];
}

function shoe(g,width,depth,height,x=0,z=0){
  const [a,b]=housing(g,x,z-depth/2,width,depth,0,height,shade,ink,silver);
  const foot=paint("foot",44,12,r=>{
    r(0,0,44,12,ink);r(1,1,42,9,steel);r(1,1,41,2,silver);
    r(3,1,20,1,cream);r(5,5,3,3,shade);r(36,5,3,3,shade);
    r(9,8,24,2,shade);
  });
  g.face(foot,a,b,0,height);
}

painters.vending=g=>{
  const {c,s,shapes,at,face,shadow,fade}=g;
  const side=paint("cooler",68,184,(r,l,oval,pen)=>{
    r(0,0,68,184,ink);r(0,1,67,176,cherry);r(0,2,64,170,brick);
    r(0,2,62,2,red);r(4,4,2,164,cherry);r(7,4,1,164,red);
    r(58,5,3,165,cherry);
    for(const x of [7,44])r(x,176,14,7,shade);
    for(const y of [10,133])for(let i=0;i<9;i++){
      r(15,y+i*3,38,2,cherry);r(16,y+i*3+2,34,1,"#c45648");
    }
    // A weathered matching soda advertisement on the service panel.
    r(10,43,46,78,cherry);r(12,45,42,73,"#96c5cf");r(13,46,40,70,glass);
    oval(34,74,19,18,"#638ba0");oval(34,74,16,15,"#7fb8bb");
    for(const [x,y] of [[21,64],[44,56],[48,85],[17,83],[23,52]])oval(x,y,2,2,cream);
    r(29,53,9,14,ink);r(30,55,6,14,sky);r(29,53,10,4,silver);
    oval(33,69,8,7,glass);r(26,69,15,24,glass);
    r(28,66,10,25,sky);r(29,66,2,22,white);r(26,73,15,11,cream);
    l(27,82,39,74,red,2);r(24,93,19,2,ink);
    pen.drawImage(shapes.vending,14,114,41,20,13,97,40,19);
    r(12,45,42,73,"#2a234339");
  });
  shadow(at(0,0),1.05,.23);
  const [a,b]=housing(g,0,-.39,1.19,.78,0,2.18,side);
  face(shapes.vending,a,b,0,2.18,4,4,97,184);
  if(s.night>.1){
    const p=at(0,-.39);
    light(c,p.x,p.y-1.52*p.f,abs(a.x-b.x)*.94,p.f*1.01,"#9ad2ff",fade*s.night*.44);
    light(c,p.x,p.y,p.f*1.66,p.f*.26,"#f88b6b",fade*s.night*.4);
  }
};

painters.sign=g=>{
  const {shapes,at,face,shadow}=g;
  shadow(at(0,0),.61);
  shoe(g,.46,.41,.18);
  face(shapes.sign,at(-.19,-.05),at(.19,-.05),.14,2.71,94,126,24,145);
  const rim=paint("sign-end",9,126,r=>{
    r(0,0,9,126,shade);r(0,2,6,122,steel);r(0,3,2,120,silver);
    for(const y of [12,54,97]){r(2,y,7,6,ink);r(2,y,4,2,silver);}
  });
  const [a,b]=housing(g,0,-.19,3.4,.18,2.58,4.59,rim,shade);
  face(shapes.sign,a,b,2.58,4.59,4,4,212,124);
};

painters.busstop=g=>{
  const {shapes,at,face,shadow}=g;
  shadow(at(0,0),.76,.15);
  shoe(g,.8,.52,.16);
  face(shapes.busstop,at(-.119,-.04),at(.119,-.04),.12,2.42,48,76,16,145);
  const [a,b]=housing(g,0,-.135,.96,.13,.79,2.06,shade);
  face(shapes.busstop,a,b,.79,2.06,24,96,64,84);
  const rim=paint("roundel",98,97,(r,l,oval)=>oval(48,48,48,48,cherry));
  face(rim,at(-.72,.07),at(.72,.07),2.06,3.5);
  face(shapes.busstop,at(-.72,-.14),at(.72,-.14),2.06,3.5,6,0,100,96);
};

// The mail slot, emblem and collection times wrap around a cast-iron drum.
painters.post=g=>{
  const {at,face,shapes,shadow}=g;
  shadow(at(0,0),.63,.15);
  shoe(g,.71,.63,.09);
  const plain=paint("post-back",12,106,(r,l,oval,c)=>c.drawImage(shapes.post,57,22,7,105,0,0,12,106));
  const n=16;
  for(let i=0;i<n;i++){
    const a=(i-n/2)*PI*2/n,b=a+2*PI/n;
    const p=at(.26*sin(a),-.26*cos(a)),q=at(.26*sin(b),-.26*cos(b));
    if(q.x<=p.x)continue;
    if(i<n/4||i>=3*n/4)face(plain,p,q,.14,1.19);
    else face(shapes.post,p,q,.14,1.19,12+26*(sin(a)+1),22,26*(sin(b)-sin(a)),105);
    const r=at(.298*sin(a),-.298*cos(a)),t=at(.298*sin(b),-.298*cos(b));
    if(t.x>r.x)face(shapes.post,r,t,.07,.17,18,126,11,11);
  }
  const p=at(0,0),rim=r=>[{...p,x:p.x-r*p.f},{...p,x:p.x+r*p.f}];
  face(shapes.post,...rim(.328),1.17,1.4,5,0,65,24);
};

painters.pole=g=>{
  const {item,at,x,y,f,shapes,shadow}=g;
  // Use exactly the insulator coordinates that wireSpan uses on every
  // stretch. If this is the first post it may be seen before a wire.
  const scale=lens.f/Math.hypot(item.z,(x-lens.x+windscreen)/f);
  const anchor=item.anchor??={x,y:y-8.44*scale,w:3.86*scale,f};
  const k=anchor.w/192;
  const height=448*k;
  const fixed=(u,z=0)=>{
    const p=at((u-96)*k/f,z);
    return {...p,f:p.f*k/f};
  };
  shadow(at(0,0),.57);
  // Lower transformer cabinets stand proud of their mounting brackets.
  const vents=paint("transformer",23,61,r=>{
    r(0,0,23,61,ink);r(2,2,19,56,shade);r(4,3,3,53,steel);
    for(let j=13;j<=38;j+=5)r(3,j,17,2,ink);
    r(3,52,17,3,glass);
  });
  for(const u of [42,114]){
    const a=fixed(u),b=fixed(u+37),d=fixed(u,.56),e=fixed(u+37,.56);
    if(d.x<a.x)g.face(vents,d,a,238,299);
    if(e.x>b.x)g.face(vents,b,e,238,299);
    polygon(g.c,g.color(ink),[a,b,e,d].map(p=>[p.x,p.y-238*p.f]));
  }
  const back=paint("pole-back",192,448,(r,l,oval,c)=>{
    c.drawImage(shapes.pole,0,0);c.globalCompositeOperation="source-atop";r(0,0,192,448,"#20193899");
  });
  if(height>82)g.face(back,fixed(0,.21),fixed(192,.21),0,448);
  shoe(g,.48,.47,.27);
  g.face(shapes.pole,fixed(0),fixed(192),0,448);
};

painters.lamp=g=>{
  const {s,c,at,side,shapes,f,shadow,face,fade}=g;
  const w=7*256/344;
  shadow(at(0,0),.63);
  const reverse=side>0;
  const sprite=reverse?paint("mirror-lamp",256,344,(r,l,oval,c)=>{
    c.translate(256,0);c.scale(-1,1);c.drawImage(shapes.lamp,0,0);
  }):shapes.lamp;
  const hood=paint("luminaire",22,20,r=>{
    r(0,0,22,20,ink);r(1,2,20,14,shade);r(1,2,20,2,steel);
    for(let i=0;i<4;i++)r(3+i*5,7,2,7,ink);
    r(2,16,19,3,gold);
  });
  const ux=-side*81*w/256;
  housing(g,ux,0,1.32,.47,6.125,6.59,hood,"#f1bb79");
  housing(g,0,0,.49,.37,.1,1.66,shade);
  shoe(g,.68,.58,.19);
  face(sprite,at(-w*.5,0),at(w*.5,0),0,7);
  const p=at(ux,0),ly=p.y-p.f*6.215;
  const glow=clamp(s.night+.6*s.dusk+.28*s.fog+.38*s.rain)*fade*(1-s.war);
  if(glow>.02){
    lampBeam(c,s,p.x,ly,p.y,f,glow);
    light(c,p.x,ly,2.9*f,2.7*f,"#ffae48",glow*.92);
    light(c,p.x,ly,4*f,.35*f,"#ff9553",glow*.53);
    c.globalAlpha=glow;
    box(c,p.x-.42*f,ly,.84*f,.14*f+1,"#fff5be");
  }
};

function crossing(active){
  return paint("crossing"+active,168,328,(r,l,oval)=>{
    r(75,50,18,275,ink);r(76,52,3,269,shade);
    for(let i=0;i<9;i++){
      const y=54+i*30;
      l(76,y+10,84,y,gold,8);l(77,y+10,85,y,cream,2);
    }
    for(const y of [98,150,237,295]){
      r(71,y,26,6,ink);r(72,y+1,24,3,steel);r(73,y+1,9,2,silver);
    }
    for(const side of [-1,1]){
      for(let j=-60;j<=60;j++){
        const y=44+round(j*.59*side);
        r(84+j,y-8,1,18,ink);
        if(abs(j)>57)continue;
        r(84+j,y-6,1,13,abs(j)>32&&abs(j)<46?shade:gold);
        r(84+j,y-6,1,1,abs(j)>32&&abs(j)<46?steel:cream);
      }
    }
    for(const y of [44,51])oval(84,y,2,2,shade);
    r(29,123,110,14,ink);r(29,124,110,3,steel);
    for(const x of [39,129]){
      const lit=active===(x===39);
      oval(x,131,32,32,ink);oval(x,130,30,30,shade);
      oval(x,131,24,23,ink);oval(x,130,19,18,lit?red:cherry);
      oval(x-1,129,14,13,lit?coral:"#813648");
      for(let i=-2;i<=2;i++){
        for(let j=-2;j<=2;j++)if(i*i+j*j<=6)oval(x+5*i,130+5*j,1,1,lit?cream:brick);
      }
      oval(x,111,26,7,ink);r(x-20,107,40,2,steel);
      for(const dx of [-16,16])r(x+dx,152,3,3,silver);
    }
    r(48,178,72,49,ink);r(51,181,66,43,cream);
    r(54,184,60,37,white);r(62,199,46,9,red);
    for(let i=0;i<19;i++)r(59+i,203-i,1,2*i+1,red);
    for(const x of [54,111])r(x,190,3,3,steel);
    r(68,308,32,19,ink);r(70,309,7,18,steel);
  });
}
painters.crossing=g=>{
  const {at,face,point,c,s,shadow}=g;
  shadow(at(0,0),.48);
  shoe(g,.74,.63,.25);
  const onLeft=!!s.reducedMotion||s.time%1<.5;
  const dark=paint("cross-back",168,328,(r,l,oval,c)=>{
    c.drawImage(crossing(false),0,0);c.globalCompositeOperation="source-in";r(0,0,168,328,ink);
  });
  const w=5*84/328;
  face(dark,at(-w,.16),at(w,.16),0,5);
  housing(g,0,0,1.09,.15,1.54,2.28,shade);
  face(crossing(onLeft),at(-w,0),at(w,0),0,5);
  const [x,y]=point(onLeft?-.685:.685,0,3);
  light(c,x,y,g.f*.68,g.f*.68,"#ff724b",g.fade*(.22+.48*g.night));
};

// A shrine entrance looks across the road. The two posts are roughly
// four metres apart along it; the nearest one hides the tie beam.
painters.torii=g=>{
  const {c,at,point,face,side,shadow}=g;
  const beam=paint("beam",208,18,(r,l)=>{
    r(0,0,208,18,cherry);r(1,1,206,12,red);r(1,1,206,2,coral);
    r(1,11,206,4,brick);
    for(let i=0;i<34;i++){
      const x=4+round(hash(i+7)*186),y=4+i%7;
      r(x,y,3+i%9,1,i%3?"#ffac7649":"#93364b44");
    }
    for(const x of [6,188]){
      r(x,2,14,11,brick);r(x+1,2,12,9,cherry);
      l(x+2,3,x+10,9,coral);l(x+2,9,x+10,3,coral);
    }
  });
  const plaque=paint("plaque",36,58,(r,l)=>{
    r(0,0,36,58,cherry);r(1,1,34,55,gold);r(3,3,30,51,ink);r(5,5,26,47,glass);r(7,7,22,43,ink);
    // 山神
    r(17,11,2,13,cream);r(10,15,2,10,cream);r(24,15,2,10,cream);r(11,23,15,2,cream);
    l(11,29,13,31,cream,2);r(9,33,7,2,cream);l(14,35,9,40,cream,2);
    r(12,38,2,8,cream);l(13,37,15,39,cream);
    r(20,28,2,19,cream);r(16,32,11,2,cream);r(16,37,11,1,cream);
    r(16,41,11,2,cream);r(16,34,2,7,cream);r(25,34,2,7,cream);
  });
  function pillar(d){
    const x=d*1.88;
    shadow(at(x,0),.82,.27);
    shoe(g,.87,.86,.19,x,0);
    // The shaft narrows and leans slightly towards the centre.
    const a=at(x,0),b=at(x-d*.24,0);
    const foot=u=>[a.x+u*a.f,a.y-.18*a.f],cap=u=>[b.x+u*.83*b.f,b.y-5.12*b.f];
    for(const [u,v,col] of [[-.32,.32,cherry],[-.28,.16,red],[-.23,-.16,coral],[.13,.25,brick]]){
      polygon(c,g.color(col),[foot(u),foot(v),cap(v),cap(u)]);
    }
    const base=paint("torii-base",34,49,r=>{
      r(0,0,34,49,ink);r(2,3,29,2,gold);r(3,6,13,39,shade);r(4,6,3,39,steel);
      r(1,40,32,3,glass);r(3,42,13,2,silver);
    });
    face(base,{...a,x:a.x-.365*a.f},{...a,x:a.x+.365*a.f},.17,.95);
    face(beam,...housing(g,x-d*.23,-.29,.79,.61,4.72,5,brick,cherry),4.72,5);
  }
  pillar(-side);
  face(beam,...housing(g,0,-.1,4.95,.24,3.83,4.21,brick,cherry),3.83,4.21);
  pillar(side);
  // Rice straw rope with folded paper streamers.
  let last=point(-1.52,-.3,3.84);
  for(let i=1;i<=16;i++){
    const t=i/8-1,y=3.32+.52*t*t,x=t*1.52;
    const q=point(x,-.3,y);
    line(c,...last,...q,g.color(rust),max(1,round(.076*g.f)));
    line(c,...last,...q,g.color(cream),max(1,round(.029*g.f)));
    if(i%3===2){
      const a=point(x-.06,-.3,y-.22),b=point(x+.04,-.3,y-.39);
      line(c,...q,...a,g.color(white),max(1,round(.11*g.f)));
      line(c,...a,...b,g.color(cream),max(1,round(.08*g.f)));
    }
    last=q;
  }
  face(beam,...housing(g,0,-.32,5.76,.67,4.94,5.32,brick,cherry),4.94,5.32);
  face(plaque,...housing(g,0,-.4,.72,.18,4.04,5.12,rust,ink),4.04,5.12);
  // The dark copper roof curls up at either end. Show its soffit and the
  // triangular near end as well as the pitched surface facing the street.
  const roof=x=>5.29+.33*(x/3.29)**4;
  for(let i=0;i<8;i++){
    const a=side*(i-4)*.82,b=a+side*.82,u=roof(a),v=roof(b);
    polygon(c,g.color(ink),[point(a,-.61,u),point(a,.61,u),point(b,.61,v),point(b,-.61,v)]);
    polygon(c,g.color(shade),[point(a,-.61,u),point(a,0,u+.44),point(b,0,v+.44),point(b,-.61,v)]);
    line(c,...point(a,-.55,u-.01),...point(a,.55,u-.01),g.color(shade),max(1,round(.06*g.f)));
    line(c,...point(a,0,u+.44),...point(b,0,v+.44),g.color(steel),max(1,round(.07*g.f)));
    line(c,...point(a,-.61,u),...point(b,-.61,v),g.color(ink),max(1,round(.12*g.f)));
  }
  const x=3.28*side,h=roof(x);
  polygon(c,g.color(ink),[point(x,-.61,h),point(x,0,h+.45),point(x,.61,h+.02)]);
  line(c,...point(x,-.61,h),...point(x,0,h+.45),g.color(steel),max(1,round(.058*g.f)));
};

// The tower and nacelle stay put. Only the three tapered blades turn,
// in a plane fixed to the prevailing wind rather than the view direction.
painters.wind=g=>{
  const {c,s,point,at,face,item,shadow}=g;
  const hub=17.57,seed=hash(round((item.d??s.distance+item.z)*.1));
  shadow(at(0,0),1.45,.35);
  const mast=paint("turbine",36,306,r=>{
    for(let y=0;y<306;y++){
      const x=round(9*(1-y/306)),w=36-2*x;
      r(x,y,w,1,glass);r(x,y,round(.75*w),1,silver);
      r(x,y,round(.49*w),1,cream);r(x+2,y,round(.19*w),1,white);
      if(y%62===35)r(x,y,w,1,steel);
    }
    r(15,268,12,36,steel);r(16,269,9,34,silver);r(18,286,3,2,ink);
  });
  face(mast,at(-.94,0),at(.94,0),0,hub);
  const rear=paint("generator",78,36,r=>{
    r(0,0,78,36,steel);r(1,2,76,24,silver);r(2,2,74,4,white);
    for(let i=0;i<9;i++)r(31+i*4,10,2,11,glass);
    r(8,10,15,7,rust);r(9,11,11,2,coral);
  });
  const [a,b]=housing(g,0,-.96,1.96,3.45,hub-.94,hub+.96,rear,glass);
  face(rear,a,b,hub-.94,hub+.96);
  const start=seed*6.28+(s.reducedMotion?0:s.time*(.52+.13*seed));
  for(let i=0;i<3;i++){
    const angle=start+2*PI*i/3,x=cos(angle),y=sin(angle);
    const blade=(d,j,z=-1.36)=>point(d*x-j*y,z,hub+d*y+j*x);
    polygon(c,g.color(steel),[blade(.1,-.36),blade(2.9,-.77),blade(11.35,-.15),blade(11.35,.1),blade(2.2,.55),blade(.1,.43)]);
    polygon(c,g.color(cream),[blade(.1,-.36),blade(2.9,-.77),blade(11.35,-.15),blade(2.7,.21),blade(.1,.32)]);
    line(c,...blade(1.1,0),...blade(10.8,-.12),g.color(white),max(1,round(.13*g.f)));
    line(c,...blade(10.2,0),...blade(11.34,-.06),g.color(coral),max(1,round(.26*g.f)));
  }
  const spinner=paint("spinner",32,32,(r,l,oval)=>{
    oval(16,16,15,15,steel);oval(14,14,14,14,cream);
    oval(13,13,9,10,white);oval(10,11,4,4,coral);
  });
  face(spinner,at(-1,-1.75),at(1,-1.75),hub-1,hub+1);
};

painters.cone=g=>{
  const {at,face,shadow}=g;
  shadow(at(0,0),.58,.13);
  const base=paint("cone-base",64,10,r=>{
    r(0,0,64,10,ink);r(2,1,60,6,cherry);r(3,1,57,2,red);
  });
  face(base,...housing(g,0,-.31,.64,.62,0,.09,ink,ink,brick),0,.09);
  const sleeve=paint("cone",52,86,(r,l,oval)=>{
    for(let j=0;j<83;j++){
      const stripe=(j>=23&&j<=31)||(j>=48&&j<=61);
      const d=4+round(j*.25);
      r(26-d,j,d*2,1,stripe?steel:brick);r(26-d,j,round(1.52*d),1,stripe?cream:red);
      r(27-d,j,round(.45*d),1,stripe?white:coral);
    }
    oval(26,82,24,3,cherry);oval(26,80,23,3,brick);
    oval(26,2,4,2,coral);r(24,1,4,1,cherry);
  });
  face(sleeve,at(-.235,0),at(.235,0),.075,.82);
};

// The long wall follows the verge, leaving the lane clear.
function burlap(end){
  return paint("bags"+end,end?48:240,92,(r,l)=>{
    r(0,2,end?48:240,89,shade);
    for(let j=0;j<4;j++){
      const count=end?1:j%2?5:6;
      for(let i=0;i<count;i++){
        const x=end?0:i*48-(j%2?0:24),y=23*j+(i+j)%2;
        r(x,y+3,48,16,shade);r(x+2,y+2,44,21,"#62484a");
        r(x+3,y+1,42,18,end?"#826052":"#a68467");
        r(x+5,y,36,13,end?"#a68061":"#bda174");
        r(x+7,y,30,3,"#e0b683");r(x+10,y,20,1,cream);
        for(let k=0;k<11;k++){
          const u=x+5+round(hash(191*i+41*j+k)*33);
          r(u,y+4+k,2+k%2,1,k%3?"#72554466":"#ffdb9790");
        }
        l(x+3,y+6,x+11,y+12,"#806052");l(x+40,y+5,x+33,y+13,"#967554");
        r(x+5,y+17,34,1,"#675044");
      }
    }
  });
}
painters.sandbags=g=>{
  const {at,face,shadow}=g;
  shadow(at(0,0),1.06,.34);
  const [a,b]=housing(g,0,-.24,2.45,.52,0,.93,burlap(true),shade,"#b1976f");
  face(burlap(false),a,b,0,.93);
};
