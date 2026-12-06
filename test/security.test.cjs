const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
test('scripts locales con SRI y CSP sin ejecución remota ni eval',()=>{
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 assert.match(html,/script-src 'self';/);assert.match(html,/object-src 'none';/);
 assert.doesNotMatch(html,/script-src[^;]*(?:unsafe-inline|unsafe-eval)/);
 for(const m of html.matchAll(/<script\b([^>]*)>/g)){
  const src=/src="([^"]+)"/.exec(m[1])?.[1];assert.ok(src,'no inline scripts');
  assert.ok(!/^(?:https?:)?\/\//.test(src),'no remote scripts');
  const integrity=/integrity="([^"]+)"/.exec(m[1])?.[1];
  const data=fs.readFileSync(path.join(root,src.split('?')[0]));
  assert.equal(integrity,'sha384-'+crypto.createHash('sha384').update(data).digest('base64'),src);
 }
 assert.doesNotMatch(html,/wa\.me|whatsapp-float/);
 const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
 assert.doesNotMatch(app,/localStorage\.(getItem|setItem)\(['"]banhvi-client-pending/);
 assert.match(app,/window\.top!==window\.self/);
});
function pending(){
 const local=new Map([['banhvi-client-pending','old PII']]),session=new Map(),timers=new Map();let time=10000;
 const storage=map=>({getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)});
 const scope={localStorage:storage(local),sessionStorage:storage(session),setTimeout:(fn,ms)=>{timers.set(1,{fn,ms});return 1;},clearTimeout:id=>timers.delete(id)};
 vm.runInNewContext(fs.readFileSync(path.join(root,'pending-client.js'),'utf8'),{window:scope,Date:{now:()=>time},Number,Object,JSON});
 return{api:scope.BonoPending,local,session,timers,setTime:v=>time=v};
}
test('datos pendientes: migración, aislamiento de empresa, caducidad y limpieza',()=>{
 const f=pending();assert.equal(f.local.size,0);
 const value={email:'test@example.test',cedula:'000000000',caseNumber:'000001',consent:true,policyVersion:'v1',extra:'not stored'};
 f.api.save(value,'company');assert.equal(f.api.read('company').email,value.email);
 assert.equal(f.api.read('company').extra,undefined);assert.equal(f.api.read('other'),null);assert.equal(f.session.size,0);
 f.api.save(value,'company');f.setTime(10000+f.api.ttl);assert.equal(f.api.read('company'),null);assert.equal(f.session.size,0);
 f.api.save(value,'company');f.timers.get(1).fn();assert.equal(f.session.size,0);
 f.session.set('banhvi-client-pending','{bad json');assert.equal(f.api.read('company'),null);
 f.api.save(value,'company');f.api.clear();assert.equal(f.api.read('company'),null);
});
