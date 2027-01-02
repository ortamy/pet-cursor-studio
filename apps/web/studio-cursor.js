import { DEFAULT_CONFIG,normalizeConfig,renderPet,animationPose,STATES,PETS } from '../../packages/core/index.js?v=2.0.0-1';
const INPUTS='input, textarea, select, button, a[href], [contenteditable]:not([contenteditable="false"]), [data-native-cursor]';
export const studioDefaults={...DEFAULT_CONFIG,petId:'dog',color:PETS.find(p=>p.id==='dog').color,size:108,outline:0};
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
export const damp=(from,to,dt,tau=45)=>from+(to-from)*(1-Math.exp(-Math.max(0,dt)/tau));
export const motionHeading=(vx,vy,old=.3)=>Math.hypot(vx,vy)<12?old:Math.atan2(vx,vy);
// Critically damped visual follow, independently derived from the homogeneous
// damped oscillator equation; time and velocity use ms and px/s respectively.
// No integration step or new dependency is needed. The marker remains raw.
const FOLLOW_OMEGA=32;
export const visualSpring=(position,time)=>({position,velocity:0,target:position,time});
export function sampleVisualSpring(s,time){
  const t=Math.max(0,time-s.time)/1000;
  if(t===0)return {position:s.position,velocity:s.velocity};
  // Long-hidden tabs have fully settled; guard infinity * zero as well.
  if(t>8)return {position:s.target,velocity:0};
  const displacement=s.position-s.target;
  const slope=s.velocity+FOLLOW_OMEGA*displacement;
  const decay=Math.exp(-FOLLOW_OMEGA*t);
  return {
    position:s.target+(displacement+slope*t)*decay,
    velocity:(s.velocity-FOLLOW_OMEGA*slope*t)*decay,
  };
}
export function retargetVisualSpring(s,target,time){
  if(s.target===target)return s;
  const at=Math.max(s.time,time),pose=sampleVisualSpring(s,at);
  return {...pose,target,time:at};
}

