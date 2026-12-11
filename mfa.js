/* La base de datos exige AAL2; esta pantalla facilita el alta y el desafío TOTP. */
(function(scope){
 'use strict';let pending;
 async function state(client){
  const {data,error}=await client.rpc('platform_security_state');
  if(error||typeof data?.isAdmin!=='boolean'||typeof data?.aal2!=='boolean')throw Error('MFA_STATE_UNAVAILABLE');
  return data;
 }
 // Supabase entrega el QR como SVG en data URI sin codificar (con '#'); según el largo del correo pasa de 200 KB.
 function qrSource(qr){
  if(typeof qr!=='string'||qr.length>5000000)return null;
  if(/^data:image\/svg\+xml;base64,[A-Za-z0-9+/=]+$/.test(qr))return qr;
  const header=/^data:image\/svg\+xml(;[^,]*)?,/.exec(qr);
  let svg=header?qr.slice(header[0].length):qr;
  if(!/^\s*</.test(svg)){try{svg=decodeURIComponent(svg);}catch{return null;}}
  if(!/^\s*</.test(svg)||!svg.includes('<svg'))return null;
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
 }
 async function run(client){
  // Administradores de la plataforma y personal de las constructoras entran con segundo factor (Reglamento Ley 8968, art. 34).
  const current=await state(client);if(!(current.isAdmin||current.isMember===true)||current.aal2)return true;
  const {data:factors,error}=await client.auth.mfa.listFactors();if(error)throw Error('MFA_UNAVAILABLE');
  let factor=(factors.totp||[]).find(f=>f.status==='verified'),created=null,qr=null,secret=null;
  if(!factor){
   // Limpiar solo altas incompletas creadas por esta pantalla.
   for(const item of factors.all||[])if(item.status==='unverified'&&item.friendly_name?.startsWith('BonoAlerta admin '))await client.auth.mfa.unenroll({factorId:item.id});
   const enrolled=await client.auth.mfa.enroll({factorType:'totp',friendlyName:'BonoAlerta admin '+Date.now(),issuer:'BonoAlerta'});
   if(enrolled.error)throw Error('MFA_ENROLL_FAILED');
   factor=created=enrolled.data;qr=enrolled.data.totp?.qr_code;secret=enrolled.data.totp?.secret||null;
  }
  const dialog=document.createElement('dialog');dialog.className='bono-mfa';dialog.setAttribute('aria-labelledby','bono-mfa-title');
  dialog.innerHTML='<h2 id="bono-mfa-title">Protegé tu acceso a BonoAlerta</h2><p class="mfa-help"></p><img alt="Código QR para tu autenticador" hidden><p class="mfa-secret" hidden></p><form><label for="bono-mfa-code">Código de 6 dígitos</label><input id="bono-mfa-code" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" minlength="6" maxlength="6" required><button type="submit">Verificar</button><button type="button" class="mfa-cancel">Salir</button></form><p role="status" aria-live="polite"></p>';
  dialog.querySelector('.mfa-help').textContent=created?'Escaneá el QR con tu aplicación autenticadora y escribí su código. Guardá el autenticador: se solicitará al entrar con esta cuenta.':'Escribí el código vigente de tu aplicación autenticadora.';
  const source=qr?qrSource(qr):null;
  if(source){const image=dialog.querySelector('img');image.src=source;image.hidden=false;}
  if(created&&typeof secret==='string'&&/^[A-Z2-7]{16,128}$/.test(secret)){
   // Alternativa si el QR no se puede mostrar o escanear: la clave se agrega a mano en la app.
   const box=dialog.querySelector('.mfa-secret');box.textContent='Si no podés escanear el QR, agregá esta clave a mano en tu autenticador: '+secret.replace(/(.{4})/g,'$1 ').trim();box.hidden=false;
  }
  if(created&&!source&&dialog.querySelector('.mfa-secret').hidden)throw Error('MFA_QR_INVALID');
  document.body.append(dialog);dialog.showModal();dialog.querySelector('input').focus();
  return new Promise(resolve=>{
   let done=false,verifying=false;
   const finish=async ok=>{if(done||verifying)return;done=true;if(!ok&&created)await client.auth.mfa.unenroll({factorId:created.id}).catch(()=>{});dialog.remove();resolve(ok);};
   dialog.addEventListener('cancel',e=>{e.preventDefault();finish(false);});
   dialog.querySelector('.mfa-cancel').onclick=()=>finish(false);
   dialog.querySelector('form').onsubmit=async e=>{
    e.preventDefault();if(verifying||done)return;const code=dialog.querySelector('input').value;if(!/^\d{6}$/.test(code))return;
    verifying=true;dialog.querySelector('button[type=submit]').disabled=true;const message=dialog.querySelector('[role=status]');message.textContent='Verificando…';
    try{
     const checked=await client.auth.mfa.challengeAndVerify({factorId:factor.id,code});dialog.querySelector('input').value='';
     if(checked.error)throw Error('MFA_INVALID');
     if(!(await state(client)).aal2)throw Error('MFA_INVALID');
     verifying=false;await finish(true);
    }catch{message.textContent='No se pudo verificar. Revisá el código y la hora de tu autenticador e intentá nuevamente.';}
    finally{verifying=false;const button=dialog.querySelector('button[type=submit]');if(button)button.disabled=false;}
   };
  });
 }
 scope.BonoMfa=Object.freeze({ensure(client){if(!pending)pending=run(client).finally(()=>{pending=null;});return pending;}});
})(window);
