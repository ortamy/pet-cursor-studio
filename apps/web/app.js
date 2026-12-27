import { PETS, DEFAULT_CONFIG, createPetCursor, renderPet, importPack, exportPack } from '../../packages/core/index.js';
import { BMC_SLUG } from './config.js';

const $ = id => document.getElementById(id);
const states = { move: 'Moving', click: 'Hopping', scroll: 'Scrolling', shake: 'Shaking', rest: 'Napping', perch: 'Perching', shortcut: 'Surprised' };
const palette = ['#e8a27c','#d7ab82','#9484bf','#a8c8ae','#e68b62','#637586','#f1d789','#e4b8c2'];
let config = { ...DEFAULT_CONFIG };
let activeState = 'rest';
const stateButtons = [...document.querySelectorAll('[data-state]')];
const message = (text, error = false) => { $('pack-message').textContent = text; $('pack-message').dataset.error = String(error); };
function showState(state) {
  activeState = state;
  $('state-label').textContent = states[state] || 'Ready';
  stateButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.state === state)));
}
const cursor = createPetCursor({root:$('playground'),config,onState:showState});
const petButtons = new Map();
for (const pet of PETS) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.petId = pet.id;
  button.title = pet.category + ' · ' + pet.name;
  button.setAttribute('aria-label', pet.name + ', ' + pet.category);
  const image = document.createElement('div');
  image.innerHTML = renderPet(pet.id,{...DEFAULT_CONFIG,color:pet.color});
  const label = document.createElement('b'); label.textContent = pet.name;
  button.append(image,label);
  button.addEventListener('click',()=>apply({petId:pet.id},true));
  $('pet-picker').append(button);
  petButtons.set(pet.id,button);
}
const colorButtons = new Map();
for (const color of palette) {
  const button = document.createElement('button');
  button.type = 'button';
  button.title = color;
  button.setAttribute('aria-label', 'Coat color '+color);
  button.style.setProperty('--swatch',color);
  button.addEventListener('click',()=>apply({color},true));
  $('swatches').append(button);
  colorButtons.set(color,button);
}
function sync() {
  config=cursor.getConfig();
  $('hero-pet').innerHTML=renderPet(config.petId,config);
  $('color').value=config.color;
  $('size').value=config.size;
  $('outline').value=config.outline;
  $('size-value').textContent=config.size+' px';
  $('outline-value').textContent=config.outline;
  for (const key of ['shading','eyeRing','enabled']) $(key).checked=config[key];
  petButtons.forEach((button,id)=>button.setAttribute('aria-pressed',String(config.petId===id)));
  colorButtons.forEach((button,color)=>button.setAttribute('aria-pressed',String(config.color===color)));
  stateButtons.forEach(button=>{button.disabled=!config.enabled;});
  if (!config.enabled) {
    $('state-label').textContent='Paused';
    stateButtons.forEach(button=>button.setAttribute('aria-pressed','false'));
  } else showState(activeState);
  $('snippet').textContent='<script type="module">\n  import { createPetCursor } from\n    "./packages/core/index.js";\n\n  createPetCursor({\n    root: document.body,\n    config: '+ JSON.stringify(config,null,4).replace(/\n/g,'\n    ')+'\n  });\n</script>';
}
function apply(patch, preview=false) {
  cursor.update(patch); sync();
  if(preview&&config.enabled) cursor.preview('rest');
}
for (const id of ['color','size','outline']) $(id).addEventListener('input',()=>apply({[id]:id==='color'?$(id).value:Number($(id).value)},true));
for (const id of ['shading','eyeRing','enabled']) $(id).addEventListener('change',()=>apply({[id]:$(id).checked},true));
stateButtons.forEach(button=>button.addEventListener('click',()=>cursor.preview(button.dataset.state)));
$('reset').addEventListener('click',()=>{apply({...DEFAULT_CONFIG},true);message('Default settings restored.');});
$('import').addEventListener('click',()=>$('pack-file').click());
$('pack-file').addEventListener('change', async event=>{
  const file=event.target.files?.[0];
  if(!file)return;
  try{
    if(file.size>4096)throw new Error('Please choose a JSON pack under 4 KB.');
    const imported=importPack(await file.text());
    apply(imported,true);
    message('Pack imported.');
  }catch(error){message(error instanceof Error?error.message:'Unable to import this file.',true);}
  finally{event.target.value='';}
});
$('export').addEventListener('click',()=>{
  const url=URL.createObjectURL(new Blob([exportPack(config)],{type:'application/json'}));
  const link=document.createElement('a'); link.href=url; link.download=config.petId+'-pet-pack.json';
  document.body.append(link); link.click(); link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  message('Pack exported.');
});
$('copy').addEventListener('click',async()=>{
  try {
    if(!navigator.clipboard)throw new Error('Clipboard not available');
    await navigator.clipboard.writeText($('snippet').textContent);
    $('copy-status').textContent='Copied.';
  }catch {
    const selection=window.getSelection();
    if(selection){const range=document.createRange();range.selectNodeContents($('snippet'));selection.removeAllRanges();selection.addRange(range);}
    $('copy-status').textContent='Selected. Use Ctrl/Cmd+C to copy.';
  }
});
for (const button of document.querySelectorAll('[data-coffee]')) {
  if(typeof BMC_SLUG==='string'&&/^[A-Za-z0-9_-]+$/.test(BMC_SLUG)){
    const link=document.createElement('a');
    link.className=button.className;link.href='https://buymeacoffee.com/'+encodeURIComponent(BMC_SLUG);link.target='_blank';link.rel='noopener noreferrer';
    link.innerHTML=button.innerHTML;
    link.setAttribute('aria-label','Support Pet Cursor Studio on Buy Me a Coffee');
    button.replaceWith(link);
  }else{
    button.disabled=true;
    button.title='Sponsorship not configured yet.';
    button.setAttribute('aria-label','Buy Me a Coffee: sponsorship not configured');
  }
}
sync();
cursor.preview('rest');
window.addEventListener('pagehide', event=>{if(!event.persisted)cursor.destroy();});
