import test from 'node:test';
import assert from 'node:assert/strict';
import {PETS,STATES,DEFAULT_CONFIG,normalizeConfig,exportPack,importPack,renderPet,animationPose,createPetCursor} from '../packages/core/index.js';

test('five unique built-in pets cover every requested category',()=>{
  assert.equal(PETS.length,5);
  assert.equal(new Set(PETS.map(p=>p.id)).size,5);
  assert.equal(new Set(PETS.map(p=>p.category)).size,5);
  for(const p of PETS)assert.match(p.color,/^#[0-9a-f]{6}$/);
});
test('configuration is bounded and invalid values fall back',()=>{
  assert.deepEqual(normalizeConfig(null),DEFAULT_CONFIG);
  assert.equal(normalizeConfig({petId:'fox'}).color,PETS.find(p=>p.id==='fox').color);
  assert.deepEqual(normalizeConfig({petId:'dog',size:500,outline:-1,color:'#AbC',eyeRing:false,shading:false,enabled:false}),{petId:'dog',size:120,outline:0,color:'#aabbcc',eyeRing:false,shading:false,enabled:false});
  assert.equal(normalizeConfig({size:NaN}).size,DEFAULT_CONFIG.size);
  assert.equal(normalizeConfig({petId:'</svg>',color:'url(https://example.org/image)'}).petId,'cat');
});
test('versioned pack round-trips every pet and style option',()=>{
  for(const p of PETS){
    const config=normalizeConfig({petId:p.id,color:'#ffc8ad',size:55,outline:3.2,eyeRing:false,shading:false,enabled:false});
    assert.deepEqual(importPack(exportPack(config)),config);
  }
});
test('pack rejects malformed, oversized, non-versioned and unsafe fields',()=>{
  const invalid=[
    '', '{}', 'null', '[]', '[1]', 'x'.repeat(4097),
    '{"version":2,"config":{"petId":"cat"}}',
    '{"version":1,"config":[]}',
    '{"version":1,"config":{"petId":"unknown"}}',
    '{"version":1,"config":{"petId":"cat","__proto__":{"polluted":true}}}',
    '{"version":1,"config":{"petId":"cat","color":"url(https://test.invalid/a)"}}',
    '{"version":1,"config":{"petId":"cat","size":999}}',
    '{"version":1,"config":{"petId":"cat","size":"72"}}',
    '{"version":1,"config":{"petId":"cat","eyeRing":1}}',
    '{"version":1,"config":{"petId":"cat","shading":"false"}}',
    '{"version":1,"config":{"petId":"cat","svg":"<script/>"}}',
    '{"version":1,"config":{"petId":"cat"},"script":"alert(1)"}',
  ];
  for(const s of invalid)assert.throws(()=>importPack(s),undefined,s.slice(0,100));
  assert.equal({}.polluted,undefined);
});
test('pack allows partial safe customization around a built-in rig',()=>{
  assert.deepEqual(importPack('{"version":1,"config":{"petId":"fox","size":32}}'),normalizeConfig({petId:'fox',size:32}));
});
test('original vector rigs differ and never echo untrusted markup',()=>{
  const markup=PETS.map(p=>renderPet(p.id,{color:'#ff0088',outline:2.4}));
  assert.equal(new Set(markup).size,5);
  for(const svg of markup){
    assert.match(svg,/^<svg /);
    assert.match(svg,/data-pet-eyes/);
    assert.match(svg,/#ff0088/);
    assert.doesNotMatch(svg,/<script|<image|<foreignObject|href=|url\(/i);
  }
  const attack=renderPet('"><script>alert(1)</script>',{color:'"><img onerror="alert(1)">',size:'x',outline:'onclick'});
  assert.doesNotMatch(attack,/<script|<img|onclick|onerror|alert\(/i);
});
test('shading and eye-ring toggles change artwork without external assets',()=>{
  const shaded=renderPet('cat',{shading:true,eyeRing:true}),flat=renderPet('cat',{shading:false,eyeRing:false});
  assert.match(shaded,/drop-shadow/);
  assert.doesNotMatch(flat,/drop-shadow|#342a35/);
  assert.ok(shaded.length>flat.length);
});
test('every state stays still and visible under reduced motion',()=>{
  const still={x:0,y:0,angle:0,scaleX:1,scaleY:1,blink:1};
  for(const state of STATES)assert.deepEqual(animationPose(state,200,500,-200,true),still);
});
test('movement tilt is bounded and each action has a meaningful reaction',()=>{
  assert.equal(animationPose('move',100,9999,0).angle,17);
  assert.equal(animationPose('move',100,-9999,0).angle,-17);
  assert.ok(animationPose('click',100).y<0);
  assert.equal(animationPose('click',100).blink,.13);
  assert.notEqual(animationPose('scroll',100).angle,0);
  assert.notEqual(animationPose('shake',100).x,0);
  assert.equal(animationPose('rest',100).blink,.15);
  assert.equal(animationPose('perch',100).blink,.15);
  assert.ok(animationPose('shortcut',100).y<0);
  for(const state of STATES)for(const n of Object.values(animationPose(state,1e6,500,-500)))assert.ok(Number.isFinite(n));
});

test('controller uses one frame, handles events, native inputs, and removes listeners',()=>{
  let now=0, serial=0;
  const requests=new Map();
  class Node extends EventTarget {
    constructor(doc){super();this.ownerDocument=doc;this.style={position:'',cursor:''};this.dataset={};this.children=[];this.isConnected=true;this.scrollLeft=this.scrollTop=this.clientLeft=this.clientTop=0;this.eyes={style:{}};}
    setAttribute(){}
    append(...children){for(const e of children){e.parent=this;this.children.push(e);}}
    appendChild(e){this.append(e);}
    remove(){this.parent.children=this.parent.children.filter(x=>x!==this);}
    querySelector(s){return s==='[data-pet-eyes]'?this.eyes:null;}
    closest(s){return s.includes('input')&&this.input?this:s==='[data-perch]'&&this.perch?this:null;}
    getBoundingClientRect(){return {left:0,top:0,width:400,height:300};}
    contains(e){return e===this||this.children.includes(e);}
    emit(type,fields={}){const e=new Event(type);Object.defineProperty(e,'target',{value:fields.target||this});for(const [k,v] of Object.entries(fields))if(k!=='target')Object.defineProperty(e,k,{value:v});this.dispatchEvent(e);}
  }
  const win=new EventTarget();
  const media={matches:false};
  Object.assign(win,{Element:Node,performance:{now:()=>now},matchMedia:()=>media,getComputedStyle:()=>({position:'static'}),requestAnimationFrame:fn=>{requests.set(++serial,fn);return serial;},cancelAnimationFrame:id=>requests.delete(id)});
  const doc={defaultView:win,createElement:()=>new Node(doc)};
  const root=new Node(doc),input=new Node(doc);input.input=true;root.append(input);
  const states=[];const controller=createPetCursor({root,onState:s=>states.push(s)});
  const overlay=root.children.at(-1),hotspot=root.children.at(-2);
  const step=(delta=16)=>{now+=delta;const pending=[...requests.values()];requests.clear();for(const fn of pending)fn(now);};
  const move=(x,y,target=root)=>root.emit('pointermove',{clientX:x,clientY:y,pointerType:'mouse',target});
  move(100,100);move(101,101);assert.equal(hotspot.style.transform,'translate3d(97px,97px,0)');assert.equal(requests.size,1);step();assert.equal(overlay.style.display,'block');assert.equal(root.style.cursor,'none');
  root.emit('pointerdown',{clientX:101,clientY:101,pointerType:'mouse'});step();assert.equal(states.at(-1),'click');
  root.emit('wheel');step();assert.equal(states.at(-1),'scroll');
  step(1200);assert.equal(states.at(-1),'rest');
  move(120,130,input);step();assert.equal(hotspot.style.display,'none');assert.equal(overlay.style.display,'none');assert.equal(root.style.cursor,'');
  controller.update({petId:'fox'});assert.equal(controller.getConfig().color,PETS.find(p=>p.id==='fox').color);
  media.matches=true;controller.preview('shake');step();assert.equal(overlay.children[0].style.transform,'rotate(0deg) scale(1,1)');
  controller.destroy();assert.equal(requests.size,0);assert.equal(root.children.includes(overlay),false);assert.equal(root.children.includes(hotspot),false);
  move(150,150);assert.equal(requests.size,0);
});
