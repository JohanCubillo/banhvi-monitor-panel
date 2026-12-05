(()=>{
 'use strict';
 const positions=[[16,40],[410,40],[804,40],[804,140],[410,140],[16,140]];
 const paths=['M296 70H410','M690 70H804','M944 100V140','M804 170H690','M410 170H296'];
 let root=null,section=null,index=0,playing=false,timer=null,frame=null,moving=false;
 const $=selector=>root?.querySelector(selector);
 function render(s,esc,icon){
  if(s.layout==='sessionflow')return `<div class="session-flow"><div class="session-head"><div>${icon('desktop')}<strong>${esc(s.teamTitle)}</strong><span>${esc(s.teamNote)}</span></div><div>${icon('shield')}<strong>${esc(s.serverTitle)}</strong><span>${esc(s.serverNote)}</span></div></div><ol class="session-rows">${s.rows.map((row,i)=>`<li><div class="session-client"><span>${i+1}</span><strong>${esc(row.local)}</strong></div><div class="session-wire"><code>${esc(row.wire)}</code><svg viewBox="0 0 100 12" aria-hidden="true"><path d="M0 6h96m-5-4 5 4-5 4"/></svg></div><p>${esc(row.server)}</p></li>`).join('')}</ol><p class="session-boundary">${icon('key')}<span>${esc(s.footer)}</span></p></div>`;
  if(s.layout!=='integrationflow')throw Error('DOCUMENT_INVALID');
  return `<div class="integration-flow" data-flow-index="0"><svg class="integration-map" viewBox="0 0 1100 212" role="img" aria-label="${esc(s.diagramTitle)}"><defs><marker id="flow-arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0l6 3-6 3" fill="none" stroke="currentColor" stroke-width="1.5"/></marker></defs>${s.lanes.map((label,i)=>`<text class="flow-lane" x="${156+i*394}" y="18" text-anchor="middle">${esc(label)}</text>`).join('')}<path class="flow-separator" d="M352 30v178M748 30v178"/>${paths.map((d,i)=>`<path data-flow-wire="${i}" class="integration-link" d="${d}" marker-end="url(#flow-arrow)"/>`).join('')}${s.nodes.map(([title,detail],i)=>{const [x,y]=positions[i];return `<g class="integration-node ${i===0?'is-current':''}" data-flow-node="${i}"><rect x="${x}" y="${y}" width="280" height="60" rx="9"/><circle class="flow-number" cx="${x+23}" cy="${y+29}" r="13"/><text class="flow-number-text" x="${x+23}" y="${y+34}" text-anchor="middle">${i+1}</text><text class="flow-node-title" x="${x+47}" y="${y+26}">${esc(title)}</text><text class="flow-node-detail" x="${x+47}" y="${y+46}">${esc(detail)}</text></g>`;}).join('')}<circle class="flow-packet" data-flow-packet r="5" hidden/></svg><ol class="integration-mobile">${s.nodes.map(([title,detail],i)=>`<li data-flow-mobile="${i}" class="${i===0?'is-current':''}"><span>${i+1}</span><div><strong>${esc(title)}</strong><small>${esc(detail)}</small></div></li>`).join('')}</ol><div class="flow-controls"><button type="button" class="primary" data-flow-play aria-pressed="false">Reproducir flujo</button><button type="button" class="quiet" data-flow-next>Siguiente paso</button><button type="button" class="quiet" data-flow-reset>Reiniciar</button><span data-flow-count>1 / 6</span></div><div class="flow-explanation" aria-live="polite" aria-atomic="true"><div><strong data-flow-title>${esc(s.steps[0].title)}</strong><p data-flow-detail>${esc(s.steps[0].detail)}</p></div><code data-flow-code>${esc(s.steps[0].code)}</code></div></div>`;
 }
 function paint(){
  if(!root||!section)return;
  root.dataset.flowIndex=String(index);
  root.querySelectorAll('[data-flow-node],[data-flow-mobile]').forEach(el=>{
   const n=Number(el.dataset.flowNode??el.dataset.flowMobile);
   el.classList.toggle('is-current',n===index);el.classList.toggle('is-done',n<index);
  });
  root.querySelectorAll('[data-flow-wire]').forEach(el=>el.classList.toggle('is-done',Number(el.dataset.flowWire)<index));
  const step=section.steps[index];
  $('[data-flow-title]').textContent=step.actor+' · '+step.title;
  $('[data-flow-detail]').textContent=step.detail;
  $('[data-flow-code]').textContent=step.code;
  $('[data-flow-count]').textContent=(index+1)+' / '+section.steps.length;
  $('[data-flow-next]').disabled=index===section.steps.length-1||moving;
  const play=$('[data-flow-play]');play.textContent=playing?'Pausar':index===section.steps.length-1?'Repetir flujo':'Reproducir flujo';play.setAttribute('aria-pressed',String(playing));
 }
 function stop(){
  playing=false;clearTimeout(timer);timer=null;
  if(frame!==null)cancelAnimationFrame(frame);frame=null;moving=false;
  const packet=$('[data-flow-packet]');if(packet)packet.setAttribute('hidden','');
  paint();
 }
 function clear(){stop();root=null;section=null;index=0;}
 function advance(){
  if(!root||!section||moving||index>=section.steps.length-1)return;
  const path=$('[data-flow-wire="'+index+'"]');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finish=()=>{
   if(!root||!section)return;frame=null;moving=false;$('[data-flow-packet]').setAttribute('hidden','');index++;
   if(index===section.steps.length-1)playing=false;
   paint();if(playing)schedule();
  };
  if(reduced||!path||innerWidth<=720){finish();return;}
  moving=true;paint();const packet=$('[data-flow-packet]'),start=performance.now(),length=path.getTotalLength();
  packet.removeAttribute('hidden');
  const tick=now=>{if(!root||!section)return;const progress=Math.min(1,Math.max(0,(now-start)/700)),point=path.getPointAtLength(length*progress);packet.setAttribute('cx',point.x);packet.setAttribute('cy',point.y);if(progress<1)frame=requestAnimationFrame(tick);else finish();};
  frame=requestAnimationFrame(tick);
 }
 function schedule(){clearTimeout(timer);timer=setTimeout(()=>{timer=null;advance();},1700);}
 function attach(data){
  clear();if(!data)return;section=data;root=document.querySelector('#topic-'+data.id+' .integration-flow');if(!root){section=null;return;}
  $('[data-flow-play]').addEventListener('click',()=>{if(playing){stop();return;}if(index===section.steps.length-1)index=0;playing=true;paint();schedule();});
  $('[data-flow-next]').addEventListener('click',()=>{stop();advance();});
  $('[data-flow-reset]').addEventListener('click',()=>{stop();index=0;paint();});
  paint();
 }
 function onTopic(id){if(section&&section.id!==id)stop();}
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible')stop();});
 window.technicalVisuals=Object.freeze({render,attach,onTopic,clear});
})();
