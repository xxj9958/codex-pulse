'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const dir=path.join(process.env.CODEX_HOME||path.join(os.homedir(),'.codex'),'skills','codex-pulse');
const src=path.join(__dirname,'skills','codex-pulse');
if(fs.existsSync(dir)&&!fs.existsSync(path.join(dir,'.pulse-install')))throw Error('Destination exists. No changes made.');
fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(path.join(dir,'.pulse-install'),'1.0.0');
for(const f of ['SKILL.md','Launch.cmd','meter.cjs','index.html','app.js','style.css','server.cjs','cost.js'])fs.copyFileSync(path.join(src,f),path.join(dir,f));
console.log('Codex Pulse installed. Restart Codex to discover the skill.');
