/** Optional first-party model renderer. The core SVG package remains dependency-free. */
import {WebGLRenderer,Scene,OrthographicCamera,Group,Box3,Vector3,Color,
  HemisphereLight,DirectionalLight,AnimationMixer,LoopOnce,LoopRepeat,
  Mesh,MeshBasicMaterial,CircleGeometry,CanvasTexture,SRGBColorSpace,ACESFilmicToneMapping,MathUtils,
  GLTFLoader} from './vendor/three-bundle.js';

const CLIPS={idle:'Idle',move:'Walk',run:'Run',click:'Hop',scroll:'Scroll',shake:'Shake',rest:'Sleep',perch:'Perch',shortcut:'Surprise'};
const LOOP=new Set(['idle','move','run','rest','perch']);
const BASE=new Color('#d7ab82');
const shortest=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));

export async function createPuppyRenderer({canvas,modelUrl=new URL('./assets/puppy.glb',import.meta.url),onReady}={}){
  const options={alpha:true,antialias:true,powerPreference:'low-power'};
  const context=canvas.getContext('webgl2',options);
  if(!context)throw Error('WebGL2 unavailable');
  const renderer=new WebGLRenderer({canvas,context,...options});
  renderer.outputColorSpace=SRGBColorSpace;
  renderer.toneMapping=ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.18;
  renderer.setClearColor(0,0);
  const scene=new Scene();
  const camera=new OrthographicCamera(-1,1,1,-1,.05,50);
  camera.position.set(0,2.9,7);
  const hemi=new HemisphereLight('#fff9eb','#a2968e',2.7);
  const key=new DirectionalLight('#fff1de',3.6), fill=new DirectionalLight('#e1ecff',1.4);
  key.position.set(-3,5,4);fill.position.set(3,2,-4);scene.add(hemi,key,fill);
  let gltf;
  try{gltf=await new GLTFLoader().loadAsync(String(modelUrl));}
  catch(error){renderer.dispose();throw error;}
  const model=gltf.scene;
  const bounds=new Box3().setFromObject(model), size=bounds.getSize(new Vector3()), center=bounds.getCenter(new Vector3());
  if(!Number.isFinite(size.length())||size.length()<.001){renderer.dispose();throw Error('Invalid puppy model');}
  const rig=new Group(), pivot=new Group();scene.add(rig);rig.add(pivot);pivot.add(model);
  model.position.sub(new Vector3(center.x,bounds.min.y,center.z));
  const maxExtent=Math.max(size.x,size.y,size.z)*1.23;
  camera.position.set(0,maxExtent*.55,maxExtent*2.8);
  camera.lookAt(0,size.y*.5,0);
  camera.left=-maxExtent*.51;camera.right=maxExtent*.51;camera.top=maxExtent*.51;camera.bottom=-maxExtent*.51;
  camera.updateProjectionMatrix();
  // Small original soft contact shadow, no shadow maps or full-screen postprocessing.
  const texCanvas=document.createElement('canvas');texCanvas.width=texCanvas.height=128;
  const ctx=texCanvas.getContext('2d');
  if(ctx){const g=ctx.createRadialGradient(64,64,7,64,64,63);g.addColorStop(0,'rgba(65,40,26,.29)');g.addColorStop(.45,'rgba(65,40,26,.15)');g.addColorStop(1,'rgba(65,40,26,0)');ctx.fillStyle=g;ctx.fillRect(0,0,128,128);}
  const tex=new CanvasTexture(texCanvas);tex.colorSpace=SRGBColorSpace;
  const shadow=new Mesh(new CircleGeometry(maxExtent*.56,48),new MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,opacity:.8}));
  shadow.rotation.x=-Math.PI/2;shadow.position.y=-.005;shadow.scale.set(1,.77,1);scene.add(shadow);
  const mixer=new AnimationMixer(model);
  const animations=new Map(gltf.animations.map(c=>[c.name.toLowerCase(),c]));
  const materials=[], rings=[];
  model.traverse(o=>{
    if(!o.isMesh)return;
    if(/eye[ _-]*ring|^ring[_ .-]/i.test(o.name)||(Array.isArray(o.material)?o.material:[o.material]).some(m=>/eye[ _-]*ring/i.test(m?.name||'')))rings.push(o);
    for(const m of (Array.isArray(o.material)?o.material:[o.material])){
      if(!m||materials.some(v=>v.material===m))continue;
      materials.push({material:m,base:m.color?.clone(),roughness:m.roughness,metalness:m.metalness,
        coat:/^coat(?:[._-]|$)/i.test(m.name),ring:/eye[ _-]*ring/i.test(m.name)});
    }
  });
  let active=null, current='', yaw=.24, lastConfig='', lastSize=0, disposed=false;
  function applyConfig(c){
    const hash=[c.color,c.shading,c.eyeRing,c.outline].join('|');if(hash===lastConfig)return;lastConfig=hash;
    const tint=new Color(c.color||BASE);
    for(const {material:m,base,roughness,metalness,coat,ring} of materials){
      if(m.color&&base){m.color.copy(coat?tint:base);if(ring&&!c.eyeRing)m.color.copy(tint);}
      if(typeof roughness==='number')m.roughness=c.shading?roughness:1;
      if(typeof metalness==='number')m.metalness=c.shading?metalness:0;
    }
    for(const r of rings)r.visible=Boolean(c.eyeRing);
    key.intensity=c.shading?3.6:0;fill.intensity=c.shading?1.4:0;hemi.intensity=c.shading?2.7:3.5;
    shadow.visible=Boolean(c.shading);
    const w=Math.min(3,Number(c.outline)||0)*.48;
    canvas.style.filter=w? `drop-shadow(${w}px 0 0 #45392e66) drop-shadow(-${w}px 0 0 #45392e66)`:'none';
  }
  function switchAction(state,restart=false){
    const name=CLIPS[state]||'Idle';
    const clip=animations.get(name.toLowerCase())||animations.get('idle')||gltf.animations[0];
    if(!clip)return;
    if(current===state&&!restart)return;
    const next=mixer.clipAction(clip);
    const prev=active;
    if(prev===next){next.reset().play();current=state;return;}
    next.reset().setEffectiveWeight(1).setEffectiveTimeScale(1);
    next.setLoop(LOOP.has(state)?LoopRepeat:LoopOnce,LOOP.has(state)?Infinity:1);
    next.clampWhenFinished=!LOOP.has(state);
    next.play();
    if(prev)prev.crossFadeTo(next,.14,false);
    active=next;current=state;
  }
  function render({state='idle',vx=0,vy=0,config,dt=16,displaySize=120,reduced=false,mode='hero',restart=false,heading=0}={}){
    if(disposed)return;
    applyConfig(config);
    const px=Math.max(40,Math.round(displaySize));
    if(px!==lastSize){lastSize=px;renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.65));renderer.setSize(px,px,false);}
    switchAction(reduced?'idle':state,restart);
    const velocity=Math.hypot(vx,vy);
    const turn=mode==='cursor'&&state!=='rest'&&state!=='perch' ? heading : .30;
    if(!reduced)yaw+=shortest(yaw,turn)*(1-Math.exp(-Math.min(50,dt)/110));else yaw=.30;
    rig.rotation.y=yaw;
    rig.rotation.z=reduced?0:MathUtils.clamp(-vx/4000,-.12,.12);
    if(active&&['move','run'].includes(state)&&!reduced)active.setEffectiveTimeScale(MathUtils.clamp(.72+velocity/900,.7,1.6));
    mixer.update(reduced?0:Math.min(dt,50)/1000);
    renderer.render(scene,camera);
  }
  function dispose(){if(disposed)return;disposed=true;mixer.stopAllAction();mixer.uncacheRoot(model);scene.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();});tex.dispose();renderer.dispose();}
  onReady?.();
  return {render,dispose,clipNames:gltf.animations.map(c=>c.name)};
}
