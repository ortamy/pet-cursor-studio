import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createStudioCursor,studioDefaults,damp,motionHeading,visualSpring,sampleVisualSpring,retargetVisualSpring} from '../apps/web/studio-cursor.js';
import {normalizeConfig} from '../packages/core/index.js';
test('studio opens with the large puppy while retaining valid legacy pack format',()=>{
  assert.equal(studioDefaults.petId,'dog');
  assert.equal(normalizeConfig(studioDefaults).size,108);
});
test('damping is frame-rate independent and cannot overshoot',()=>{
  const full=damp(0,100,32);const half=damp(damp(0,100,16),100,16);
  assert.ok(Math.abs(full-half)<1e-9);assert.ok(full>0&&full<100);
});
test('heading preserves direction at rest and faces across pointer movement',()=>{
  assert.equal(motionHeading(0,0,1.2),1.2);
  assert.equal(motionHeading(200,0),Math.PI/2);
  assert.equal(motionHeading(-200,0),-Math.PI/2);
});

test('visual follow converges without overshooting from rest',()=>{
  const spring=retargetVisualSpring(visualSpring(0,0),100,0);
  let prev=0;
  for(let ms=0;ms<=1000;ms+=5){
    const pose=sampleVisualSpring(spring,ms);
    assert.ok(pose.position>=prev-1e-9&&pose.position<=100+1e-9);
    assert.ok(Number.isFinite(pose.velocity));
    prev=pose.position;
  }
  assert.ok(Math.abs(sampleVisualSpring(spring,1000).position-100)<1e-9);
});
test('retarget preserves both exact position and velocity at the pointer event',()=>{
  const spring=retargetVisualSpring(visualSpring(10,12),160,12);
  const old=sampleVisualSpring(spring,48);
  const next=retargetVisualSpring(spring,-50,48);
  assert.deepEqual(sampleVisualSpring(next,48),old);
  const dt=.001;
  const slope=(sampleVisualSpring(next,48+dt).position-old.position)/(dt/1000);
  assert.ok(Math.abs(slope-old.velocity)<.2);
});
test('sample order and frame cadence do not affect final spring pose or retargets',()=>{
  function run(hz){
    let s=visualSpring(5,0),t=0;
    const events=[[3,90],[77,-15],[154,40],[631,22],[713,0]];
    for(const [eventAt,target] of events){
      for(;t<eventAt;t+=1000/hz)sampleVisualSpring(s,t);
      s=retargetVisualSpring(s,target,eventAt);
      assert.equal(retargetVisualSpring(s,target,eventAt+1),s);
    }
    for(;t<1200;t+=1000/hz)sampleVisualSpring(s,t);
    return sampleVisualSpring(s,1200);
  }
  assert.deepEqual(run(30),run(60));assert.deepEqual(run(60),run(120));
  const state=retargetVisualSpring(visualSpring(0,0),50,10);
  const first=sampleVisualSpring(state,35);
  sampleVisualSpring(state,900);
  assert.deepEqual(sampleVisualSpring(state,35),first);
});
test('spring reset and a long pause leave finite resting coordinates',()=>{
  const initial=visualSpring(45,20);
  assert.deepEqual(sampleVisualSpring(initial,19),{position:45,velocity:0});
  const moved=retargetVisualSpring(initial,120,30);
  assert.deepEqual(sampleVisualSpring(moved,120000),{position:120,velocity:0});
  const reset=visualSpring(77,120000);
  assert.deepEqual(sampleVisualSpring(reset,120001),{position:77,velocity:0});
});


test('studio visual lag is separate from exact hotspot through reverse motion and reduced-motion changes',()=>{
  let now=0,serial=0;
  const requests=new Map();
  class Node extends EventTarget{
    constructor(doc,tag='div'){
      super();Object.assign(this,{ownerDocument:doc,tag,style:{cursor:''},children:[],clientLeft:2,clientTop:3,scrollLeft:0,scrollTop:0,clientWidth:500,clientHeight:350});
    }
    setAttribute(){}
    append(...nodes){for(const n of nodes){n.parentNode=this;this.children.push(n);}}
    replaceChildren(...nodes){this.children=[];this.append(...nodes);}
    set innerHTML(value){this.replaceChildren(new Node(this.ownerDocument,'svg'));}
    querySelector(selector){return this.children.find(n=>selector.split(',').includes(n.tag))||null;}
    remove(){this.parentNode.children=this.parentNode.children.filter(n=>n!==this);}
    closest(s){return s.includes('input')&&this.tag==='input'?this:null;}
    getBoundingClientRect(){return {left:20,top:40,width:500,height:350};}
    contains(n){return n===this||this.children.includes(n);}
    emit(type,fields={}){
      const e=new Event(type);Object.defineProperty(e,'target',{value:fields.target||this});
      for(const [k,v] of Object.entries(fields))if(k!=='target')Object.defineProperty(e,k,{value:v});
      this.dispatchEvent(e);
    }
  }
  const win=new EventTarget(),media=new EventTarget();
  media.matches=false;
  Object.assign(win,{performance:{now:()=>now},matchMedia:()=>media,Element:Node,requestAnimationFrame:fn=>{requests.set(++serial,fn);return serial;},cancelAnimationFrame:id=>requests.delete(id)});
  const doc=new EventTarget();Object.assign(doc,{defaultView:win,hidden:false,createElement:tag=>new Node(doc,tag)});
  const root=new Node(doc),hero=new Node(doc),input=new Node(doc,'input');root.append(hero,input);
  const controller=createStudioCursor({root,hero,config:{...studioDefaults,petId:'cat',size:100}});
  const overlay=root.children.at(-2),marker=root.children.at(-1);
  const step=(ms=16)=>{now+=ms;const fns=[...requests.values()];requests.clear();for(const fn of fns)fn(now);};
  const move=(x,y,target=root)=>root.emit('pointermove',{clientX:x+22,clientY:y+43,pointerType:'mouse',target});
  const visualX=()=>Number(overlay.style.transform.match(/translate3d\(([-.\d]+)px/)[1])+50;
  const close=(a,b,tol=.0001)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`);
  move(100,100);step();close(visualX(),100);
  move(250,150);assert.equal(marker.style.transform,'translate3d(245.5px,145.5px,0)');
  assert.equal(requests.size,1);step(30);assert.ok(visualX()>100&&visualX()<250);
  const prior=visualX();
  move(80,150);assert.equal(marker.style.transform,'translate3d(75.5px,145.5px,0)');
  step(0);close(visualX(),prior); // no position jump on immediate direction reversal
  step(600);close(visualX(),80);
  assert.equal(controller.getRenderer(),'svg');
  assert.equal(overlay.children[0].children[0].tag,'svg');
  media.matches=true;media.dispatchEvent(new Event('change'));move(210,150);step();
  close(visualX(),210);assert.equal(marker.style.transform,'translate3d(205.5px,145.5px,0)');
  assert.equal(requests.size,0); // no hidden animation loop under reduced motion
  media.matches=false;media.dispatchEvent(new Event('change'));move(250,150);step(300);close(visualX(),250,.1);
  move(260,160,input);assert.equal(marker.style.display,'none');assert.equal(root.style.cursor,'');step();
  controller.destroy();assert.equal(requests.size,0);assert.equal(root.children.includes(overlay),false);
});
