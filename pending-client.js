/* Datos para continuar una verificación en esta pestaña. Sesión de pestaña con caducidad de 15 minutos. */
(function(scope){
  'use strict';
  const key='banhvi-client-pending',ttl=15*60*1000;
  let memory=null,timer;
  try{scope.localStorage.removeItem(key);}catch{}
  function clear(){memory=null;scope.clearTimeout(timer);try{scope.sessionStorage.removeItem(key);}catch{}}
  function read(slug){
    let item=memory;
    try{item=JSON.parse(scope.sessionStorage.getItem(key)||'null')||memory;}catch{clear();return null;}
    if(!item)return null;
    const age=Date.now()-item.createdAt;
    if(!Number.isFinite(age)||age<0||age>=ttl||item.slug!==slug||typeof item.email!=='string'||typeof item.cedula!=='string'||typeof item.caseNumber!=='string'){
      clear();return null;
    }
    scope.clearTimeout(timer);timer=scope.setTimeout(clear,ttl-age);
    return item;
  }
  function save(value,slug){
    clear();memory={email:value.email,cedula:value.cedula,caseNumber:value.caseNumber,consent:value.consent===true,policyVersion:value.policyVersion,slug,createdAt:Date.now()};
    try{scope.sessionStorage.setItem(key,JSON.stringify(memory));}catch{}
    timer=scope.setTimeout(clear,ttl);
  }
  scope.BonoPending=Object.freeze({read,save,clear,ttl});
})(window);
