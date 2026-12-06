(()=>{
 'use strict';if(window.top!==window.self)return;
 const URL='https://vhdygrooeipxibnpofxf.supabase.co',KEY='sb_publishable_I4uK-zm16tOepB_N2TzXqg_WlVd22QB',DOC='banhvi-meeting-v1';
 const $=s=>document.querySelector(s),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const message=text=>{$('#access-message').textContent=text;};
 let client,documentData=null,epoch=0,busy=false,traceRun=0,checking=false,lastCheck=0;
 const icon=kind=>`<svg viewBox="0 0 24 24" aria-hidden="true">${({user:'<circle cx="12" cy="7" r="3"/><path d="M5 21v-3a7 7 0 0 1 14 0v3"/>',web:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M6 6.5h1"/>',desktop:'<rect x="3" y="3" width="18" height="14" rx="2"/><path d="M8 21h8m-4-4v4"/>',worker:'<path d="m9 6-6 6 6 6m6-12 6 6-6 6"/>',bank:'<path d="m3 8 9-5 9 5ZM5 10v8m7-8v8m7-8v8M3 21h18"/>',data:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14a8 3 0 0 0 16 0V5M4 12a8 3 0 0 0 16 0"/>'})[kind]||'<path d="m5 12 4 4L19 6"/>'}</svg>`;
 function safeUrl(value){try{const u=new globalThis.URL(value);return u.protocol==='https:'&&['supabase.com','www.banhvi.fi.cr','learn.microsoft.com','playwright.dev'].includes(u.hostname)?u.href:null;}catch{return null;}}
 function blocks(items=[]){return items.map(b=>{
  const title=b.title?`<h2>${esc(b.title)}</h2>`:'';
  switch(b.type){
   case'paragraph':return`<div class="block"><p>${esc(b.text)}</p></div>`;
   case'list':return`<section class="block">${title}<ul>${(b.items||[]).map(x=>`<li>${esc(x)}</li>`).join('')}</ul></section>`;
   case'note':return`<aside class="block technical-note ${b.tone==='attention'?'attention':''}">${title}<p>${esc(b.text)}</p></aside>`;
   case'table':return`<section class="block">${title}<div class="table-scroll" tabindex="0" role="region" aria-label="${esc(b.title)}"><table class="technical-table"><thead><tr>${b.headers.map(h=>`<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${b.rows.map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>`;
   case'code':return`<section class="block">${title}<div class="code-box"><div class="code-label">${esc(b.language)}</div><pre><code>${esc(b.text)}</code></pre></div></section>`;
   case'sources':return`<section class="block"><h2 class="source-title">BASE TÉCNICA Y REFERENCIAS</h2><ul class="source-list">${b.items.map(x=>{const url=safeUrl(x.url);return`<li>${url?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(x.title)}</a>`:`<strong>${esc(x.title)}</strong><span>${esc(x.path)}</span>`}</li>`;}).join('')}</ul></section>`;
   case'disclosure':return`<details class="block technical-disclosure"><summary>${esc(b.title)}</summary><div class="disclosure-body">${blocks(b.blocks)}</div></details>`;
   case'architecture':return`<section class="block architecture"><div class="diagram-label"><span>COMPONENTES DEL DESARROLLO ACTUAL</span><span>Lectura · gestión · persistencia</span></div><div class="architecture-grid">${b.nodes.map(n=>`<article class="arch-node">${icon(n.kind)}<strong>${esc(n.title)}</strong><small>${esc(n.detail)}</small></article>`).join('')}</div><div class="architecture-foot">La interfaz recupera datos de <code>Supabase</code>. El motor local navega por <code>BANHVI</code>, guarda el resultado en BonoAlerta y prepara los avisos.</div></section>`;
   case'trace':return`<section class="block trace"><div class="trace-top"><div><h2>Flujo de una consulta</h2><small>Recorrido ilustrativo del código. Este visor no consulta BANHVI.</small></div><button class="quiet" id="run-trace">Recorrer el flujo</button></div><div class="trace-progress"><span id="trace-progress"></span></div><ol class="trace-list">${b.steps.map((s,i)=>`<li data-trace-step="${i}" data-current="${i===0}"><span class="trace-method">${esc(s.method)}</span><div><strong>${esc(s.title)}</strong><code>${esc(s.path)}</code><p>${esc(s.detail)}</p></div></li>`).join('')}</ol></section>`;
   case'transaction':return`<section class="block"><h2>Secuencia de registro</h2><div class="process-list">${b.steps.map(s=>`<div class="process-item">${esc(s)}</div>`).join('')}</div></section>`;
   case'onboarding':return`<section class="block onboarding">${b.steps.map(([t,p])=>`<article><h3>${esc(t)}</h3><p>${esc(p)}</p></article>`).join('')}</section>`;
   case'hero':return`<div class="block hero-block"><strong>${esc(b.lead)}</strong><span>${esc(b.pill)}</span><ul>${b.points.map(s=>`<li>${esc(s)}</li>`).join('')}</ul></div>`;
   case'agenda':return`<section class="block agenda">${b.items.map(([t,p])=>`<div><strong>${esc(t)}</strong><p>${esc(p)}</p></div>`).join('')}</section>`;
   case'api-flow':return`<section class="block"><div class="api-flow"><div><strong>Aplicación del usuario</strong><small>Sesión y solicitud autorizada por empresa.</small></div><div class="flow-line" aria-hidden="true"></div><div><strong>Backend controlado</strong><small>Permisos mínimos, validaciones y credenciales de servidor.</small></div><div class="flow-line" aria-hidden="true"></div><div><strong>Canal autorizado BANHVI</strong><small>Contrato de datos, cuotas y alcance por acordar.</small></div></div></section>`;
   case'deadline':return`<section class="block deadline-widget"><div class="deadline-top"><h2>Ejemplo del contador</h2><p>Cálculo ilustrativo; no cambia expedientes ni consulta la web del banco.</p></div><div class="deadline-controls"><label>Fecha de EMITIDO<input id="demo-emitted" type="date"></label><label>Meta interna, en días<input id="demo-days" type="number" min="1" max="3650" value="90"></label><label class="check-label"><input id="demo-formalized" type="checkbox">Formalización detectada</label></div><div id="deadline-result" class="deadline-result" aria-live="polite"></div></section>`;
   default:return'';
  }
 }).join('');}
 function setBusy(value){busy=value;$('#loading').hidden=!value;$('#submit-access').disabled=value;$('#submit-access').textContent=value?'Validando…':'Ingresar';}
 function clearDocument(text=''){
  epoch++;traceRun++;documentData=null;document.documentElement.classList.remove('presenting');$('#dossier').hidden=true;$('#document-actions').hidden=true;$('#document-content').replaceChildren();$('#topic-nav').replaceChildren();$('#topic-picker').replaceChildren();$('#topic-search').value='';$('#access').hidden=false;$('#access-bottom').hidden=false;$('#session-message').textContent='';document.title='BonoAlerta | Acceso al dossier técnico';message(text);setBusy(false);
 }
 function renderDocument(data,row){
  if(data.schemaVersion!==1||!Array.isArray(data.sections)||data.sections.length<1||data.sections.length>40||data.sections.some(s=>!/^[a-z][a-z0-9-]{0,47}$/.test(s.id)))throw Error('DOCUMENT_INVALID');
  documentData=data;$('#document-content').innerHTML=data.sections.map(s=>`<article id="topic-${esc(s.id)}" class="topic" data-topic="${esc(s.id)}" hidden><header class="topic-head"><p class="eyebrow">${esc(s.kicker)}</p><h1 tabindex="-1">${esc(s.title)}</h1><span class="topic-status ${s.status==='Propuesta'||s.status==='Para conversar'?'proposal':''}">${esc(s.status)}</span><p>${esc(s.intro)}</p></header>${blocks(s.blocks)}</article>`).join('');
  $('#topic-nav').innerHTML=data.sections.map(s=>`<a href="#${esc(s.id)}" data-topic-link="${esc(s.id)}">${esc(s.label)}</a>`).join('');
  $('#topic-picker').innerHTML=data.sections.map(s=>`<option value="${esc(s.id)}">${esc(s.label)}</option>`).join('');
  $('#doc-context').textContent=data.subtitle;$('#document-context').textContent=data.audience;$('#document-revision').textContent='Revisión '+data.revision;$('#access').hidden=true;$('#access-bottom').hidden=true;$('#dossier').hidden=false;$('#document-actions').hidden=false;$('#other-account').hidden=true;message('');
  const emitted=$('#demo-emitted');if(emitted){emitted.value=new Date(Date.now()-80*86400000).toISOString().slice(0,10);['#demo-emitted','#demo-days','#demo-formalized'].forEach(id=>$(id).addEventListener('input',renderDeadline));renderDeadline();}
  $('#run-trace')?.addEventListener('click',runTrace);showTopic();
 }
 function showTopic(){
  if(!documentData)return;
  const requested=location.hash.slice(1),section=documentData.sections.find(s=>s.id===requested)||documentData.sections[0],index=documentData.sections.indexOf(section);traceRun++;
  document.querySelectorAll('[data-topic]').forEach(el=>el.hidden=el.dataset.topic!==section.id);
  document.querySelectorAll('[data-topic-link]').forEach(el=>{if(el.dataset.topicLink===section.id)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');});
  $('#topic-picker').value=section.id;$('#reading-position').textContent=(index+1)+' / '+documentData.sections.length;$('#footer-position').textContent=section.label;$('#previous-topic').disabled=index===0;$('#next-topic').disabled=index===documentData.sections.length-1;
  document.title='BonoAlerta | '+section.label;$('#run-trace')?.removeAttribute('disabled');scrollTo({top:0,behavior:'instant'});
 }
 function changeTopic(delta){if(!documentData)return;const current=$('#topic-picker').value,i=documentData.sections.findIndex(s=>s.id===current),next=documentData.sections[i+delta];if(next)location.hash=next.id;}
 function renderDeadline(){
  const result=$('#deadline-result');if(!result)return;const total=Number($('#demo-days').value),start=Date.parse($('#demo-emitted').value+'T12:00:00Z');
  if(!Number.isInteger(total)||total<1||total>3650||!Number.isFinite(start)){result.textContent='Elegí una fecha válida y una meta entre 1 y 3650 días.';return;}
  if($('#demo-formalized').checked){result.innerHTML='<div class="done-note"><strong>Formalización completada</strong><p>Recordatorios de esta meta detenidos.</p></div>';return;}
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Costa_Rica',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()),day=Date.parse(today+'T12:00:00Z'),elapsed=Math.max(0,Math.floor((day-start)/86400000)),remaining=total-Math.floor((day-start)/86400000),deadline=new Date(start+total*86400000);
  result.innerHTML=`<div class="numbers"><div><strong>${total}</strong><small>días de meta interna</small></div><div><strong>${elapsed}</strong><small>días transcurridos</small></div><div><strong>${Math.abs(remaining)}</strong><small>${remaining<0?'días después de la meta':'días restantes'}</small></div></div><progress value="${Math.min(total,elapsed)}" max="${total}" aria-label="Avance de la meta interna"></progress><p>Referencia: ${esc(new Intl.DateTimeFormat('es-CR',{dateStyle:'long',timeZone:'UTC'}).format(deadline))} · Confirmar el plazo aplicable con la entidad.</p>`;
 }
 async function runTrace(){const run=++traceRun,button=$('#run-trace'),steps=[...document.querySelectorAll('[data-trace-step]')];button.disabled=true;const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;for(let i=0;i<steps.length;i++){if(run!==traceRun||!documentData)break;steps.forEach((el,n)=>el.dataset.current=String(n===i));$('#trace-progress').style.width=((i+1)/steps.length*100)+'%';if(!reduced)await new Promise(r=>setTimeout(r,1500));}if(run===traceRun&&documentData)button.disabled=false;}
 async function loadPrivate(){
  const turn=++epoch;setBusy(true);$('#other-account').hidden=true;
  try{
   const {data,error}=await client.auth.getUser();if(turn!==epoch)return;if(error||!data?.user)throw Error('LOGIN_REQUIRED');
   if(!await BonoMfa.ensure(client)){await client.auth.signOut({scope:'local'});throw Error('LOGIN_REQUIRED');}const permission=await client.rpc('platform_access');if(turn!==epoch)return;if(permission.error||permission.data!==true)throw Error('ACCESS_DENIED');
   const response=await client.from('monitor_technical_docs').select('revision,payload,updated_at').eq('id',DOC).maybeSingle();if(turn!==epoch)return;if(response.error||!response.data?.payload)throw Error('DOCUMENT_UNAVAILABLE');
   renderDocument(response.data.payload,response.data);lastCheck=Date.now();
  }catch(error){if(turn!==epoch)return;clearDocument(error.message==='ACCESS_DENIED'?'Tu cuenta no tiene permiso para abrir este dossier. Usá tu cuenta de superadministrador de BonoAlerta.':error.message==='DOCUMENT_UNAVAILABLE'?'El dossier no está disponible en este momento. Podés volver a intentar.':error.message==='LOGIN_REQUIRED'?'Ingresá con tu cuenta de BonoAlerta para continuar.':'No se pudo validar el acceso. Revisá la conexión e intentá nuevamente.');$('#other-account').hidden=error.message!=='ACCESS_DENIED';}
  finally{if(turn===epoch)setBusy(false);}
 }
 async function revalidate(){
  if(!documentData||checking||Date.now()-lastCheck<30000)return;checking=true;const turn=epoch;
  try{const user=await client.auth.getUser();if(turn!==epoch)return;if(user.error||!user.data?.user)throw Error('SESSION_INVALID');const role=await client.rpc('platform_access');if(turn!==epoch)return;if(role.error||role.data!==true)throw Error('ACCESS_REVOKED');lastCheck=Date.now();$('#session-message').textContent='';}
  catch{if(turn===epoch)clearDocument('La sesión o el permiso necesitan validarse nuevamente. El documento se cerró.');}
  finally{checking=false;}
 }
 async function signout(){clearDocument('Sesión cerrada.');$('#password').value='';try{await client.auth.signOut({scope:'local'});}catch{message('No se pudo completar el cierre de sesión. Revisá la conexión.');}}
 $('#access-form').addEventListener('submit',async e=>{e.preventDefault();if(busy||!$('#access-form').reportValidity()||!client)return;setBusy(true);message('');const email=$('#email').value.trim(),password=$('#password').value;$('#password').value='';try{const {error}=await client.auth.signInWithPassword({email,password});if(error){setBusy(false);message('No se pudo ingresar. Revisá tus datos de BonoAlerta o intentá más tarde.');return;}await loadPrivate();}catch{setBusy(false);message('No se pudo conectar para ingresar. Intentá nuevamente.');}});
 $('#show-password').addEventListener('click',()=>{const input=$('#password'),visible=input.type==='password';input.type=visible?'text':'password';$('#show-password').setAttribute('aria-pressed',String(visible));$('#show-password').setAttribute('aria-label',visible?'Ocultar contraseña':'Mostrar contraseña');});
 $('#other-account').addEventListener('click',signout);$('#signout').addEventListener('click',signout);$('#topic-picker').addEventListener('change',e=>location.hash=e.target.value);$('#previous-topic').addEventListener('click',()=>changeTopic(-1));$('#next-topic').addEventListener('click',()=>changeTopic(1));
 $('#topic-search').addEventListener('input',e=>{if(!documentData)return;const query=e.target.value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();let found=0;documentData.sections.forEach(s=>{const match=JSON.stringify(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().includes(query);$(`[data-topic-link="${s.id}"]`).hidden=!match;if(match)found++;});$('#search-message').textContent=query?found+' temas encontrados':'';});
 $('#print-doc').addEventListener('click',()=>{if(!documentData)return;document.querySelectorAll('.technical-disclosure').forEach(d=>d.open=true);print();});
 $('#present-doc').addEventListener('click',async()=>{const active=document.documentElement.classList.toggle('presenting');$('#present-doc').textContent=active?'Salir de presentación':'Presentar';try{if(active&&!document.fullscreenElement)await document.documentElement.requestFullscreen();else if(!active&&document.fullscreenElement)await document.exitFullscreen();}catch{}});
 addEventListener('hashchange',showTopic);document.addEventListener('keydown',e=>{if(e.key==='Escape'){document.documentElement.classList.remove('presenting');$('#present-doc').textContent='Presentar';}if(!documentData||e.altKey||e.ctrlKey||e.metaKey||e.target.closest('input,select,textarea,button,summary'))return;if(['ArrowRight','PageDown','ArrowLeft','PageUp'].includes(e.key)){e.preventDefault();changeTopic(['ArrowRight','PageDown'].includes(e.key)?1:-1);}});document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement){document.documentElement.classList.remove('presenting');$('#present-doc').textContent='Presentar';}});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')revalidate();});setInterval(revalidate,60000);
 addEventListener('pagehide',()=>{if(documentData)clearDocument();});addEventListener('pageshow',e=>{if(e.persisted)loadPrivate();});
 if(!window.supabase?.createClient){message('No se pudo cargar el acceso. Actualizá la página para intentar nuevamente.');$('#submit-access').disabled=true;return;}
 client=window.supabase.createClient(URL,KEY,{global:{fetch:(input,init)=>fetch(input,{...init,cache:'no-store'})}});
 client.auth.onAuthStateChange((event)=>{if(event==='SIGNED_OUT'){clearDocument('Ingresá con tu cuenta de BonoAlerta para continuar.');}else if(event==='TOKEN_REFRESHED'&&documentData)setTimeout(revalidate,0);});
 client.auth.getSession().then(({data,error})=>{if(error){message('Ingresá con tu cuenta de BonoAlerta para continuar.');return;}if(data?.session)loadPrivate();}).catch(()=>message('No se pudo recuperar la sesión. Podés ingresar con tu cuenta.'));
})();
