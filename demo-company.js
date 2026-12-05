/* Demonstration controls use authenticated, demo-only RPCs. No browser robot or mail. */
(function(scope){
 'use strict';
 const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const stateLabel=states=>[...(states||[])].sort((a,b)=>b.date.split('/').reverse().join('').localeCompare(a.date.split('/').reverse().join('')))[0]?.description||'Sin estado';
 scope.BonoDemo={mount({client,getContext,onSaved,toast}){
  let identity='',epoch=0,busy=false,stopping=false,checked=0,changed=0,total=0,resetting=false,changeDetails=[];
  const banner=document.createElement('section');banner.id='company-demo-banner';banner.hidden=true;banner.setAttribute('aria-label','Empresa de demostración');
  banner.innerHTML='<div><strong>DEMOSTRACIÓN</strong><p>20 expedientes ficticios · consultas y cambios simulados</p><small>Sin consultas a BANHVI ni correos reales.</small></div><div class="company-demo-actions"><button class="primary" data-demo-all>Simular escaneo</button><button class="ghost" data-demo-reset>Restablecer demo</button></div>';
  document.querySelector('#app-view .content').prepend(banner);
  const sidebar=document.createElement('section');sidebar.id='company-demo-sidebar';sidebar.hidden=true;sidebar.setAttribute('aria-label','Controles de demostración');
  sidebar.innerHTML='<strong>Demostración</strong><p>20 expedientes ficticios</p>';
  sidebar.append(banner.querySelector('.company-demo-actions').cloneNode(true));
  const menu=document.querySelector('#admin-sidebar');if(menu){menu.append(sidebar);banner.classList.add('has-sidebar-controls');}
  const controls=menu?[banner,sidebar]:[banner];
  for(const control of controls){const result=document.createElement('button');result.className='ghost';result.dataset.demoResult='';result.hidden=true;result.textContent='Ver último resultado';control.querySelector('[data-demo-reset]').before(result);}
  const dialog=document.createElement('dialog');dialog.id='company-demo-dialog';dialog.setAttribute('aria-labelledby','company-demo-title');
  dialog.innerHTML='<div class="company-demo-head"><div><p class="eyebrow">DEMOSTRACIÓN · DATOS FICTICIOS</p><h2 id="company-demo-title">Escaneo simulado</h2></div><button class="ghost" data-demo-close aria-label="Cerrar escaneo">Cerrar</button></div><div class="company-demo-stats"><span><strong data-demo-checked>0 / 0</strong> revisados</span><span><strong data-demo-changed>0</strong> cambios de estado</span><span><strong>0</strong> correos enviados</span></div><progress data-demo-progress max="1" value="0" aria-label="Progreso del escaneo simulado"></progress><p data-demo-status role="status" aria-live="polite">Listo para simular.</p><div class="company-demo-table"><table><thead><tr><th>Expediente ficticio</th><th>Estado</th><th>Resultado</th></tr></thead><tbody data-demo-rows></tbody></table></div><div class="company-demo-foot"><small>Los cambios se guardan solo en esta empresa de demostración.</small><button class="ghost" data-demo-stop>Detener</button></div>';
  document.body.append(dialog);
  const details=document.createElement('details');details.dataset.demoDetails='';details.open=true;details.innerHTML='<summary>Ver detalle de los expedientes revisados</summary>';
  const table=dialog.querySelector('.company-demo-table');table.before(details);details.append(table);
  const summary=document.createElement('section');summary.dataset.demoSummary='';summary.hidden=true;summary.tabIndex=-1;summary.setAttribute('aria-label','Resultado del escaneo');details.before(summary);
  const $=selector=>dialog.querySelector(selector),allowed=()=>getContext().organization?.is_demo===true;
  function clear(){epoch++;stopping=true;busy=false;resetting=false;checked=changed=total=0;changeDetails=[];summary.hidden=true;summary.replaceChildren();$('[data-demo-rows]').replaceChildren();if(dialog.open)dialog.close();}
  function sync(){
   const ctx=getContext(),next=(ctx.organization?.id||'')+'/'+(ctx.user?.id||'');if(next!==identity){clear();identity=next;}
   const demo=allowed();banner.hidden=!demo;sidebar.hidden=!demo;
   const note=document.querySelector('#metric-reviewed-today')?.parentElement?.querySelector('small');if(note){if(!note.dataset.realText)note.dataset.realText=note.textContent;note.textContent=demo?'con un resultado simulado':note.dataset.realText;}
   const edit=['owner','admin','agent'].includes(ctx.membership?.role);for(const control of controls){control.querySelector('[data-demo-all]').disabled=!edit||resetting;
    control.querySelector('[data-demo-all]').textContent=busy?'Ver escaneo en curso':'Simular escaneo';
    control.querySelector('[data-demo-reset]').disabled=busy||resetting;control.querySelector('[data-demo-reset]').hidden=!['owner','admin'].includes(ctx.membership?.role);
    control.querySelector('[data-demo-result]').hidden=busy||checked===0;
   }
   const native=document.querySelector('[data-desktop-command="all"]');if(native){
    const text=demo?'Simular escaneo':'Consultar activos';if(native.dataset.demoLabel!==text){[...native.childNodes].filter(n=>n.nodeType===Node.TEXT_NODE).forEach(n=>n.remove());native.append(document.createTextNode(text));native.dataset.demoLabel=text;}native.title=demo?'Escaneo de expedientes ficticios':'Consultar expedientes activos';
   }
   const nativeCard=document.querySelector('#desktop-engine-card');if(nativeCard)nativeCard.hidden=demo;
   $('[data-demo-stop]').disabled=!busy;$('[data-demo-stop]').hidden=!busy;
  }
  function counts(){ $('[data-demo-checked]').textContent=checked+' / '+total;$('[data-demo-changed]').textContent=changed;$('[data-demo-progress]').max=total||1;$('[data-demo-progress]').value=checked; }
  function show(){if(!dialog.open)dialog.showModal();}
  function showSummary(failed){
   const title=document.createElement('h3');title.textContent=failed?'Escaneo interrumpido':stopping?'Escaneo detenido':'Escaneo finalizado';
   const text=document.createElement('p');text.textContent=`${checked} de ${total} revisados · ${changed} cambiaron · ${checked-changed} sin cambios.`;
   summary.replaceChildren(title,text);
   if(changeDetails.length){const heading=document.createElement('h4');heading.textContent='Esto fue lo que cambió';const list=document.createElement('ul');
    for(const change of changeDetails){const item=document.createElement('li'),name=document.createElement('strong'),transition=document.createElement('span');name.textContent=change.name;transition.textContent=change.before+' → '+change.after;item.append(name,transition);list.append(item);}summary.append(heading,list);
   }else{const empty=document.createElement('p');empty.textContent=checked?'No se detectaron nuevos cambios de estado. Podés restablecer la demo para repetir el ejemplo.':'No se completó ningún expediente.';summary.append(empty);}
   summary.hidden=false;details.open=false;show();dialog.scrollTop=0;summary.focus({preventScroll:true});
  }
  async function rpc(name,args){const{data,error}=await client.rpc(name,args);if(error)throw Error(error.message||'DEMO_UNAVAILABLE');return data;}
  const errors={DEMO_ALREADY_RUNNING:'Ya hay una simulación abierta. Detenela o esperá dos minutos si se cerró inesperadamente.',DEMO_ACCESS_DENIED:'Tu cuenta no tiene permiso para esta demostración.',DEMO_RATE_LIMIT:'Se alcanzó el límite de simulaciones. Intentá más tarde.'};
  async function run(watchId=null){
   if(!allowed())return;if(busy){show();return;}
   const ctx=getContext();if(!['owner','admin','agent'].includes(ctx.membership?.role))return;
   const organizationId=ctx.organization.id,generation=++epoch;let runId,failed=false;busy=true;stopping=false;checked=changed=total=0;changeDetails=[];summary.hidden=true;summary.replaceChildren();details.open=true;$('[data-demo-rows]').replaceChildren();counts();sync();show();$('[data-demo-status]').textContent='Preparando los expedientes ficticios…';
   try{
    const plan=await rpc('begin_demo_scan',{p_org:organizationId,p_request:crypto.randomUUID(),p_watch:watchId});runId=plan.runId;
    if(generation!==epoch)return;total=plan.watches.length;const rows=new Map();
    for(const watch of plan.watches){const tr=document.createElement('tr');for(const value of[watch.label,stateLabel(watch.state),'En espera']){const td=document.createElement('td');td.textContent=value;tr.append(td);}rows.set(watch.id,tr);$('[data-demo-rows]').append(tr);}counts();
    for(const watch of plan.watches){
     if(stopping||generation!==epoch)break;const tr=rows.get(watch.id);tr.className='demo-scanning';tr.children[2].textContent='Simulando consulta…';$('[data-demo-status]').textContent='Revisando '+watch.label;tr.scrollIntoView({block:'nearest'});await pause(220);
     if(stopping||generation!==epoch)break;
     const result=await rpc('step_demo_scan',{p_run:runId,p_watch:watch.id});if(generation!==epoch)break;
     checked++;if(result.changed){changed++;changeDetails.push({name:watch.label,before:stateLabel(result.before),after:stateLabel(result.states)});}tr.className=result.changed?'demo-changed':'demo-unchanged';tr.children[1].textContent=result.changed?stateLabel(result.before)+' → '+stateLabel(result.states):stateLabel(result.states);tr.children[2].textContent=result.changed?'Cambió de estado':'Sin cambios';counts();
    }
   }catch(error){failed=true;if(generation===epoch)$('[data-demo-status]').textContent=errors[error.message]||'No se pudo completar la simulación. Los cambios guardados se conservan.';}
   finally{
    if(runId)try{await rpc('finish_demo_scan',{p_run:runId,p_stopped:stopping||failed||generation!==epoch});}catch{failed=true;}
    if(generation===epoch){busy=false;sync();if(!failed)$('[data-demo-status]').textContent=(stopping?'Simulación detenida. ': 'Escaneo simulado terminado. ')+checked+' revisados · '+changed+' cambios · sin envío de correos.';
     showSummary(failed);if(getContext().organization?.id===organizationId)try{await onSaved();}catch{toast('El resultado está guardado. Actualizá el panel para ver los cambios.');}}
   }
  }
  async function reset(){
   if(!allowed()||busy||resetting||!confirm('¿Restablecer los 20 expedientes ficticios y sus cambios de demostración?'))return;
   const org=getContext().organization.id,generation=epoch;resetting=true;sync();
   try{await rpc('reset_demo_company',{p_org:org});if(generation!==epoch)return;$('[data-demo-rows]').replaceChildren();checked=changed=total=0;changeDetails=[];summary.hidden=true;summary.replaceChildren();counts();$('[data-demo-status]').textContent='Demostración restablecida. Podés simular otro escaneo.';await onSaved();toast('Los 20 expedientes de demostración están listos otra vez.');}
   catch(error){if(generation===epoch)toast(errors[error.message]||'No se pudo restablecer la demostración.');}
   finally{if(generation===epoch){resetting=false;sync();}}
  }
  for(const control of controls){control.querySelector('[data-demo-all]').onclick=()=>run();control.querySelector('[data-demo-reset]').onclick=reset;control.querySelector('[data-demo-result]').onclick=()=>{show();dialog.scrollTop=0;summary.focus({preventScroll:true});};}
  $('[data-demo-close]').onclick=()=>dialog.close();$('[data-demo-stop]').onclick=()=>{stopping=true;$('[data-demo-status]').textContent='Deteniendo después del expediente en curso…';};
  window.addEventListener('click',event=>{
   if(!allowed())return;const target=event.target.closest?.('[data-check],[data-desktop-command="all"],[data-desktop-command="progress"]');if(!target||target.disabled)return;
   event.preventDefault();event.stopImmediatePropagation();if(target.dataset.desktopCommand==='progress')show();else run(target.dataset.check||null);
  },true);
  new MutationObserver(records=>{if(records.some(r=>[...r.addedNodes].some(n=>n.id==='desktop-engine-card')))sync();}).observe(document.body,{childList:true,subtree:true});
  sync();return{sync,run};
 }};
})(window);