export function createStudioCursor({root,hero,config=studioDefaults,onState=()=>{},onRenderer=()=>{}}){
  const doc=root.ownerDocument,win=doc.defaultView,motion=win.matchMedia('(prefers-reduced-motion: reduce)');
  let current=normalizeConfig(config),parentCursor=root.style.cursor;
  let frame=0,disposed=false,visible=true,inside=false,enabled=current.enabled,previewUntil=0,eventUntil=0,previewState='idle',eventState='',state='idle',since=0,last=0,lastMove=0,lastPointer=0;
  let px=0,py=0,vx=0,vy=0,heading=.3,perch=null,shakeDir=0,shakeTime=0,shakeCount=0;
  let followX=visualSpring(0,0),followY=visualSpring(0,0);
  let renderer=null,loading=false,loadFailed=false,rendererMode='svg',lastDrawing='',lastMode='',lastRenderState='',nextRestart=false,webglLost=false;
  let configGeneration=0;
  const overlay=doc.createElement('div'), art=doc.createElement('div'), marker=doc.createElement('span');
  overlay.className='live-pet-cursor';overlay.setAttribute('aria-hidden','true');art.className='live-pet-art';
  marker.className='live-pet-hotspot';marker.setAttribute('aria-hidden','true');
  Object.assign(overlay.style,{position:'absolute',top:'0',left:'0',display:'none',pointerEvents:'none',zIndex:'10',willChange:'transform'});
  Object.assign(art.style,{width:'100%',height:'100%',transformOrigin:'50% 72%'});
  Object.assign(marker.style,{position:'absolute',top:'0',left:'0',display:'none',width:'9px',height:'9px',border:'2px solid white',background:'#243120',borderRadius:'50%',boxShadow:'0 0 0 1px #26342580',pointerEvents:'none',zIndex:'20',willChange:'transform'});
  overlay.append(art);root.append(overlay,marker);
  const canvas=doc.createElement('canvas');canvas.className='puppy-canvas';
  Object.assign(canvas.style,{width:'100%',height:'100%',display:'block',pointerEvents:'none'});
  canvas.setAttribute('aria-hidden','true');
  const nativeTarget=e=>e?.target instanceof win.Element&&e.target.closest(INPUTS);
  function restore(){marker.style.display='none';root.style.cursor=parentCursor;overlay.style.display='none';hero.style.visibility='visible';}
  function placeMarker(){marker.style.transform=`translate3d(${px-4.5}px,${py-4.5}px,0)`;marker.style.display='block';root.style.cursor='none';}
  function coords(e){const r=root.getBoundingClientRect();return [e.clientX-r.left-root.clientLeft+root.scrollLeft,e.clientY-r.top-root.clientTop+root.scrollTop];}
  function posterEligible(){return current.petId==='dog'&&current.color===studioDefaults.color&&current.shading&&current.eyeRing;}
  function fallbackMode(){return posterEligible()?'poster':'svg';}
  function drawSvg(host){const poster=posterEligible();const key=current.petId+'|'+current.color+'|'+current.outline+'|'+current.eyeRing+'|'+current.shading+'|'+host.id+'|'+(host===hero?'hero':'cursor');
    if(lastDrawing!==key||!host.querySelector(poster?'img':'svg')){
      if(poster){const img=doc.createElement('img');img.src=new URL('./assets/puppy.webp',import.meta.url).href;img.alt='';img.draggable=false;Object.assign(img.style,{width:'100%',height:'100%',objectFit:'contain',display:'block',pointerEvents:'none'});host.replaceChildren(img);}
      else host.innerHTML=renderPet(current.petId,current);
      lastDrawing=key;
    }
  }
  function loadPuppy(){
    if(loading||renderer||loadFailed||current.petId!=='dog'||disposed)return;
    // Show the original rendered puppet while the local 3D asset loads, or on GPUs without WebGL.
    loading=true;onRenderer('loading');
    import('./puppy-renderer.js?v=2.0.0-2').then(m=>m.createPuppyRenderer({canvas,modelUrl:new URL('./assets/puppy.glb',import.meta.url)})).then(r=>{
      loading=false;
      if(disposed||webglLost){r.dispose();return;}
      renderer=r;rendererMode='3d';onRenderer(current.petId==='dog'?'3d':'svg');lastDrawing='';wake();
    }).catch(()=>{loading=false;loadFailed=true;rendererMode=fallbackMode();onRenderer(rendererMode);wake();});
  }
  function loseContext(e){e.preventDefault();webglLost=true;loadFailed=true;renderer?.dispose();renderer=null;rendererMode=fallbackMode();onRenderer(rendererMode);lastDrawing='';wake();}
  canvas.addEventListener('webglcontextlost',loseContext);
  function wake(){if(!disposed&&visible&&!doc.hidden&&!frame)frame=win.requestAnimationFrame(tick);}
  function setState(s,now){
    if(s===state&&!nextRestart)return;
    state=s;since=now;
    onState(s==='idle'?'idle':s==='run'?'move':s);
  }
  function trigger(s,now,duration){eventState=s;eventUntil=now+duration;nextRestart=true;setState(s,now);wake();}
  function pointer(e){
    if(!enabled||e.pointerType==='touch'||nativeTarget(e)){leave();return;}
    const now=win.performance.now(),[nx,ny]=coords(e),dt=Math.max(8,now-lastPointer);
    if(!inside){followX=visualSpring(nx,now);followY=visualSpring(ny,now);vx=0;vy=0;shakeCount=0;}
    else{
      const dx=(nx-px)/dt*1000,dy=(ny-py)/dt*1000;
      vx=damp(vx,dx,dt,22);vy=damp(vy,dy,dt,22);
      const dir=Math.sign(dx);
      if(Math.abs(dx)>1000&&dir!==shakeDir&&dir){
        if(now-shakeTime<280)shakeCount++;else shakeCount=1;
        shakeDir=dir;shakeTime=now;
        if(shakeCount>=3&&now>=eventUntil&&!motion.matches){trigger('shake',now,650);shakeCount=0;}
      }
    }
    px=nx;py=ny;inside=true;lastMove=lastPointer=now;previewUntil=0;perch=e.target instanceof win.Element?e.target.closest('[data-perch]'):null;
    if(motion.matches){followX=visualSpring(px,now);followY=visualSpring(py,now);}
    else {followX=retargetVisualSpring(followX,px,now);followY=retargetVisualSpring(followY,py,now);}
    placeMarker();wake();
  }
  function leave(){inside=false;perch=null;restore();wake();}
  function click(e){if(!enabled||e.pointerType==='touch'||nativeTarget(e))return;if(!inside)pointer(e);trigger('click',win.performance.now(),700);}
  function wheel(e){if(inside&&enabled&&!nativeTarget(e))trigger('scroll',win.performance.now(),620);}
  function key(e){if(!enabled||e.repeat||nativeTarget(e))return;if(/^AudioVolume(?:Up|Down|Mute)$|^Volume(?:Up|Down|Mute)$/.test(e.key)||((e.altKey||e.ctrlKey||e.metaKey)&&e.shiftKey&&e.code==='KeyP'))trigger('shortcut',win.performance.now(),650);}
  function update(patch={}){
    const merged={...current,...patch};
    if(patch.petId&&patch.petId!==current.petId&&!Object.hasOwn(patch,'color'))delete merged.color;
    current=normalizeConfig(merged);enabled=current.enabled;configGeneration++;
    if(!enabled){inside=false;previewUntil=eventUntil=0;restore();}
    lastDrawing='';
    if(current.petId==='dog'){if(renderer&&!webglLost)onRenderer('3d');else if(loadFailed){rendererMode=fallbackMode();onRenderer(rendererMode);drawSvg(inside?art:hero);}else loadPuppy();}
    else {onRenderer('svg');drawSvg(inside?art:hero);}
    wake();
  }
  function preview(s){if(!STATES.includes(s)||!enabled)return;inside=false;restore();previewState=s;const now=win.performance.now();previewUntil=now+(s==='rest'||s==='perch'?2400:s==='move'?1300:950);eventUntil=0;nextRestart=true;setState(s,now);wake();}
  function tick(now){
    frame=0;if(disposed||!visible||doc.hidden)return;
    const dt=last?Math.min(50,now-last):16;last=now;
    const reduced=motion.matches;
    let mode=inside&&enabled?'cursor':'hero',s='idle';
    const previewing=enabled&&now<previewUntil;
    if(previewing)s=previewState;
    else if(enabled&&now<eventUntil)s=eventState;
    else if(mode==='cursor'){
      if(now-lastMove>1150)s=perch&&root.contains(perch)?'perch':'rest';
      else s=Math.hypot(vx,vy)>650?'run':'move';
    }
    setState(s,now);
    const host=mode==='cursor'?art:hero;
    const displaySize=mode==='cursor'?current.size:Math.round(Math.max(100,hero.clientWidth||320));
    if(mode==='cursor'){
      hero.style.visibility='hidden';overlay.style.display='block';overlay.style.width=overlay.style.height=current.size+'px';
      let tx=px,ty=py;
      if(s==='perch'&&perch&&root.contains(perch)){const p=perch.getBoundingClientRect(),r=root.getBoundingClientRect();tx=p.left-r.left+p.width/2;ty=p.top-r.top+10;}
      if(reduced){followX=visualSpring(tx,now);followY=visualSpring(ty,now);}
      else {followX=retargetVisualSpring(followX,tx,now);followY=retargetVisualSpring(followY,ty,now);}
      const x=sampleVisualSpring(followX,now).position,y=sampleVisualSpring(followY,now).position;
      const pad=current.size*.13;
      const cx=clamp(x,pad,Math.max(pad,root.clientWidth-pad));
      const cy=clamp(y,pad,Math.max(pad,root.clientHeight-pad));
      overlay.style.transform=`translate3d(${cx-current.size*.5}px,${cy-current.size*.73}px,0)`;
      placeMarker();
    }else restore();
    heading=motionHeading(vx,vy,heading);
    const use3D=current.petId==='dog'&&renderer&&!webglLost;
    if(use3D){
      if(canvas.parentNode!==host){host.replaceChildren(canvas);lastDrawing='';}
      host.style.transform=host===hero?'':'none';
      if(lastRenderState!==s||nextRestart)lastRenderState=s;
      renderer.render({state:s,vx,vy,config:current,dt,displaySize,reduced:reduced||!enabled,mode,restart:nextRestart,heading});
    }else{
      drawSvg(host);
      const pose=animationPose(s==='idle'?'rest':s==='run'?'move':s,now-since,vx,vy,reduced||!enabled);
      const svg=host.querySelector('svg,img');
      if(svg){svg.style.transform=`translate(${pose.x}px,${pose.y}px) rotate(${pose.angle}deg) scale(${pose.scaleX},${pose.scaleY})`;const eyes=svg.querySelector?.('[data-pet-eyes]');if(eyes)eyes.style.transform=`scaleY(${s==='idle'?1:pose.blink})`;}
    }
    nextRestart=false;lastMode=mode;
    vx*=Math.exp(-dt/150);vy*=Math.exp(-dt/150);
    // No idle loop on reduced-motion or paused mode; wake only for UI events.
    if(enabled&&!reduced)wake();
  }
  const listeners=[[root,'pointerenter',pointer],[root,'pointermove',pointer],[root,'pointerleave',leave],[root,'pointerdown',click],[root,'wheel',wheel],[win,'keydown',key],[win,'blur',leave],[doc,'visibilitychange',()=>{if(doc.hidden){restore();inside=false;if(frame)win.cancelAnimationFrame(frame);frame=0;}else wake();}],[motion,'change',()=>{if(motion.matches){const now=win.performance.now();followX=visualSpring(px,now);followY=visualSpring(py,now);}wake();}],[win,'resize',()=>wake()]];
  for(const [el,e,f] of listeners)el.addEventListener(e,f,{passive:true});
  const observer='IntersectionObserver'in win?new win.IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(!visible){inside=false;restore();if(frame)win.cancelAnimationFrame(frame);frame=0;}else wake();}):null;
  observer?.observe(root);
  function destroy(){if(disposed)return;disposed=true;if(frame)win.cancelAnimationFrame(frame);observer?.disconnect();for(const [el,e,f] of listeners)el.removeEventListener(e,f);canvas.removeEventListener('webglcontextlost',loseContext);renderer?.dispose();overlay.remove();marker.remove();root.style.cursor=parentCursor;hero.style.visibility='visible';}
  loadPuppy();wake();
  return {update,preview,destroy,getConfig:()=>({...current}),getRenderer:()=>current.petId==='dog'?rendererMode:'svg'};
}
