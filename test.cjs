'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {usage,createMeter,merge}=require('./skills/codex-pulse/meter.cjs');
const C=require('./skills/codex-pulse/cost.js');
const {server,port}=require('./skills/codex-pulse/server.cjs');
function fixture(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pulse-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  fs.mkdirSync(path.join(dir,'sessions'));
  const f=path.join(dir,'sessions','rollout.jsonl');
  fs.writeFileSync(path.join(dir,'config.toml'),'model = "gpt-6.3-astra"\nmodel_provider = "evai"\n[plugins."alpha@test"]\nenabled = true\n[mcp_servers.x]\nenabled = false\n[mcp_servers.x.env]\nAPI_KEY="never-leak"');
  const row=(type,payload)=>JSON.stringify({timestamp:'2026-12-29T12:00:00Z',type,payload})+'\n';
  fs.writeFileSync(f,row('session_meta',{id:'session1',model_provider:'evai',cwd:'never-leak'})+row('turn_context',{model:'gpt-6.3-astra'})+row('event_msg',{type:'user_message',message:'never-leak'}));
  const event=total=>row('event_msg',{type:'token_count',info:{total_token_usage:{total_tokens:total},last_token_usage:{input_tokens:100,cached_input_tokens:90,output_tokens:10,total_tokens:110}}});
  return {dir,f,event,scan:createMeter(dir)};
}
test('cache and reasoning billed once',()=>{
 const row={...usage({input_tokens:100,cached_input_tokens:70,cache_write_input_tokens:10,output_tokens:12,reasoning_output_tokens:4,total_tokens:112}),provider:'evai',model:'gpt-6.3-astra'};
 const s=C.sum([row],C.defaults);
 assert.deepEqual(s.counters,[20,70,10,12]);
 assert.ok(Math.abs(s.dollars-0.000768)<1e-10);
 assert.equal(usage({...{input_tokens:100,cache_write_input_tokens:10,total_tokens:110}}).normal,100);
});
test('rates are model and provider specific',()=>{
 const row={...usage({input_tokens:100}),provider:'unknown',model:'gpt-6.3-astra'};
 assert.equal(C.sum([row],C.defaults).missing,1);
 assert.equal(C.sum([row],{'unknown · gpt-6.3-astra':[1,0,0,1]}).dollars,.0001);
 assert.equal(C.valid([1,2,-1,0]),false);
});
test('partial writes, duplicate events, rotation, no prompt or secret in payload',t=>{
 const {scan,f,event}=fixture(t);const a=event(250);
 fs.appendFileSync(f,a.slice(0,45));assert.equal(scan().sessions[0].rows.length,0);
 fs.appendFileSync(f,a.slice(45)+a+event(360));const data=scan();
 assert.equal(data.sessions[0].rows.length,2);assert.equal(data.sessions[0].untracked,140);
 assert.equal(scan().sessions[0].rows.length,2);assert.doesNotMatch(JSON.stringify(data),/never-leak/);
 assert.equal(data.inventory.mcp[0].enabled,false);assert.equal(data.inventory.plugins.length,1);
 fs.writeFileSync(f,'');assert.equal(scan().sessions.length,0);
});
test('merges multiple logs of one session while preserving equal request sizes',()=>{
 const r=n=>({time:n,all:{total:n},item:{total:10}});
 const result=merge([{id:'x',rows:[r(10),r(20)],active:1},{id:'x',rows:[r(20),r(30)],active:2}]);
 assert.equal(result[0].rows.length,3);
});
test('server accepts only local requests, without config values',async t=>{
 const {dir}=fixture(t);const app=server(dir);
 await new Promise((ok,fail)=>app.once('error',fail).listen(0,'127.0.0.1',ok));
 t.after(()=>app.close());
 const request=(url,headers={})=>new Promise((ok,fail)=>require('http').get({
   hostname:'127.0.0.1',port:app.address().port,path:url,headers:{host:'127.0.0.1:'+port,...headers}
 },r=>{let body='';r.on('data',d=>body+=d);r.on('end',()=>ok([r.statusCode,body]))}).on('error',fail));
 assert.equal((await request('/data'))[0],403);
 assert.equal((await request('/data',{'x-codex-pulse':1,origin:'https://example.com'}))[0],403);
 assert.equal((await request('/data',{host:'evil.example'}))[0],403);
 const [code,body]=await request('/data',{'x-codex-pulse':1});
 assert.equal(code,200);assert.doesNotMatch(body,/never-leak/);
 assert.equal((await request('/config.toml'))[0],404);
});
