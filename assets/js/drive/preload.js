// Generate expensive weather textures in small batches after first paint.
// An immediate jump to a rainy route can finish the same job synchronously.
const pending=[];
export function stagedTexture(paint){
  const steps=paint();
  let result;
  function advance(){
    if(!result?.done)result=steps.next();
    return result.done;
  }
  pending.push(advance);
  return ()=>{
    while(!advance()){ /* Finish the remaining batches on first use. */ }
    return result.value;
  };
}

export function warmTextures(){
  function batch(){
    const start=performance.now();
    do {
      if(pending[0]())pending.shift();
    } while(pending.length&&performance.now()-start<2);
    if(pending.length)schedule();
  }
  function schedule(){
    if(window.requestIdleCallback)window.requestIdleCallback(batch,{timeout:160});
    else requestAnimationFrame(()=>setTimeout(batch,0));
  }
  if(pending.length)schedule();
}
