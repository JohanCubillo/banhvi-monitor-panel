/* Mitigación de iframe. La defensa completa requiere frame-ancestors por HTTP. */
(function(){
  if(window.top===window.self)return;
  document.documentElement.hidden=true;
  window.addEventListener('DOMContentLoaded',()=>{
    const message=document.createElement('p');
    message.textContent='Para ingresar a BonoAlerta, abrí el sitio directamente.';
    const link=document.createElement('a');
    link.href='https://bonoalerta.com/?admin=1';link.target='_blank';link.rel='noopener noreferrer';
    link.textContent='Abrir BonoAlerta';
    document.body.replaceChildren(message,link);
    document.documentElement.hidden=false;
  },{once:true});
})();
