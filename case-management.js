(function (global) {
  'use strict';
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const clone = value => JSON.parse(JSON.stringify(value));
  const uid = () => global.crypto.randomUUID();
  const money = value => new Intl.NumberFormat('es-CR', {style:'currency',currency:'CRC',maximumFractionDigits:0}).format(Number(value) || 0);
  const today = () => new Intl.DateTimeFormat('en-CA',{timeZone:'America/Costa_Rica',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const tabs = [['workflow','Modalidad y etapas'],['intake','Datos de planilla'],['checklist','Requisitos'],['prequalification','Precalificación'],['formalization','Formalización'],['construction','Construcción'],['costs','Gastos']];
  const intakeKeys = ['category','reported_status','reported_status_on','reported_status_on_text','company_status','bono_type','zone','submitted_on','submitted_on_text','phone','internal_color','external_color','house_model','gutter_color','window_frame_color','pvc_color','quote_notes','construction_started_on','construction_started_on_text','construction_completed_on','construction_completed_on_text','inspections','task_text','task_due_on','task_due_on_text','observations','sources'];
  const statuses = [{id:'pending',label:'Pendiente'},{id:'received',label:'Recibido'},{id:'approved',label:'Aprobado'},{id:'not_applicable',label:'No aplica'}];
  const pathGet = (obj,path) => path.split('.').reduce((value,key)=>value?.[key],obj);
  function pathSet(obj,path,value) {const keys=path.split('.');let target=obj;keys.slice(0,-1).forEach(key=>{target=target[key]??={};});target[keys.at(-1)]=value;}
  const options = (items,value) => items.map(item=>`<option value="${escape(item.id)}" ${item.id===value?'selected':''}>${escape(item.label)}</option>`).join('');

  function mount({container,client,getContext,onSaved=async()=>{},toast=()=>{}}) {
    if(typeof container==='string')container=document.querySelector(container);
    if(!container)throw new Error('Falta el contenedor de gestión');
    let watch=null,draft=null,uploaded=[],active='formalization',dirty=false,saving=false,intakeEnabled=false;
    const context=()=>getContext?.()||{};
    const role=()=>context().membership?.role||context().currentMembership?.role||context().role;
    const editable=()=>['owner','admin','agent'].includes(role());
    const organizationId=()=>context().organization?.id||context().currentOrganization?.id||context().organizationId||watch?.organization_id;
    const domain=()=>global.BonoCase;
    const modalities=()=>domain()?.modalities||[];
    const stages=()=>domain()?.stages||[];
    const requirements=modality=>(domain()?.requirementsFor(modality)||[]).map(item=>typeof item==='string'?{id:item,label:item}:item);
    const get=(key)=>pathGet(draft,key);
    function field(label,key,type='text',attrs='') {
      return `<label class="bm-field"><span>${escape(label)}</span><input data-bm-field="${escape(key)}" type="${type}" value="${escape(get(key))}" ${attrs}></label>`;
    }
    function select(label,key,items) {
      return `<label class="bm-field"><span>${escape(label)}</span><select data-bm-field="${escape(key)}">${options(items,get(key))}</select></label>`;
    }
    function textarea(label,key,attrs='',maxLength=2000) {
      return `<label class="bm-field bm-full"><span>${escape(label)}</span><textarea aria-label="${escape(label)}" data-bm-field="${escape(key)}" rows="2" maxlength="${maxLength}" ${attrs}>${escape(get(key))}</textarea></label>`;
    }
    function stageSuggestion() {
      const hint=domain()?.suggestedStage?.(watch,draft);if(!hint)return '';
      return `<div class="bm-notice bm-stage-hint" role="status"><span>${escape(hint.reason)}. ¿Pasar la etapa interna a <strong>${escape(hint.label)}</strong>?</span>${editable()?`<button type="button" class="ghost" data-bm-action="apply-stage" data-stage="${escape(hint.stage)}">Pasar a ${escape(hint.label)}</button>`:''}</div>`;
    }
    function checkbox(label,key) {return `<label class="bm-checkbox bm-full"><input type="checkbox" data-bm-field="${escape(key)}" ${get(key)?'checked':''}><span>${escape(label)}</span></label>`;}
    function docSelect(key,label='Archivo vinculado') {
      return select(label,key,[{id:'',label:'Sin archivo vinculado'},...uploaded.map(doc=>({id:doc.id,label:doc.name}))]);
    }
    function action(label,action,extra='') {return `<button type="button" class="ghost" data-bm-action="${action}" ${extra}>${label}</button>`;}
    function empty(text) {return `<p class="bm-empty">${text}</p>`;}
    function panel(id,html) {return `<section id="bm-panel-${id}" class="bm-panel" role="tabpanel" aria-labelledby="bm-tab-${id}" ${active!==id?'hidden':''}>${html}</section>`;}
    function referenceDate(value){return /^\d{4}-\d{2}-\d{2}$/.test(String(value||''))?new Intl.DateTimeFormat('es-CR',{dateStyle:'long',timeZone:'UTC'}).format(new Date(value+'T12:00:00Z')):String(value||'Sin fecha registrada');}
    function officialEmissionHtml(){
      const info=domain()?.formalizationInfo(watch,{deadline_days:draft.deadline_days});
      return `<div class="bm-reference-data"><span>Fecha EMITIDO consultada en BANHVI</span><strong data-bm-official-emission>${escape(info?.emittedDate?referenceDate(info.emittedDate):'Aún no detectada')}</strong><small>Fuente: historial de estados consultado por el monitor.</small>${draft.emitted_on&&draft.emitted_on!==info?.emittedDate?`<small class="bm-legacy-reference">Fecha manual antigua conservada: ${escape(referenceDate(draft.emitted_on))}. No se utiliza para calcular esta meta.</small>`:''}</div>`;
    }
    function officialFormalizationHtml(){
      const date=domain()?.officialFormalizationDate(watch);
      const detail=date?'Fecha del historial consultado.':draft.formalized_on?
        'Registro interno anterior: '+referenceDate(draft.formalized_on):'Se muestra cuando BANHVI registra el estado FORMALIZADO.';
      return `<div class="bm-reference-data"><span>Fecha de formalización en BANHVI</span><strong data-bm-official-formalization>${escape(date?referenceDate(date):'Aún no detectada')}</strong><small>${escape(detail)}</small></div>`;
    }
    function intakePanel() {
      if(!intakeEnabled)return '<div class="bm-notice"><strong>Datos de planilla pendientes de habilitar</strong><p>La base de datos necesita la actualización de importación para guardar contacto, datos de vivienda y seguimiento de planillas.</p></div>';
      const textField=(label,key,attrs='')=>key==='company_status'?textarea(label,`intake_data.${key}`,'',1000):field(label,`intake_data.${key}`,'text',`maxlength="160" ${attrs}`);
      const dateField=(label,key)=>field(label,`intake_data.${key}`,'date');
      const notesField=(label,key)=>textarea(label,`intake_data.${key}`,'',4000);
      const section=(title,content,help='')=>`<section class="bm-intake-section"><h5>${title}</h5>${help?`<p class="bm-help">${help}</p>`:''}<div class="bm-grid">${content}</div></section>`;
      const sources=Array.isArray(draft.intake_data?.sources)?draft.intake_data.sources:[];
      const sourceLabel=sources.length?sources.slice(0,12).map(item=>`${item.sheet}, fila ${item.row}`).join(' · '):'Planilla importada; sin hoja o fila registrada';
      const historicalStatus=`<div class="bm-reference-data bm-full" data-bm-historical-status><span>Estado BANHVI registrado en la planilla</span><strong data-bm-reported-status>${escape(draft.intake_data.reported_status||'Sin estado reportado')}</strong><dl><div><dt>Fecha de referencia</dt><dd data-bm-reported-status-date>${escape(draft.intake_data.reported_status_on?referenceDate(draft.intake_data.reported_status_on):draft.intake_data.reported_status_on_text||'Sin fecha registrada')}</dd></div>${draft.intake_data.reported_status_on_text&&draft.intake_data.reported_status_on?`<div><dt>Texto original de la fecha</dt><dd>${escape(draft.intake_data.reported_status_on_text)}</dd></div>`:''}<div><dt>Fuente histórica</dt><dd>${escape(sourceLabel)}</dd></div></dl><small>Referencia histórica de solo consulta. El último estado consultado se obtiene de BANHVI y aparece en el historial del monitor.</small></div>`;
      return `<div class="bm-notice"><strong>Referencia interna de la planilla</strong><p>Esta pestaña conserva datos importados y la gestión de tu equipo. Los estados BANHVI se muestran únicamente para consulta.</p></div>
      ${section('Ingreso y contacto',select('Grupo de casos','intake_data.category',[{id:'',label:'Sin clasificar'},{id:'ordinary_special',label:'Ordinarios y especiales'},{id:'art59',label:'Artículo 59'},{id:'follow_up',label:'Casos de seguimiento'}])+textField('Tipo de bono registrado','bono_type')+textField('Zona','zone')+field('Teléfono(s) registrado(s)','intake_data.phone','tel','maxlength="160" autocomplete="tel"')+dateField('Fecha de ingreso a la entidad','submitted_on')+textField('Fecha de ingreso: texto original','submitted_on_text'),'Conservá los números y las descripciones tal como se confirmaron. La fecha de ingreso puede contener un día específico, aunque el archivo la llame “mes de ingreso”.')}
      ${section('Estado y observaciones',historicalStatus+textField('Estado interno de la empresa','company_status')+notesField('Observaciones del expediente','observations'),'El equipo puede actualizar su gestión interna; el estado histórico BANHVI se conserva como referencia del archivo.')}
      ${section('Especificación de la vivienda',textField('Modelo de casa','house_model')+textField('Color interior y código','internal_color')+textField('Color exterior y código','external_color')+textField('Color de canoa','gutter_color')+textField('Color de marcos de ventana','window_frame_color')+textField('Color de tablilla PVC','pvc_color')+notesField('Observaciones y cotización','quote_notes'))}
      ${section('Fechas de construcción registradas',dateField('Inicio de construcción','construction_started_on')+textField('Inicio de construcción: texto original','construction_started_on_text')+dateField('Finalización de construcción','construction_completed_on')+textField('Finalización: texto original','construction_completed_on_text'),'Las fechas confirmadas se guardan por separado de los marcadores y notas originales del archivo.')}
      ${section('Seguimiento del asesor',notesField('Inspecciones registradas en la planilla','inspections')+notesField('Tareas y próxima acción registrada','task_text')+dateField('Fecha de la tarea','task_due_on')+textField('Fecha de tarea: texto original','task_due_on_text'),'Este texto conserva el seguimiento histórico. Las tareas con recordatorio se administran en la sección Tareas del expediente.')}
      <section class="bm-intake-section"><h5>Origen de los datos</h5><p class="bm-help">Referencias de importación de solo lectura.</p>${sources.length?`<div class="bm-provenance"><table><caption class="bm-sr-only">Hojas y filas de origen de la planilla</caption><thead><tr><th scope="col">Hoja</th><th scope="col">Fila</th></tr></thead><tbody>${sources.slice(0,12).map(item=>`<tr><td>${escape(item.sheet)}</td><td>${Number.isInteger(Number(item.row))&&Number(item.row)>0?escape(item.row):'—'}</td></tr>`).join('')}</tbody></table></div>`:empty('Sin referencias de importación. Los datos de gestión pueden completarse manualmente.')}</section>`;
    }
    function refreshDirty() {const status=container.querySelector('[data-bm-dirty]');if(status)status.textContent=dirty?'Cambios sin guardar':'Cambios guardados';}
    function capture() {
      container.querySelectorAll('[data-bm-field]').forEach(el=>{
        let value=el.type==='checkbox'?el.checked:el.value;
        if(el.type==='number')value=value===''?null:Number(value);
        if(el.type==='date'&&value==='')value=null;
        if(el.dataset.bmField.endsWith('document_id')&&value==='')value=null;
        pathSet(draft,el.dataset.bmField,value);
      });
    }
    function render() {
      if(!watch||!draft)return;
      const readOnly=!editable();
      const checklist=draft.checklist||[];
      const completed=checklist.filter(item=>['approved','not_applicable'].includes(item.status)).length;
      const overdue=checklist.filter(item=>item.expires_on&&item.expires_on<today()&&item.status!=='not_applicable').length;
      const workflow=`<p class="bm-help">La etapa interna es el trabajo de tu equipo que BANHVI no publica (preparar el expediente, escritura, construcción). Mientras el caso está en la entidad o en BANHVI, el estado oficial lo da la consulta automática.</p>${stageSuggestion()}<div class="bm-grid">${select('Modalidad del bono','modality',modalities())}${select('Etapa interna','workflow_stage',stages())}${field('Entidad autorizada','financial_entity','text','maxlength="160" placeholder="Banco, mutual o cooperativa"')}</div><div class="bm-flow" aria-label="Etapas de gestión">${stages().map(stage=>`<span class="${draft.workflow_stage===stage.id?'current':''}">${escape(stage.label)}</span>`).join('')}</div><p class="bm-help">Al cambiar la modalidad se conserva el trabajo previo y se agregan sus requisitos sugeridos. La entidad puede solicitar documentos adicionales.</p><h5>Historial de gestión</h5><div class="bm-history">${(draft.stage_history||[]).length?(draft.stage_history||[]).slice().reverse().slice(0,20).map(item=>`<p><strong>${escape(domain()?.stageLabel?.(item.stage||item.to)||item.stage||item.to||'Etapa actualizada')}</strong><small>${escape((item.entered_at||item.at)?new Date(item.entered_at||item.at).toLocaleString('es-CR',{timeZone:'America/Costa_Rica'}):item.date||'')}</small></p>`).join(''):empty('El historial se inicia al guardar la primera etapa.')}</div>`;
      const checklistHtml=`<div class="bm-section-head"><div><h5>Documentación interna del expediente</h5><p class="bm-help">${checklist.length?`${completed} de ${checklist.length} completados`:'Sin requisitos configurados'}${overdue?` · ${overdue} con vencimiento pendiente de revisión`:''}</p></div>${action('+ Requisito','add-checklist')}</div><p class="bm-help">Vinculá archivos ya cargados en Documentos, debajo de esta sección. “Aprobado” se refiere a la revisión interna.</p><div class="bm-repeat">${checklist.map((item,index)=>`<article class="bm-item ${item.expires_on&&item.expires_on<today()&&item.status!=='not_applicable'?'bm-expired':''}"><div class="bm-grid">${field('Requisito',`checklist.${index}.label`,'text','required maxlength="200"')}${select('Estado',`checklist.${index}.status`,statuses)}${field('Vencimiento',`checklist.${index}.expires_on`,'date')}${field('Responsable',`checklist.${index}.responsible`,'text','maxlength="160"')}${docSelect(`checklist.${index}.document_id`)}${textarea('Observaciones',`checklist.${index}.notes`)}${checkbox('Compartir este requisito pendiente con el cliente',`checklist.${index}.client_visible`)}</div><div class="bm-item-actions">${item.document_id?action('Abrir archivo','open-document',`data-document="${escape(item.document_id)}"`):''}${action('Quitar requisito','remove-checklist',`data-index="${index}"`)}</div></article>`).join('')||empty('Cambiá la modalidad para cargar sus requisitos sugeridos o agregá uno propio. Esta lista es de gestión interna y no representa los documentos registrados en BANHVI.')}</div>`;
      const yesNo=[{id:'unknown',label:'Por confirmar'},{id:'yes',label:'Sí'},{id:'no',label:'No'}];
      const prequal=`<div class="bm-notice"><strong>Orientación preliminar</strong><p>Esta revisión ayuda a preparar el expediente. La entidad autorizada y BANHVI determinan la elegibilidad y aprobación.</p></div><div class="bm-grid">${select('¿Existe un núcleo familiar?','prequalification.family_nucleus',yesNo)}${select('¿Hay al menos una persona adulta?','prequalification.adult_member',yesNo)}${select('¿Nacionalidad o residencia legal acreditada?','prequalification.residency',yesNo)}${select('¿Ha recibido un bono anteriormente?','prequalification.previous_bono',yesNo)}${select('Situación de la propiedad','prequalification.property_situation',[{id:'unknown',label:'Por confirmar'},{id:'none',label:'Sin propiedad'},{id:'own_lot',label:'Lote propio'},{id:'family_lot',label:'Terreno familiar'},{id:'home',label:'Vivienda propia'},{id:'multiple',label:'Más de una propiedad'}])}${field('Ingreso familiar mensual (₡)','prequalification.monthly_income','number','min="0" step="0.01" max="1000000000"')}${field('Límite de ingresos verificado (₡)','prequalification.income_limit','number','min="0" step="0.01" max="1000000000"')}${field('Fuente oficial del límite','prequalification.source_url','url','maxlength="1000" placeholder="https://www.banhvi.fi.cr/…"')}${field('Fecha de verificación del límite','prequalification.verified_on','date')}${textarea('Observaciones de precalificación','prequalification.notes')}</div><p class="bm-help">El límite no se carga automáticamente: registrá el monto, enlace y fecha vigentes para la modalidad correspondiente.</p><div class="bm-prequal-result" aria-live="polite"></div>`;
      const formalization=`<div class="bm-notice"><strong>Meta interna configurable</strong><p>Confirmá el plazo aplicable con la entidad. Esta fecha organiza recordatorios y no establece un vencimiento legal universal.</p></div><div class="bm-grid">${field('Meta desde EMITIDO (días)','deadline_days','number','min="1" max="3650" step="1" required')}${officialEmissionHtml()}${officialFormalizationHtml()}${field('Notaría o profesional responsable','notary','text','maxlength="200"')}${field('Firma de escritura','deed_signed_on','date')}${field('Presentación al Registro','registry_presented_on','date')}${field('Tomo, asiento o referencia registral','registry_reference','text','maxlength="240"')}${field('Fecha de inscripción','registered_on','date')}</div><p class="bm-help">El contador usa la fecha de EMITIDO del historial oficial consultado. Cuando el monitor detecta la formalización, se detienen los recordatorios de esta meta. Avisos preventivos: 30, 15, 10, 5, 1 y 0 días, según la configuración del monitor.</p><div class="bm-deadline-result" aria-live="polite"></div>`;
      const construction=draft.construction;
      const constructionHtml=`<p class="bm-help">Seguimiento técnico para modalidades con obra. Los desembolsos y aprobaciones se confirman con la entidad autorizada.</p><div class="bm-grid">${field('Presupuesto aprobado (₡)','construction.approved_budget','number','min="0" step="0.01" max="100000000000"')}${field('Avance de obra (%)','construction.progress','number','min="0" max="100" step="1"')}${field('Permiso municipal / referencia','construction.permit_reference','text','maxlength="240"')}${select('Estado de planos','construction.plans_status',[{id:'pending',label:'Pendientes'},{id:'in_review',label:'En revisión'},{id:'approved',label:'Aprobados'},{id:'not_applicable',label:'No aplica'}])}${field('Próxima inspección','construction.next_inspection','date')}</div><div class="bm-section-head"><h5>Hitos de obra</h5>${action('+ Hito','add-milestone')}</div>${construction.milestones.map((item,index)=>`<article class="bm-item"><div class="bm-grid">${field('Hito',`construction.milestones.${index}.label`,'text','required maxlength="200"')}${field('Programado para',`construction.milestones.${index}.due_on`,'date')}${field('Completado el',`construction.milestones.${index}.completed_on`,'date')}${textarea('Observaciones',`construction.milestones.${index}.notes`)}</div>${action('Quitar hito','remove-milestone',`data-index="${index}"`)}</article>`).join('')||empty('Registrá cimentación, paredes, cubierta, acabados o entrega.')}
      <div class="bm-section-head"><h5>Inspecciones</h5>${action('+ Inspección','add-inspection')}</div>${construction.inspections.map((item,index)=>`<article class="bm-item"><div class="bm-grid">${field('Fecha',`construction.inspections.${index}.date`,'date','required')}${field('Inspector/a',`construction.inspections.${index}.inspector`,'text','maxlength="200"')}${select('Resultado',`construction.inspections.${index}.result`,[{id:'scheduled',label:'Programada'},{id:'approved',label:'Conforme'},{id:'corrections',label:'Requiere correcciones'}])}${textarea('Observaciones',`construction.inspections.${index}.notes`)}</div>${action('Quitar inspección','remove-inspection',`data-index="${index}"`)}</article>`).join('')||empty('Sin inspecciones registradas.')}
      <div class="bm-section-head"><h5>Desembolsos recibidos</h5>${action('+ Desembolso','add-disbursement')}</div>${construction.disbursements.map((item,index)=>`<article class="bm-item"><div class="bm-grid">${field('Fecha',`construction.disbursements.${index}.date`,'date','required')}${field('Monto recibido (₡)',`construction.disbursements.${index}.amount`,'number','min="0" max="100000000000" step="0.01" required')}${textarea('Referencia y observaciones',`construction.disbursements.${index}.notes`)}</div>${action('Quitar desembolso','remove-disbursement',`data-index="${index}"`)}</article>`).join('')||empty('Sin desembolsos registrados.')}<p class="bm-total">Total recibido: <strong>${money(construction.disbursements.reduce((sum,item)=>sum+Number(item.amount||0),0))}</strong></p>
      <div class="bm-section-head"><h5>Fotografías de avance</h5>${action('+ Vincular fotografía','add-photo')}</div>${construction.photos.map((item,index)=>`<article class="bm-item"><div class="bm-grid">${docSelect(`construction.photos.${index}.document_id`,'Fotografía cargada')}${textarea('Descripción del avance',`construction.photos.${index}.notes`)}</div><div class="bm-item-actions">${item.document_id?action('Abrir fotografía','open-document',`data-document="${escape(item.document_id)}"`):''}${action('Quitar vínculo','remove-photo',`data-index="${index}"`)}</div></article>`).join('')||empty('Subí las fotografías en Documentos y vinculalas aquí.')}`;
      const totalCosts=draft.costs.reduce((sum,item)=>sum+Number(item.amount||0),0),paid=draft.costs.reduce((sum,item)=>sum+Number(item.paid||0),0);
      const costsHtml=`<div class="bm-notice"><strong>Estimación de gastos</strong><p>La entidad determina los montos finales y si corresponde cubrirlos con el bono, aporte familiar o crédito.</p></div><div class="bm-section-head"><h5>Presupuesto de trámites</h5>${action('+ Gasto','add-cost')}</div>${draft.costs.map((item,index)=>`<article class="bm-item"><div class="bm-grid">${field('Concepto',`costs.${index}.label`,'text','required maxlength="200"')}${select('Fuente prevista',`costs.${index}.payer`,[{id:'family',label:'Familia'},{id:'bono',label:'Bono (por confirmar)'},{id:'credit',label:'Crédito'},{id:'other',label:'Otra'}])}${field('Estimado (₡)',`costs.${index}.amount`,'number','min="0" max="100000000000" step="0.01" required')}${field('Pagado (₡)',`costs.${index}.paid`,'number','min="0" max="100000000000" step="0.01"')}</div>${action('Quitar gasto','remove-cost',`data-index="${index}"`)}</article>`).join('')||empty('Agregá avalúo, planos, permisos, inspecciones, gastos legales o seguros.')}<div class="bm-cost-summary"><span>Estimado<strong>${money(totalCosts)}</strong></span><span>Pagado<strong>${money(paid)}</strong></span><span>Saldo estimado<strong>${money(Math.max(0,totalCosts-paid))}</strong></span></div><h5>Financiamiento de referencia</h5><div class="bm-grid">${field('Aporte familiar previsto (₡)','construction.financing.family_contribution','number','min="0" max="100000000000" step="0.01"')}${field('Crédito complementario previsto (₡)','construction.financing.credit','number','min="0" max="100000000000" step="0.01"')}</div>`;
      container.innerHTML=`<div class="bono-management"><div class="bm-heading"><div><p class="eyebrow">GESTIÓN INTEGRAL</p><h4>Preparación y seguimiento</h4></div><span class="bm-saving-label" data-bm-dirty>${dirty?'Cambios sin guardar':'Cambios guardados'}</span></div><div class="bm-tabs" role="tablist" aria-label="Gestión del expediente">${tabs.map(([id,label])=>`<button type="button" id="bm-tab-${id}" role="tab" aria-controls="bm-panel-${id}" aria-selected="${active===id}" tabindex="${active===id?0:-1}" data-bm-tab="${id}">${label}</button>`).join('')}</div><form class="bm-form" novalidate><fieldset class="bm-fieldset" ${readOnly?'disabled':''}>${panel('workflow',workflow)}${panel('intake',intakePanel())}${panel('checklist',checklistHtml)}${panel('prequalification',prequal)}${panel('formalization',formalization)}${panel('construction',constructionHtml)}${panel('costs',costsHtml)}</fieldset><div class="bm-savebar"><p data-bm-message role="status">${readOnly?'Tu acceso permite consultar esta información.':'Guardá los cambios antes de cerrar el expediente.'}</p>${readOnly?'':'<button type="submit" class="primary compact">Guardar seguimiento</button>'}</div></form></div>`;
      container.querySelector('form').addEventListener('submit',save);
      container.querySelectorAll('[data-bm-tab]').forEach(button=>{
        button.addEventListener('click',()=>activate(button.dataset.bmTab));
        button.addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;event.preventDefault();const index=tabs.findIndex(([id])=>id===active),next=event.key==='Home'?0:event.key==='End'?tabs.length-1:(index+(event.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;activate(tabs[next][0]);container.querySelector(`[data-bm-tab="${active}"]`).focus();});
      });
      updateResults();
    }
    function activate(id) {
      active=id;container.querySelectorAll('[data-bm-tab]').forEach(button=>{const selected=button.dataset.bmTab===id;button.setAttribute('aria-selected',selected);button.tabIndex=selected?0:-1;});
      container.querySelectorAll('.bm-panel').forEach(item=>item.hidden=item.id!==`bm-panel-${id}`);
    }
    function updateResults() {
      const estimated=draft.costs.reduce((sum,item)=>sum+Number(item.amount||0),0),paid=draft.costs.reduce((sum,item)=>sum+Number(item.paid||0),0);
      container.querySelectorAll('.bm-cost-summary strong').forEach((el,index)=>{el.textContent=money([estimated,paid,Math.max(0,estimated-paid)][index]);});
      const disbursed=container.querySelector('.bm-total strong');if(disbursed)disbursed.textContent=money(draft.construction.disbursements.reduce((sum,item)=>sum+Number(item.amount||0),0));
      const pre=container.querySelector('.bm-prequal-result');
      if(pre){const result=domain()?.evaluatePrequalification(draft.prequalification);pre.innerHTML=result?`<strong>${escape(result.title)}</strong>${result.flags.length?`<ul>${result.flags.map(item=>`<li>${escape(item)}</li>`).join('')}</ul>`:''}${result.missing.length?`<ul>${result.missing.map(item=>`<li>${escape(item)}</li>`).join('')}</ul>`:''}<p>${escape(result.disclaimer)}</p>`:'<p>Completá la información y confirmá los requisitos con la entidad.</p>';}
      const deadline=container.querySelector('.bm-deadline-result');
      if(deadline){let info;try{info=domain()?.formalizationInfo(watch,draft);}catch{}deadline.innerHTML=info?.completed||draft.formalized_on?`<strong>Formalización completada</strong><p>${domain()?.officialFormalizationDate(watch)?'Detectada en BANHVI.':'La gestión interna o el historial indica que la formalización ya fue completada.'}</p>`:info?`<strong>Seguimiento desde EMITIDO</strong><p>${escape(info.elapsed??info.elapsedDays??'—')} días transcurridos · ${escape(info.days??info.daysRemaining??'—')} días para la meta interna.</p>`:'<p>La cuenta comienza cuando exista una fecha de EMITIDO confirmada o detectada.</p>';}
    }
    container.addEventListener('input',event=>{if(!event.target.matches('[data-bm-field]'))return;capture();dirty=true;refreshDirty();updateResults();});
    container.addEventListener('change',event=>{
      if(!event.target.matches('[data-bm-field]'))return;capture();dirty=true;
      if(event.target.dataset.bmField==='modality'){const ids=new Set(draft.checklist.map(item=>item.id));requirements(draft.modality).forEach(item=>{if(!ids.has(item.id))draft.checklist.push({...item,status:'pending',expires_on:null,responsible:'',notes:'',document_id:null});});render();}
      else{refreshDirty();updateResults();}
    });
    container.addEventListener('click',async event=>{
      const button=event.target.closest('[data-bm-action]');if(!button)return;const actionId=button.dataset.bmAction;
      if(actionId==='open-document'){const doc=uploaded.find(item=>item.id===button.dataset.document);if(!doc)return;button.disabled=true;try{const {data,error}=await client.storage.from('monitor-documents').createSignedUrl(doc.storage_path,60);if(error||!data?.signedUrl)throw error||new Error();global.open(data.signedUrl,'_blank','noopener,noreferrer');}catch{toast('No fue posible abrir el archivo.');}finally{button.disabled=false;}return;}
      if(!editable()||saving)return;capture();
      if(actionId==='apply-stage'){draft.workflow_stage=button.dataset.stage;dirty=true;render();return;}
      const collections={checklist:draft.checklist,milestone:draft.construction.milestones,inspection:draft.construction.inspections,disbursement:draft.construction.disbursements,photo:draft.construction.photos,cost:draft.costs};
      const [,verb,kind]=actionId.match(/^(add|remove)-(.+)$/)||[];if(!collections[kind])return;
      if(verb==='remove'){collections[kind].splice(Number(button.dataset.index),1);}
      else {const defaults={checklist:{id:uid(),label:'',status:'pending',expires_on:null,responsible:'',notes:'',document_id:null},milestone:{id:uid(),label:'',due_on:null,completed_on:null,notes:''},inspection:{id:uid(),date:null,inspector:'',result:'scheduled',notes:''},disbursement:{id:uid(),date:null,amount:0,notes:''},photo:{document_id:null,notes:''},cost:{id:uid(),label:'',amount:0,paid:0,payer:'family'}};collections[kind].push(defaults[kind]);}
      dirty=true;render();
    });
    async function save(event) {
      event.preventDefault();if(saving||!editable())return;
      capture();const form=container.querySelector('form'),invalid=[...form.querySelectorAll('input,select,textarea')].find(el=>!el.checkValidity());
      if(invalid){activate(invalid.closest('[role="tabpanel"]').id.replace('bm-panel-',''));invalid.reportValidity();return;}
      const message=container.querySelector('[data-bm-message]');
      const p=draft.prequalification;
      if(p.income_limit!=null&&(!p.source_url||!p.verified_on)){active='prequalification';activate(active);message.textContent='Para usar un límite de ingresos, completá su fuente oficial y fecha de verificación.';message.classList.add('error');return;}
      if(draft.costs.some(item=>Number(item.paid||0)>Number(item.amount||0))){activate('costs');message.textContent='Un gasto pagado supera su monto estimado. Actualizá el estimado antes de guardar.';message.classList.add('error');return;}
      const allowed=['modality','workflow_stage','stage_entered_at','financial_entity','deadline_days','emitted_on','formalized_on','notary','deed_signed_on','registry_presented_on','registry_reference','registered_on','checklist','prequalification','construction','costs','stage_history'];
      const payload={watch_id:watch.id,organization_id:organizationId()};allowed.forEach(key=>{if(draft[key]!==undefined)payload[key]=draft[key];});
      if(intakeEnabled){payload.intake_data={};intakeKeys.forEach(key=>{const value=draft.intake_data?.[key];if(value!==undefined&&value!==null&&!(key==='category'&&value===''))payload.intake_data[key]=value;});}
      saving=true;message.classList.remove('error');message.textContent='Guardando seguimiento…';const submit=form.querySelector('[type="submit"]');submit.disabled=true;
      try {const {data,error}=await client.from('monitor_case_profiles').upsert(payload,{onConflict:'watch_id'}).select().single();if(error)throw error;draft={...draft,...(data||payload)};dirty=false;refreshDirty();message.textContent='Seguimiento guardado.';await onSaved(data||payload);toast('Seguimiento actualizado');}
      catch(error){message.textContent=error?.code==='42P01'||error?.code==='PGRST205'?'Falta instalar la actualización de gestión en la base de datos.':'No se pudo guardar. Los cambios continúan aquí; intentá nuevamente.';message.classList.add('error');}
      finally{saving=false;if(submit.isConnected)submit.disabled=false;}
    }
    return {
      open(nextWatch,profile={},documents=[]) {
        watch=nextWatch;uploaded=documents.filter(item=>item.watch_id===watch.id);active='formalization';dirty=false;
        intakeEnabled=Object.prototype.hasOwnProperty.call(profile||{},'intake_data')||context().intakeAvailable===true;
        const defaults=domain()?.profileDefaults?.(watch)||{};
        draft={modality:'own_lot',workflow_stage:'prequalification',financial_entity:'',deadline_days:90,checklist:[],prequalification:{},construction:{},costs:[],stage_history:[],...clone(defaults),...clone(profile||{})};
        draft.prequalification={family_nucleus:'unknown',adult_member:'unknown',residency:'unknown',previous_bono:'unknown',property_situation:'unknown',monthly_income:null,income_limit:null,source_url:'',verified_on:null,notes:'',...draft.prequalification};
        draft.construction={progress:0,approved_budget:null,permit_reference:'',plans_status:'pending',next_inspection:null,inspections:[],milestones:[],disbursements:[],photos:[],...draft.construction};
        draft.construction.financing={family_contribution:null,credit:null,...draft.construction.financing};
        if(intakeEnabled){draft.intake_data={...(draft.intake_data&&typeof draft.intake_data==='object'&&!Array.isArray(draft.intake_data)?draft.intake_data:{})};if(!Array.isArray(draft.intake_data.sources))draft.intake_data.sources=[];}
        ['inspections','milestones','disbursements','photos'].forEach(key=>{if(!Array.isArray(draft.construction[key]))draft.construction[key]=[];});
        ['checklist','costs','stage_history'].forEach(key=>{if(!Array.isArray(draft[key]))draft[key]=[];});
        if(domain()?.normalizeStage)draft.workflow_stage=domain().normalizeStage(draft.workflow_stage);
        render();
      },
      close(){container.innerHTML='';watch=null;draft=null;dirty=false;},
      setDocuments(items){if(!watch)return;capture();uploaded=items.filter(item=>item.watch_id===watch.id);render();},
      getProfile(){if(draft)capture();return draft?clone(draft):null;},
      hasUnsavedChanges(){return dirty;}
    };
  }
  global.BonoManagement={mount};
})(window);
