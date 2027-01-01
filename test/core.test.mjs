import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {providers,validateTask,newTask,handoff,readTasks,writeTasks,localModels,askLocal} from '../src/core.mjs';
import {allowedHost,validOrigin} from '../src/server.mjs';
test('validate known providers and limits',()=>{
 assert.equal(Object.keys(providers).length,6);
 assert.throws(()=>validateTask({provider:'__proto__',prompt:'x'}));
 assert.throws(()=>validateTask({prompt:' '}));
 assert.throws(()=>validateTask({prompt:'x'.repeat(12001)}));
});
test('handoff stays manual and preserves text',()=>{
 const t=newTask({provider:'gemini',prompt:' Проверить КП '});
 assert.equal(t.status,'prepared');assert.equal(handoff(t).mode,'handoff');
 assert.equal(handoff(t).text,'Проверить КП');assert.equal(handoff(t).url,'https://gemini.google.com/');
});
test('local task storage survives reload',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'jarvis-test-'));const file=join(dir,'tasks.json');
 try {assert.deepEqual(await readTasks(file),[]);const t=newTask({prompt:'Тест'});await writeTasks([t],file);assert.deepEqual(await readTasks(file),[t]);}
 finally{await rm(dir,{recursive:true,force:true});}
});
test('reject remote-looking models and uninstalled names',async()=>{
 assert.deepEqual(localModels({models:[{name:'qwen3:8b'},{name:'x:cloud'},{name:'x',remote_host:'https://example.com'}]}),['qwen3:8b']);
 const fetcher=async()=>({ok:true,json:async()=>({models:[{name:'qwen3:8b'}]})});
 await assert.rejects(()=>askLocal('unknown','hello',fetcher),/локальную модель/);
});
test('local inference sends only to loopback',async()=>{
 const calls=[];const f=async(url,opts)=>{calls.push([url,opts]);return {ok:true,json:async()=>url.endsWith('/tags')?{models:[{name:'qwen3:8b'}]}:{message:{content:'готово'}}};};
 assert.equal(await askLocal('qwen3:8b','Привет',f),'готово');
 assert.ok(calls.every(([url])=>url.startsWith('http://127.0.0.1:11434/')));
 assert.equal(JSON.parse(calls[1][1].body).messages[0].content,'Привет');
});
test('host and origin allow only local browser',()=>{
 assert.equal(allowedHost('127.0.0.1:3210',3210),true);
 assert.equal(allowedHost('attacker.test:3210',3210),false);
 assert.equal(validOrigin('https://attacker.test','127.0.0.1:3210'),false);
 assert.equal(validOrigin('http://localhost:3210','localhost:3210'),true);
});
