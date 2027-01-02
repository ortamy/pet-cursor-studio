import { PETS, renderPet, importPack, exportPack } from '../../packages/core/index.js?v=2.0.0-1';
import { BMC_SLUG } from './config.js';
import { createStudioCursor, studioDefaults as DEFAULT_CONFIG } from './studio-cursor.js?v=2.0.0-3';

const $ = id => document.getElementById(id);
const states = { idle: 'Ready', move: 'Moving', click: 'Hopping', scroll: 'Scrolling', shake: 'Shaking', rest: 'Napping', perch: 'Perching', shortcut: 'Surprised' };
const palette = ['#e8a27c','#d7ab82','#9484bf','#a8c8ae','#e68b62','#637586','#f1d789','#e4b8c2'];
let config = { ...DEFAULT_CONFIG };
let activeState = 'idle';
const stateButtons = [...document.querySelectorAll('[data-state]')];
const message = (text, error = false) => { $('pack-message').textContent = text; $('pack-message').dataset.error = String(error); };
function showState(state) {
  activeState = state;
  $('state-label').textContent = states[state] || 'Ready';
  stateButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.state === state)));
}
const cursor = createStudioCursor({root:$('playground'),hero:$('hero-pet'),config,onState:showState,onRenderer(mode){const stage=$('playground');stage.dataset.renderer=mode;const el=$('renderer-status');if(el)el.textContent=mode==='3d'?'Live 3D · local':mode==='loading'?'Loading 3D puppy…':mode==='poster'?'Lightweight motion · 3D artwork':'Lightweight SVG';const badge=$('model-format');if(badge)badge.textContent=mode==='3d'?'Original GLB':mode==='loading'?'Loading model':mode==='poster'?'Rendered fallback':'SVG mode';}});
const petButtons = new Map();
for (const pet of PETS) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.petId = pet.id;
  button.title = pet.category + ' · ' + pet.name;
  button.setAttribute('aria-label', pet.name + ', ' + pet.category);
  const image = document.createElement('div');
  if(pet.id==='dog'){const poster=document.createElement('img');poster.src='./assets/puppy.webp';poster.alt='';poster.width=48;poster.height=48;poster.style.objectFit='contain';image.append(poster);}
  else image.innerHTML = renderPet(pet.id,{...DEFAULT_CONFIG,color:pet.color});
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
  // Keep the live stage visible and in idle when configuration changes.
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
window.addEventListener('pagehide', event=>{if(!event.persisted)cursor.destroy();});

// Check only an explicit, allowlisted public release. Downloads remain honest if
// GitHub's API is unavailable: Linux is verified, other links open release notes.
const releaseBase='https://github.com/ortamy/pet-cursor-studio/releases/download/v2.0.0/';
const releaseNames={win:'Pet-Cursor-Studio-Windows-x64.exe',linux:'Pet-Cursor-Studio-Linux-x64.AppImage',macarm:'Pet-Cursor-Studio-macOS-arm64.zip',macintel:'Pet-Cursor-Studio-macOS-x64.zip'};
function direct(platform,name,label){
  for(const link of document.querySelectorAll('[data-platform="'+platform+'"]')){
    link.href=releaseBase+name;link.setAttribute('aria-label',label);
    if(link.classList.contains('desktop-action'))link.textContent=label;
  }
}
async function refreshDesktopRelease(){
  const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),6000);
  try{
    const response=await fetch('https://api.github.com/repos/ortamy/pet-cursor-studio/releases/tags/v2.0.0',{credentials:'omit',referrerPolicy:'no-referrer',signal:abort.signal});
    if(!response.ok)return;
    const release=await response.json();
    if(release.tag_name!=='v2.0.0'||release.draft||!Array.isArray(release.assets))return;
    const available=name=>release.assets.some(a=>a.name===name&&a.state==='uploaded'&&a.size>0&&a.browser_download_url===releaseBase+name);
    if(available(releaseNames.win))direct('win',releaseNames.win,'Download Windows x64');
    const mac=document.querySelector('#mac-downloads');
    for(const [key,label] of [['macarm','Apple silicon'],['macintel','Intel Mac']]){
      if(!available(releaseNames[key])||!mac)continue;
      const labelLink=document.createElement('a');labelLink.className='secondary desktop-action';labelLink.href=releaseBase+releaseNames[key];labelLink.textContent='Download '+label;labelLink.style.marginTop='8px';mac.append(labelLink);
    }
    if(available(releaseNames.macarm)&&available(releaseNames.macintel))mac?.querySelector('[data-platform="mac"]')?.remove();
    const note=document.querySelector('.download-note');
    if(note){const pending=[];if(!available(releaseNames.win))pending.push('Windows');if(!available(releaseNames.macarm)||!available(releaseNames.macintel))pending.push('macOS');note.textContent=pending.length?'Linux preview available · '+pending.join(' and ')+' builds pending.':'Desktop previews available for Windows, macOS and Linux.';}
  }catch{/* release status is optional; the static links remain valid */}
  finally{clearTimeout(timer);}
}
refreshDesktopRelease();
