/* La base de datos exige AAL2; esta pantalla facilita el alta y el desafío TOTP. */
(function(scope){
 'use strict';let pending;
 async function state(client){
  const {data,error}=await client.rpc('platform_security_state');
  if(error||typeof data?.isAdmin!=='boolean'||typeof data?.aal2!=='boolean')throw Error('MFA_STATE_UNAVAILABLE');
  return data;
 }
 async function run(client){
  const current=await state(client);if(!current.isAdmin||current.aal2)return true;
  const {data:factors,error}=await client.auth.mfa.listFactors();if(error)throw Error('MFA_UNAVAILABLE');
  let factor=(factors.totp||[]).find(f=>f.status==='verified'),created=null,qr=null;
  if(!factor){
   // Limpiar solo altas incompletas creadas por esta pantalla.
   for(const item of factors.all||[])if(item.status==='unverified'&&item.friendly_name?.startsWith('BonoAlerta admin '))await client.auth.mfa.unenroll({factorId:item.id});
   const enrolled=await client.auth.mfa.enroll({factorType:'totp',friendlyName:'BonoAlerta admin '+Date.now(),issuer:'BonoAlerta'});
   if(enrolled.error)throw Error('MFA_ENROLL_FAILED');
   factor=created=enrolled.data;qr=enrolled.data.totp?.qr_code;
  }
  const dialog=document.createElement('dialog');dialog.className='bono-mfa';dialog.setAttribute('aria-labelledby','bono-mfa-title');
  dialog.innerHTML='<h2 id="bono-mfa-title">Protegé tu acceso de administrador</h2><p class="mfa-help"></p><img alt="Código QR para tu autenticador" hidden><form><label for="bono-mfa-code">Código de 6 dígitos</label><input id="bono-mfa-code" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" minlength="6" maxlength="6" required><button type="submit">Verificar</button><button type="button" class="mfa-cancel">Salir</button></form><p role="status" aria-live="polite"></p>';
  dialog.querySelector('.mfa-help').textContent=created?'Escaneá el QR con tu aplicación autenticadora y escribí su código. Guardá el autenticador: se solicitará al entrar con esta cuenta.':'Escribí el código vigente de tu aplicación autenticadora.';
  if(qr){
   const image=dialog.querySelector('img');
   if(qr.startsWith('data:image/svg+xml')&&qr.length<200000){image.src=qr;image.hidden=false;}
   else if(qr.startsWith('<svg')&&qr.length<200000){image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(qr);image.hidden=false;}
   else throw Error('MFA_QR_INVALID');
  }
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
