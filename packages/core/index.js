/* Pet Cursor Studio — independently drawn vector rigs and a tiny DOM controller. */
export const PETS = Object.freeze([
  {id:'cat',name:'Miso',category:'Cats',color:'#e8a27c'},
  {id:'dog',name:'Biscuit',category:'Dogs',color:'#d7ab82'},
  {id:'spider',name:'Pip',category:'Spiders',color:'#9484bf'},
  {id:'bunny',name:'Clover',category:'Small pets',color:'#a8c8ae'},
  {id:'fox',name:'Maple',category:'Wild',color:'#e68b62'},
].map(Object.freeze));
export const STATES = Object.freeze(['move','click','scroll','shake','rest','perch','shortcut']);
export const DEFAULT_CONFIG = Object.freeze({petId:'cat',color:PETS[0].color,size:72,outline:2,eyeRing:true,shading:true,enabled:true});
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const record=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
const pet=id=>PETS.find(p=>p.id===id);
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const hex=s=>typeof s==='string'&&/^#[0-9a-f]{6}$/i.test(s)?s.toLowerCase():typeof s==='string'&&/^#[0-9a-f]{3}$/i.test(s)?('#'+[...s.slice(1)].map(c=>c+c).join('')).toLowerCase():null;
export function normalizeConfig(raw={}){
  if(!record(raw))raw={};
  const selected=pet(raw.petId)||PETS[0];
  const number=(key,a,b)=>typeof raw[key]==='number'&&Number.isFinite(raw[key])?clamp(raw[key],a,b):DEFAULT_CONFIG[key];
  const bool=key=>typeof raw[key]==='boolean'?raw[key]:DEFAULT_CONFIG[key];
  return {petId:selected.id,color:hex(raw.color)||selected.color,size:Math.round(number('size',32,120)),outline:Math.round(number('outline',0,5)*10)/10,eyeRing:bool('eyeRing'),shading:bool('shading'),enabled:bool('enabled')};
}
export function exportPack(config){return JSON.stringify({version:1,config:normalizeConfig(config)},null,2);}
export function importPack(source){
  if(typeof source!=='string'||source.length>4096)throw new Error('Invalid pet pack: use a JSON file under 4KB.');
  let pack;
  try{pack=JSON.parse(source);}catch{throw new Error('Invalid pet pack: malformed JSON.');}
  if(!record(pack)||Object.keys(pack).some(k=>!['version','config'].includes(k))||pack.version!==1||!record(pack.config))throw new Error('Unsupported pet pack format.');
  const c=pack.config;
  if(Object.keys(c).some(k=>!own(DEFAULT_CONFIG,k))||!pet(c.petId))throw new Error('Unknown pet or pack property.');
  if(own(c,'color')&&!hex(c.color))throw new Error('Invalid pack color.');
  for(const [k,min,max] of [['size',32,120],['outline',0,5]])if(own(c,k)&&(typeof c[k]!=='number'||!Number.isFinite(c[k])||c[k]<min||c[k]>max))throw new Error('Invalid pack '+k+'.');
  for(const k of ['eyeRing','shading','enabled'])if(own(c,k)&&typeof c[k]!=='boolean')throw new Error('Invalid pack '+k+'.');
  return normalizeConfig(c);
}
const mix=(c,target,t)=>{
  const v=[1,3,5].map(i=>Math.round(parseInt(c.slice(i,i+2),16)*(1-t)+target*t).toString(16).padStart(2,'0'));
  return '#'+v.join('');
};
const ink='#392f39', cream='#fff3e3', blush='#e89189';
/* Shapes are authored in a 128-unit coordinate space. No user-provided SVG fragments. */
export function renderPet(petId,config={}){
  const c=normalizeConfig({...config,petId});
  const fill=c.color, dark=mix(fill,32,.22), light=mix(fill,255,.38);
  const stroke=c.outline?ink:'none', line=`stroke="${stroke}" stroke-width="${c.outline}" stroke-linecap="round" stroke-linejoin="round"`;
  const path=(d,f=fill,extra='')=>`<path d="${d}" fill="${f}" ${line} ${extra}/>`;
  const ellipse=(x,y,rx,ry,f=fill,extra='')=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}" ${extra.includes('stroke="none"')?"":line} ${extra}/>`;
  const simple=(d,f)=>`<path d="${d}" fill="${f}"/>`;
  const dot=(x,y,r,f)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
  const face=(x1,x2,y,ny,s=1)=>`
    ${c.eyeRing?ellipse(x1,y,8*s,9*s,cream,'stroke="none"')+ellipse(x2,y,8*s,9*s,cream,'stroke="none"'):''}
    <g data-pet-eyes="" style="transform-origin:center;transform-box:fill-box">
      ${dot(x1,y,4.9*s,ink)}${dot(x2,y,4.9*s,ink)}
      ${dot(x1-1.4*s,y-1.8*s,1.45*s,'#fff')}${dot(x2-1.4*s,y-1.8*s,1.45*s,'#fff')}
    </g>
    ${dot(x1-7*s,y+10*s,3.6*s,blush)}${dot(x2+7*s,y+10*s,3.6*s,blush)}
    <path d="M${(x1+x2)/2-4*s} ${ny}q${4*s} ${-3*s} ${8*s} 0l${-4*s} ${4*s}Z" fill="${ink}"/>
    <path d="M${(x1+x2)/2} ${ny+4*s}q${-3*s} ${6*s} ${-7*s} ${3*s}m${7*s} ${-3*s}q${3*s} ${6*s} ${7*s} ${3*s}" fill="none" stroke="${ink}" stroke-width="1.6" stroke-linecap="round"/>
  `;
  let body='';
  switch(c.petId){
    case 'cat':
      body=path('M38 96Q14 99 16 79Q17 70 24 74Q21 89 39 87Z',dark)+ellipse(65,87,28,27)+ellipse(61,94,18,19,light,'stroke="none"')+path('M36 52L31 19Q31 13 37 17L53 29Q65 24 79 29L98 17Q102 15 102 22L97 52Q105 78 82 88Q62 96 43 82Q28 72 36 52Z')+simple('M38 23L41 43L51 31Z','#f0b0a6')+simple('M95 24L81 32L94 43Z','#f0b0a6')+ellipse(50,106,13,7)+ellipse(79,106,13,7)+simple('M59 31L65 43L71 31Z',dark)+face(49,80,57,68)+`<path d="M32 66l-9 -2m10 8l-10 3m73 -9l9 -2m-10 8l10 3" stroke="${ink}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
      break;
    case 'dog':
      body=path('M84 87Q114 83 110 69Q107 62 102 71Q100 78 87 78Z',dark)+ellipse(65,88,27,26)+ellipse(61,93,15,18,cream,'stroke="none"')+path('M37 32Q25 24 17 45Q11 65 20 79Q35 87 44 59Z',dark)+path('M91 32Q103 24 111 45Q117 65 108 79Q93 87 84 59Z',dark)+path('M32 49Q33 25 65 25Q96 25 97 49L98 68Q94 88 65 89Q35 88 31 68Z')+ellipse(65,71,23,16,cream,'stroke="none"')+ellipse(49,107,13,7)+ellipse(81,107,13,7)+face(49,80,54,66)+simple('M61 77Q65 83 69 77Z','#dd8f91');
      break;
    case 'spider':{
      const legs=['M44 76Q27 60 14 74Q8 81 12 89','M41 84Q22 75 11 91Q6 99 11 105','M46 94Q29 91 23 107Q21 113 26 117','M53 99Q41 108 43 119','M84 76Q101 60 114 74Q120 81 116 89','M87 84Q106 75 117 91Q122 99 117 105','M82 94Q99 91 105 107Q107 113 102 117','M75 99Q87 108 85 119'];
      body=legs.map(d=>`<path d="${d}" fill="none" stroke="${ink}" stroke-width="${5+c.outline*0.5}" stroke-linecap="round"/>`).join('')+ellipse(64,83,32,30,dark)+ellipse(64,58,31,30)+simple('M49 34Q64 27 79 34L75 42Q64 36 53 42Z',light)+face(48,80,58,69,1.05)+dot(38,47,2.8,ink)+dot(90,47,2.8,ink);
      break;}
    case 'bunny':
      body=ellipse(66,92,29,24)+ellipse(36,96,12,11,cream)+path('M43 46Q24 20 36 9Q51 2 58 44Z')+path('M66 44Q70 0 87 8Q101 20 82 49Z')+simple('M40 15Q47 12 51 39L46 40Q32 20 40 15Z','#e8b5b5')+simple('M85 15Q93 19 78 41L73 39Q77 15 85 15Z','#e8b5b5')+ellipse(65,65,34,28)+ellipse(61,95,16,17,cream,'stroke="none"')+ellipse(49,110,13,7)+ellipse(80,110,13,7)+face(48,81,61,72);
      break;
    case 'fox':
      body=path('M76 93Q117 82 112 64Q127 75 121 95Q113 117 82 108Z')+simple('M112 64Q127 75 121 95Q115 101 105 100Q113 89 112 64Z',cream)+ellipse(60,90,27,25)+ellipse(60,96,17,18,cream,'stroke="none"')+path('M31 51L27 14L52 29Q65 24 77 29L102 14L97 51Q103 69 91 79L65 95L38 79Q27 69 31 51Z')+simple('M34 22L37 44L48 31Z',dark)+simple('M95 22L81 31L92 44Z',dark)+simple('M32 61Q39 68 49 60Q61 60 65 78Q69 60 80 60Q92 68 98 61Q97 76 65 92Q32 76 32 61Z',cream)+ellipse(46,108,12,7,dark)+ellipse(76,108,12,7,dark)+face(47,82,56,71);
      break;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" aria-hidden="true" focusable="false" style="display:block;width:100%;height:100%;overflow:visible">${c.shading?'<ellipse cx="66" cy="114" rx="43" ry="7" fill="#342a35" opacity=".11"/>':''}<g${c.shading?' style="filter:drop-shadow(0 3px 2px rgba(57,47,57,.09))"':''}>${body}</g>${c.shading?'<ellipse cx="56" cy="38" rx="16" ry="5" transform="rotate(-18 56 38)" fill="#fff" opacity=".19"/>':''}</svg>`;
}
const INPUTS='input, textarea, select, button, a[href], [contenteditable]:not([contenteditable="false"]), [data-native-cursor]';
export function animationPose(state,elapsed,vx=0,vy=0,reduced=false){
  if(reduced)return {x:0,y:0,angle:0,scaleX:1,scaleY:1,blink:1};
  const t=Math.max(0,elapsed), wave=Math.sin(t/85), ease=Math.max(0,1-t/450);
  let x=0,y=0,angle=0,scaleX=1,scaleY=1,blink=1;
  switch(state){
    case 'move':angle=clamp(vx*.035,-17,17);y=clamp(vy*.012,-3,3);break;
    case 'click':y=-Math.abs(Math.sin(Math.PI*Math.min(t/420,1)))*15;scaleY=1+.08*Math.sin(t/65)*ease;blink=t<150?.13:1;break;
    case 'scroll':angle=wave*7*ease;y=wave*3*ease;break;
    case 'shake':angle=wave*20*ease;x=Math.sin(t/35)*6*ease;break;
    case 'rest':case 'perch':scaleY=.97+Math.sin(t/350)*.025;scaleX=1.01;blink=.15;break;
    case 'shortcut':y=-Math.abs(Math.sin(Math.PI*Math.min(t/520,1)))*9;angle=wave*12*Math.max(0,1-t/520);scaleX=1.05;break;
  }
  return {x,y,angle,scaleX,scaleY,blink};
}
export function createPetCursor({root,config={},onState=()=>{}}={}){
  if(!root||!root.ownerDocument||typeof root.addEventListener!=='function')throw new TypeError('A stage element is required.');
  const doc=root.ownerDocument, win=doc.defaultView;
  if(!win)throw new TypeError('Stage must belong to a window.');
  let current=normalizeConfig(config), destroyed=false, frame=0, inside=false, previewUntil=0;
  let state='rest', since=0, lastMove=0, lastTick=0, lastPointer=0, eventUntil=0;
  let px=0,py=0,hx=0,hy=0,x=0,y=0,vx=0,vy=0,target=null,perch=null;
  const motion=win.matchMedia('(prefers-reduced-motion: reduce)');
  const originalPosition=root.style.position, originalCursor=root.style.cursor;
  const positionChanged=win.getComputedStyle(root).position==='static';
  if(positionChanged)root.style.position='relative';
  const overlay=doc.createElement('div');
  overlay.setAttribute('aria-hidden','true');
  overlay.dataset.petCursorOverlay='';
  Object.assign(overlay.style,{position:'absolute',top:'0',left:'0',pointerEvents:'none',zIndex:'100',display:'none',willChange:'transform'});
  const art=doc.createElement('div');
  Object.assign(art.style,{width:'100%',height:'100%',transformOrigin:'50% 72%'});
  const bubble=doc.createElement('span');
  Object.assign(bubble.style,{position:'absolute',font:'bold 13px system-ui,sans-serif',color:'#56475e',background:'#fff',border:'1px solid #ddd5df',borderRadius:'12px',padding:'3px 7px',top:'-13px',right:'-16px',whiteSpace:'nowrap',display:'none'});
  overlay.append(art,bubble);
  const hotspot=doc.createElement('span');
  hotspot.setAttribute('aria-hidden','true');hotspot.dataset.petCursorHotspot='';
  Object.assign(hotspot.style,{position:'absolute',top:'0',left:'0',zIndex:'101',pointerEvents:'none',display:'none',width:'8px',height:'8px',border:'2px solid white',borderRadius:'50%',background:'#392f39',boxSizing:'border-box',boxShadow:'0 0 0 1px #392f3980'});
  root.appendChild(hotspot);root.appendChild(overlay);
  let eyes=null;
  function draw(){
    art.innerHTML=renderPet(current.petId,current);
    eyes=art.querySelector('[data-pet-eyes]');
    overlay.style.width=overlay.style.height=current.size+'px';
  }
  draw();
  function setState(next,now){
    if(next===state)return;
    state=next;since=now;onState(state);
  }
  function trigger(next,now,duration){
    state=next;since=now;eventUntil=now+duration;onState(state);
  }
  function coords(clientX,clientY){
    const r=root.getBoundingClientRect();
    return [clientX-r.left-root.clientLeft+root.scrollLeft,clientY-r.top-root.clientTop+root.scrollTop];
  }
  function showHotspot(){hotspot.style.transform=`translate3d(${hx-4}px,${hy-4}px,0)`;hotspot.style.display='block';}
  function hide(){hotspot.style.display='none';overlay.style.display='none';root.style.cursor=originalCursor;}
  function wake(){if(!destroyed&&!frame)frame=win.requestAnimationFrame(tick);}
  function tick(now){
    frame=0;
    if(destroyed||!current.enabled||(!inside&&now>=previewUntil)){hide();return;}
    const reduced=motion.matches, previewing=now<previewUntil;
    if(!previewing&&now>=eventUntil){
      if(now-lastMove>1100){
        if(perch&&perch.isConnected&&root.contains(perch)){
          const r=perch.getBoundingClientRect();[px,py]=coords(r.left+r.width/2,r.top+Math.min(r.height/2,12));
          setState('perch',now);
        }else setState('rest',now);
      }else setState('move',now);
    }
    const dt=lastTick?Math.min(50,now-lastTick):16;lastTick=now;
    const k=reduced?1:1-Math.exp(-dt/45);
    x+=(px-x)*k;y+=(py-y)*k;vx*=Math.exp(-dt/180);vy*=Math.exp(-dt/180);
    const p=animationPose(state,now-since,vx,vy,reduced);
    overlay.style.transform=`translate3d(${x-current.size*.5+p.x}px,${y-current.size*.72+p.y}px,0)`;
    art.style.transform=`rotate(${p.angle}deg) scale(${p.scaleX},${p.scaleY})`;
    if(eyes)eyes.style.transform=`scaleY(${p.blink})`;
    const reaction=state==='rest'||state==='perch'?'zZz':state==='shortcut'?'♪':'';
    if(bubble.textContent!==reaction){bubble.textContent=reaction;bubble.style.display=reaction?'block':'none';}
    overlay.style.display='block';
    root.style.cursor=inside&&!previewing?'none':originalCursor;
    if(inside&&!previewing)showHotspot();else hotspot.style.display='none';
    wake();
  }
  function valid(e){return current.enabled&&e.pointerType!=='touch'&&!(e.target instanceof win.Element&&e.target.closest(INPUTS));}
  function move(e){
    if(!valid(e)){inside=false;target=null;perch=null;hide();return;}
    const now=win.performance.now(), [nx,ny]=coords(e.clientX,e.clientY), dt=Math.max(8,now-lastPointer);
    const first=!inside;
    vx=first?0:(nx-px)/dt*1000;vy=first?0:(ny-py)/dt*1000;
    if(first){x=nx;y=ny;}
    px=nx;py=ny;hx=nx;hy=ny;inside=true;target=e.target;lastMove=lastPointer=now;previewUntil=0;showHotspot();
    perch=target instanceof win.Element?target.closest('[data-perch]'):null;
    if(!motion.matches&&Math.hypot(vx,vy)>1800&&now>=eventUntil)trigger('shake',now,450);
    else if(now>=eventUntil)setState('move',now);
    wake();
  }
  function leave(){inside=false;target=null;perch=null;hide();if(frame){win.cancelAnimationFrame(frame);frame=0;}if(previewUntil>win.performance.now())wake();}
  function down(e){if(valid(e)){if(!inside)move(e);trigger('click',win.performance.now(),420);wake();}}
  function wheel(e){if(current.enabled&&inside&&!(e.target instanceof win.Element&&e.target.closest(INPUTS))){trigger('scroll',win.performance.now(),450);wake();}}
  function key(e){
    if(!current.enabled||(!inside&&previewUntil<=win.performance.now())||e.repeat)return;
    if((e.target instanceof win.Element&&e.target.closest(INPUTS)))return;
    if(/^AudioVolume(?:Up|Down|Mute)$|^Volume(?:Up|Down|Mute)$/.test(e.key)||((e.altKey||e.ctrlKey||e.metaKey)&&e.shiftKey&&e.code==='KeyP')){trigger('shortcut',win.performance.now(),550);wake();}
  }
  function preview(next){
    if(!STATES.includes(next))throw new Error('Unknown pet state.');
    if(destroyed||!current.enabled)return;
    const now=win.performance.now();
    previewUntil=now+(next==='rest'||next==='perch'?2400:next==='move'?1100:850);
    const r=root.getBoundingClientRect();
    if(!inside){[px,py]=coords(r.left+r.width*.5,r.top+r.height*.51);x=px;y=py;}
    if(next==='perch'){
      const p=root.querySelector('[data-perch]');
      if(p){const r=p.getBoundingClientRect();[px,py]=coords(r.left+r.width/2,r.top+Math.min(r.height/2,12));}
    }
    if(next==='move'&&!motion.matches){vx=350; x=px-14;}
    trigger(next,now,previewUntil-now);wake();
  }
  const listeners=[[root,'pointermove',move],[root,'pointerenter',move],[root,'pointerleave',leave],[root,'pointerdown',down],[root,'wheel',wheel],[win,'keydown',key],[win,'blur',leave]];
  for(const [el,event,fn] of listeners)el.addEventListener(event,fn,{passive:true});
  function update(patch={}){
    if(destroyed)return;
    if(!record(patch))return;
    const merged={...current,...patch};
    if(own(patch,'petId')&&patch.petId!==current.petId&&!own(patch,'color'))delete merged.color;
    current=normalizeConfig(merged);draw();
    if(!current.enabled){inside=false;previewUntil=0;hide();if(frame){win.cancelAnimationFrame(frame);frame=0;}}
    else if(inside||previewUntil>win.performance.now())wake();
  }
  function destroy(){
    if(destroyed)return;destroyed=true;
    if(frame)win.cancelAnimationFrame(frame);
    for(const [el,event,fn] of listeners)el.removeEventListener(event,fn);
    overlay.remove();hotspot.remove();root.style.cursor=originalCursor;
    if(positionChanged)root.style.position=originalPosition;
  }
  return {update,preview,destroy,getConfig:()=>({...current})};
}
