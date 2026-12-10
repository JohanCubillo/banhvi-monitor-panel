/* BonoAlerta: solicitud pública de privacidad. No guarda nada en el navegador. */
(()=>{
  'use strict';
  const RPC='https://vhdygrooeipxibnpofxf.supabase.co/rest/v1/rpc/request_data_unlink';
  const KEY='sb_publishable_I4uK-zm16tOepB_N2TzXqg_WlVd22QB';
  const $=id=>document.getElementById(id);
  const form=$('unlink-form'),done=$('unlink-done'),send=$('enviar'),formError=$('form-error');
  const cedula=$('cedula'),contacto=$('contacto'),nota=$('nota');
  if(!form)return;

  const digits=v=>v.replace(/\D/g,'');
  const isEmail=v=>/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v);
  function show(input,id,msg){
    const el=$(id);
    input.setAttribute('aria-invalid',msg?'true':'false');
    el.textContent=msg||'';el.hidden=!msg;
  }
  function check(){
    const c=digits(cedula.value),k=contacto.value.trim();
    const errC=c.length<9||c.length>12?'Escriba su número de cédula completo: de 9 a 12 dígitos, sin guiones.':'';
    const errK=!k?'Indique un correo o un número de WhatsApp para responderle.':(k.includes('@')?(isEmail(k)?'':'Revise el correo: parece incompleto.'):(digits(k).length<8?'Revise el número: debe tener al menos 8 dígitos.':''));
    show(cedula,'cedula-error',errC);show(contacto,'contacto-error',errK);
    return errC?cedula:errK?contacto:null;
  }
  /* Se valida al enviar; mientras escribe solo se quita el aviso cuando el dato ya está bien,
     para que el botón no cambie de lugar justo cuando la persona lo va a tocar. */
  for(const input of [cedula,contacto])input.addEventListener('input',()=>{
    if(input.getAttribute('aria-invalid')!=='true')return;
    const ok=input===cedula?(d=>d>=9&&d<=12)(digits(cedula.value).length):(k=>k&&(k.includes('@')?isEmail(k):digits(k).length>=8))(contacto.value.trim());
    if(ok)show(input,input.id+'-error','');
  });

  form.addEventListener('submit',async ev=>{
    ev.preventDefault();
    formError.hidden=true;
    const bad=check();
    if(bad){bad.focus();return;}
    send.disabled=true;send.textContent='Enviando…';
    try{
      const res=await fetch(RPC,{method:'POST',headers:{'Content-Type':'application/json',apikey:KEY},body:JSON.stringify({
        p_cedula:digits(cedula.value),p_contact:contacto.value.trim(),
        p_request_type:(form.elements.tipo.value||'deletion'),p_note:nota.value.trim()||null
      })});
      if(!res.ok){
        let info={};try{info=await res.json();}catch{}
        const known=['22023','P0001'].includes(info.code)&&typeof info.message==='string';
        throw new Error(known?info.message:'No pudimos enviar la solicitud. Intente de nuevo en unos minutos.');
      }
      form.reset();
      form.hidden=true;done.hidden=false;done.focus();
    }catch(err){
      formError.textContent=err instanceof TypeError?'No hay conexión con el servidor. Revise su internet e intente de nuevo.':err.message;
      formError.hidden=false;
    }finally{
      send.disabled=false;send.textContent='Enviar solicitud';
    }
  });

  $('otra').addEventListener('click',()=>{done.hidden=true;form.hidden=false;show(cedula,'cedula-error','');show(contacto,'contacto-error','');cedula.focus();});

  /* Marca en el índice la sección que se está leyendo. */
  const links=[...document.querySelectorAll('.toc a')];
  if('IntersectionObserver' in window&&links.length){
    const byId=new Map(links.map(a=>[a.hash.slice(1),a]));
    const io=new IntersectionObserver(entries=>{
      for(const e of entries)if(e.isIntersecting){links.forEach(a=>a.removeAttribute('aria-current'));byId.get(e.target.id)?.setAttribute('aria-current','true');}
    },{rootMargin:'-20% 0px -70% 0px'});
    byId.forEach((_,id)=>{const s=$(id);if(s)io.observe(s);});
  }
})();
