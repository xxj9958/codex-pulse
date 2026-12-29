'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawn}=require('node:child_process');
const {createMeter}=require('./meter.cjs');
const port=46187,host='127.0.0.1:'+port,url='http://'+host;
function openWindow(){
  const edge=[process.env['ProgramFiles(x86)'],process.env.ProgramFiles,process.env.LOCALAPPDATA].filter(Boolean)
    .map(dir=>path.join(dir,'Microsoft','Edge','Application','msedge.exe')).find(p=>fs.existsSync(p));
  if(!edge){
    const browser=spawn('explorer.exe',[url],{detached:true,stdio:'ignore'});
    browser.unref();return;
  }
  const pos=process.argv.find(a=>/^--position=-?\d+,-?\d+$/.test(a));
  const args=['--app='+url,'--window-size=404,842','--no-first-run'];
  if(pos)args.push(pos.replace('--position','--window-position'));
  const win=spawn(edge,args,{detached:true,stdio:'ignore'});win.unref();
}
function server(home) {
  const meter=createMeter(home);
  let last=Date.now(),stamp=0,data;
  const assets={'/':['index.html','text/html'],'/app.js':['app.js','text/javascript'],'/style.css':['style.css','text/css'],'/cost.js':['cost.js','text/javascript']};
  const app=http.createServer((req,res)=>{
    const h=req.headers;
    function end(code,body=''){res.statusCode=code;res.end(body)}
    if(req.method!=='GET'||h.host!==host||(h.origin&&h.origin!==url)||(h['sec-fetch-site']&& !['none','same-origin'].includes(h['sec-fetch-site'])))return end(403);
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'");
    res.setHeader('Cross-Origin-Resource-Policy','same-origin');
    try{
      if(req.url==='/ping')return end(200,'codex-pulse-v1');
      if(req.url==='/data'){
        if(h['x-codex-pulse']!=='1')return end(403);
        last=Date.now();
        if(last-stamp>1200){data=JSON.stringify(meter());stamp=last}
        res.setHeader('Content-Type','application/json; charset=utf-8');
        return end(200,data);
      }
      if(!Object.hasOwn(assets,req.url))return end(404);
      const [f,type]=assets[req.url];
      res.setHeader('Content-Type',type+'; charset=utf-8');
      end(200,fs.readFileSync(path.join(__dirname,f)));
    }catch{end(500,'Unavailable')}
  });
  const timer=setInterval(()=>{if(Date.now()-last>180000)app.close()},15000);
  timer.unref();app.on('close',()=>clearInterval(timer));
  return app;
}
if(require.main===module){
  const home=process.env.CODEX_HOME||path.join(os.homedir(),'.codex');
  const show=()=>{console.log(url);if(process.argv.includes('--open'))openWindow()};
  const app=server(home);
  app.on('error',async e=>{
    if(e.code==='EADDRINUSE'){
      try{const r=await fetch(url+'/ping',{redirect:'error',signal:AbortSignal.timeout(1500)});
        if(await r.text()==='codex-pulse-v1')return show();
      }catch{}
    }
    console.error('Pulse could not start:',e.code);process.exitCode=1;
  });
  app.listen(port,'127.0.0.1',show);
}
module.exports={server,port};
