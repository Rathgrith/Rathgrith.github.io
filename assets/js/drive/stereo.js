// Use the homepage's LCD, lyrics and catalog with the car's own transport.
// This panel never creates a second player or connects to a station on open.
const el=id=>document.getElementById(id);
const pad=n=>String(Math.floor(n)).padStart(2,"0");
const minutes=n=>Math.floor(n/60)+":"+pad(n%60);
const text=(node,value)=>{if(node.textContent!==value)node.textContent=value;};

export function mountStereo(audio,s,save){
  const root=el("receiver"),seek=el("seek"),title=el("now-playing");
  const button=key=>root.querySelector('[data-do="'+key+'"]');
  const play=button("radio"),mute=button("mute");
  const lyric=el("lyric"),lyrics=window.RadioLyrics.mount(lyric);
  const meter=el("meter").getContext("2d");
  const dial=root.querySelectorAll(".radio-tuner__dial span");
  const tracks=audio.tape.tracks;
  el("tape-total").textContent=tracks.length+" tracks · "+minutes(tracks.reduce((n,t)=>n+t.duration,0));
  const songs=tracks.map((track,i)=>{
    const row=document.createElement("button");
    row.dataset.song=i;
    for(const [j,label] of [pad(i+1),track.title,track.artist,minutes(track.duration)].entries()){
      const line=document.createElement(j===1?"strong":"span");
      line.textContent=label;row.append(line);
    }
    el("tracklist").append(row);
    return row;
  });
  const stations=audio.stations.map(({name,frequency},i)=>{
    const row=document.createElement("button");
    row.dataset.station=i;
    const label=document.createElement("span");
    label.textContent=frequency;
    row.append(label,document.createTextNode(name));
    el("streams").append(row);
    return row;
  });
  seek.oninput=()=>{audio.seek(+seek.value);progress();};
  seek.onchange=save;
  function progress(){
    if(audio.band==="fm"||!audio.trackInfo)return;
    const seconds=audio.trackTime||0;
    const ratio=100*seconds/Math.max(1,audio.trackInfo?.duration||0);
    text(el("elapsed"),minutes(seconds));
    seek.value=seconds;
    seek.setAttribute("aria-valuetext",minutes(seconds));
    seek.style.setProperty("--seek",ratio+"%");
    el("needle").style.left=ratio+"%";
    lyrics.setTime(seconds);
  }
  function fit(){
    const wrap=title.parentNode,extra=title.scrollWidth-wrap.clientWidth;
    wrap.toggleAttribute("data-marquee",!s.reducedMotion&&extra>2);
    wrap.style.setProperty("--marquee-shift",-Math.max(0,extra+4)+"px");
  }
  new ResizeObserver(fit).observe(title.parentNode);
  function display(force){
    const fm=audio.band==="fm",track=audio.trackInfo;
    const on=audio.on&&!audio.paused,scanning=fm&&!!audio.timeout;
    root.dataset.bgmState=on?"playing":"paused";
    root.dataset.bgmTuning=String(scanning);
    root.classList.toggle("still",s.reducedMotion);
    text(el("channel"),fm?"FM "+audio.frequency:"TAPE "+pad(audio.trackIndex+1));
    text(title,fm?audio.station:audio.track);
    text(el("signal"),!on?"STOP":audio.mix.muted?"MUTE":fm?scanning?"SCAN":"LIVE":"MP3");
    text(el("meter-band"),fm?"FM":"TIME");
    text(el("tuner-state"),audio.fallback&&audio.on?"Signal lost · Tape resumed":"Internet radio");
    text(el("artist"),fm?(scanning?"Tuning…":"Internet radio · "+audio.station):track?.artist||"");
    const song=fm?null:track;
    if(song&&(force||song!==current)){
      const list=el("tracklist"),row=songs[audio.trackIndex];
      if(list.scrollHeight>list.clientHeight)list.scrollTop=row.offsetTop-list.offsetTop-(list.clientHeight-row.offsetHeight)/2;
    }
    if(song!==current){
      current=song;
      lyrics.setTrack(song?.id,song?.lyrics);
    }
    lyric.hidden=!song?.lyrics;
    el("artist").hidden=!lyric.hidden;
    title.title=fm?audio.station:audio.track+" · "+track?.artist;
    fit();
    dial.forEach((node,i)=>text(node,String(fm?76+8*i:25*i)));
    seek.disabled=fm||!track;
    if(fm){
      el("needle").style.left=(+audio.frequency-76)/32*100+"%";
      text(el("elapsed"),"FM");text(el("duration"),"LIVE");
      seek.value=0;seek.style.setProperty("--seek","0%");
      seek.removeAttribute("aria-valuetext");
    }else{
      seek.max=track?.duration||0;
      text(el("duration"),minutes(track?.duration||0));
    }
    play.querySelector("path").setAttribute("d",on?"M3 2h4v12H3zM9 2h4v12H9z":"M4 2v12l10-6z");
    play.title=on?"Pause (R)":"Play (R)";
    play.setAttribute("aria-label",play.title);
    mute.setAttribute("aria-pressed",audio.mix.muted);
    mute.title=audio.mix.muted?"Unmute (U)":"Mute (U)";
    mute.setAttribute("aria-label",mute.title);
    const volume=el("stereo-volume");
    volume.value=Math.round(audio.volume*100);
    volume.style.setProperty("--seek",volume.value+"%");
    text(volume.nextElementSibling,volume.value+"%");
    button("tape").setAttribute("aria-pressed",!fm);
    button("fm").setAttribute("aria-pressed",fm);
    button("skip").disabled=button("rewind").disabled=fm;
    songs.forEach((b,i)=>b.setAttribute("aria-pressed",!fm&&i===audio.trackIndex));
    stations.forEach((b,i)=>b.setAttribute("aria-pressed",fm&&i===audio.preset));
  }
  function bars(){
    const data=!s.reducedMotion&&audio.tape.spectrum(true);
    meter.clearRect(0,0,360,24);
    for(let i=0;i<36;i++){
      const height=Math.round((data?.[i]||0)*8);
      for(let j=0;j<8;j++){
        meter.fillStyle=j>=height?"#234343":j===7?"#ffbe88":"#8bf0c5";
        meter.fillRect(i*10,21-j*3,8,2);
      }
    }
  }
  let current,previous,lastPaint=0;
  return {
    update(force=false){
      const now=performance.now();
      if(!force&&now-lastPaint<50)return;
      lastPaint=now;
      const state=[audio.band,audio.preset,audio.trackIndex,audio.on,audio.paused,!!audio.timeout,audio.fallback,audio.mix.muted,audio.volume].join("/");
      if(force||previous!==state){previous=state;display(force);}
      progress();bars();
    }
  };
}
