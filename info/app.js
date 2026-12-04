(()=>{
 'use strict';
 const root=document.documentElement,dialog=document.querySelector('#design-panel'),status=document.querySelector('#design-status');
 const key='bonoalerta-info-design-v1';
 const allowed={template:['editorial','producto','institucional'],palette:['original','verde','noche']};
 function apply({template='editorial',palette='original'}={},save=true){
  root.dataset.template=allowed.template.includes(template)?template:'editorial';root.dataset.palette=allowed.palette.includes(palette)?palette:'original';
  document.querySelectorAll('[data-template-choice]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.templateChoice===root.dataset.template)));
  document.querySelectorAll('[data-palette-choice]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.paletteChoice===root.dataset.palette)));
  document.querySelector('meta[name="theme-color"]').content={original:'#F8FAFC',verde:'#EDF5EF',noche:'#0A222C'}[root.dataset.palette];
  if(save){try{localStorage.setItem(key,JSON.stringify({template:root.dataset.template,palette:root.dataset.palette}));status.textContent='Apariencia guardada en este navegador.';}catch{status.textContent='Apariencia aplicada. El navegador no permite guardarla.';}}
 }
 try{apply(JSON.parse(localStorage.getItem(key)||'{}'),false);}catch{apply({},false);}
 document.querySelector('#open-design').addEventListener('click',()=>dialog.showModal());
 for(const id of ['close-design','finish-design'])document.querySelector('#'+id).addEventListener('click',()=>dialog.close());
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
 document.querySelectorAll('[data-template-choice]').forEach(b=>b.addEventListener('click',()=>apply({template:b.dataset.templateChoice,palette:root.dataset.palette})));
 document.querySelectorAll('[data-palette-choice]').forEach(b=>b.addEventListener('click',()=>apply({template:root.dataset.template,palette:b.dataset.paletteChoice})));
 document.querySelector('#reset-design').addEventListener('click',()=>apply({}));
 const slides=['portada','necesidad','funciones','uso','informacion','cambios','requisitos','alcance'];
 const picker=document.querySelector('#slide-picker'),previous=document.querySelector('#previous-slide'),next=document.querySelector('#next-slide');
 picker.addEventListener('change',()=>{location.hash=picker.value;});
 previous.addEventListener('click',()=>{const i=slides.indexOf(root.dataset.slide);if(i>0)location.hash=slides[i-1];});
 next.addEventListener('click',()=>{const i=slides.indexOf(root.dataset.slide);if(i<slides.length-1)location.hash=slides[i+1];});
 function showSlide(){
  const requested=location.hash.slice(1),slide=slides.includes(requested)?requested:'portada';
  document.querySelectorAll('[data-slide-view]').forEach(section=>{section.hidden=section.dataset.slideView!==slide;});
  document.querySelectorAll('[data-slide-target]').forEach(link=>{if(link.dataset.slideTarget===slide)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');});
  picker.value=slide;previous.disabled=slide===slides[0];next.disabled=slide===slides.at(-1);
  root.dataset.slide=slide;document.title='BonoAlerta | '+({portada:'Presentación del sistema',necesidad:'La necesidad que resuelve',funciones:'Qué permite hacer',uso:'Cómo se utiliza',informacion:'Información disponible',cambios:'Del cambio al aviso',requisitos:'Requisitos de uso',alcance:'Alcance y evolución'}[slide]);
  window.scrollTo({top:0,behavior:'instant'});
 }
 window.addEventListener('hashchange',showSlide);showSlide();
 const functionTabs=[...document.querySelectorAll('[data-function]')];
 function selectFunction(tab,focus=false){
  functionTabs.forEach(button=>{const active=button===tab;button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;document.querySelector('#'+button.getAttribute('aria-controls')).hidden=!active;});
  if(focus)tab.focus();
 }
 functionTabs.forEach((tab,index)=>{
  tab.addEventListener('click',()=>selectFunction(tab));
  tab.addEventListener('keydown',e=>{
   let next;if(e.key==='ArrowDown')next=(index+1)%functionTabs.length;else if(e.key==='ArrowUp')next=(index-1+functionTabs.length)%functionTabs.length;else if(e.key==='Home')next=0;else if(e.key==='End')next=functionTabs.length-1;else return;
   e.preventDefault();e.stopPropagation();selectFunction(functionTabs[next],true);
  });
 });
 const journeyTabs=[...document.querySelectorAll('[data-journey]')];
 function selectJourney(tab,focus=false){
  journeyTabs.forEach(button=>{const active=button===tab;button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;document.querySelector('#'+button.getAttribute('aria-controls')).hidden=!active;});
  if(focus)tab.focus();
 }
 journeyTabs.forEach((tab,index)=>{
  tab.addEventListener('click',()=>selectJourney(tab));
  tab.addEventListener('keydown',e=>{
   let next;if(e.key==='ArrowRight')next=(index+1)%journeyTabs.length;else if(e.key==='ArrowLeft')next=(index-1+journeyTabs.length)%journeyTabs.length;else if(e.key==='Home')next=0;else if(e.key==='End')next=journeyTabs.length-1;else return;
   e.preventDefault();e.stopPropagation();selectJourney(journeyTabs[next],true);
  });
 });
 const viewTabs=[...document.querySelectorAll('[data-view]')];
 function selectView(tab,focus=false){viewTabs.forEach(b=>{const active=b===tab;b.setAttribute('aria-selected',String(active));b.tabIndex=active?0:-1;document.querySelector('#'+b.getAttribute('aria-controls')).hidden=!active;});if(focus)tab.focus();}
 viewTabs.forEach((tab,i)=>{tab.addEventListener('click',()=>selectView(tab));tab.addEventListener('keydown',e=>{let n;if(e.key==='ArrowDown')n=(i+1)%viewTabs.length;else if(e.key==='ArrowUp')n=(i-1+viewTabs.length)%viewTabs.length;else return;e.preventDefault();e.stopPropagation();selectView(viewTabs[n],true);});});
 const videoDialog=document.querySelector('#video-dialog'),video=document.querySelector('#explainer-video');
 ['open-video','header-video'].forEach(id=>document.querySelector('#'+id).addEventListener('click',()=>videoDialog.showModal()));
 document.querySelector('#close-video').addEventListener('click',()=>videoDialog.close());videoDialog.addEventListener('close',()=>video.pause());
 const exit=document.querySelector('#exit-presentation');
 async function setPresentation(active){
  if(dialog.open)dialog.close();root.classList.toggle('is-presenting',active);exit.hidden=!active;
  if(active){try{if(!document.fullscreenElement)await root.requestFullscreen();}catch{/* The clean presentation view also works without fullscreen permission. */}}
  else if(document.fullscreenElement){try{await document.exitFullscreen();}catch{}}
 }
 document.querySelector('#present').addEventListener('click',()=>setPresentation(true));exit.addEventListener('click',()=>setPresentation(false));
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&root.classList.contains('is-presenting'))setPresentation(false);
  if(dialog.open||videoDialog.open||e.altKey||e.ctrlKey||e.metaKey||e.target.closest('input,textarea,select,[contenteditable=true]'))return;
  const direction=['ArrowRight','PageDown'].includes(e.key)?1:['ArrowLeft','PageUp'].includes(e.key)?-1:0;
  if(direction){const next=slides.indexOf(root.dataset.slide)+direction;if(slides[next]){e.preventDefault();location.hash=slides[next];}}
 });
 document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&root.classList.contains('is-presenting')){root.classList.remove('is-presenting');exit.hidden=true;}});
})();
