#!/usr/bin/env node
import {createServer} from './src/server.mjs';
import {readTasks,models,providers} from './src/core.mjs';
import {readFile} from 'node:fs/promises';
import {askNim,nimRequest,NIM_ENDPOINT} from './src/nim.mjs';
import {quote} from './src/pricing.mjs';
import {askGemini,geminiArgs} from './src/gemini.mjs';
import {askOpenCode,opencodeArgs} from './src/opencode.mjs';
const cmd=process.argv[2]||'serve';
if(cmd==='serve'){
 const port=Number(process.env.PORT||3210);
 if(!Number.isInteger(port)||port<1024||port>65535)throw Error('PORT должен быть 1024–65535');
 const server=createServer({port});
 server.on('error',e=>{console.error(e.message);process.exitCode=1;});
 server.listen(port,'127.0.0.1',()=>console.log('Jarvis / Ultron: http://127.0.0.1:'+port+' (Ctrl+C для остановки)'));
} else if(cmd==='status'){
 let local=[];try{local=await models();}catch{}
 console.log(JSON.stringify({localModels:local,providers:Object.keys(providers),tasks:(await readTasks()).length},null,2));
} else if(cmd==='nim'){
 const args=process.argv.slice(3);
 const arg=name=>{const i=args.indexOf(name);return i<0?undefined:args[i+1];};
 const model=arg('--model')||process.env.NVIDIA_MODEL;
 const file=arg('--prompt-file');
 if(!file||!model)throw Error('Нужны --model provider/model и --prompt-file PATH');
 const prompt=await readFile(file,'utf8');
 nimRequest(model,prompt);
 if(!args.includes('--allow-external')){
   console.log(JSON.stringify({mode:'dry-run',endpoint:NIM_ENDPOINT,model,characters:prompt.trim().length,network:false},null,2));
 } else {
   console.log(await askNim({model,prompt,allowExternal:true}));
 }
} else if(cmd==='gemini'){
 const args=process.argv.slice(3);
 const i=args.indexOf('--prompt-file'),file=i<0?undefined:args[i+1];
 if(!file)throw Error('Нужен --prompt-file PATH');
 const prompt=await readFile(file,'utf8');
 geminiArgs(prompt);
 if(!args.includes('--allow-run'))console.log(JSON.stringify({mode:'dry-run',processStarted:false},null,2));
 else console.log(await askGemini({prompt,allowRun:true}));
} else if(cmd==='opencode'){
 const args=process.argv.slice(3);
 const arg=name=>{const i=args.indexOf(name);return i<0?undefined:args[i+1];};
 const model=arg('--model'),file=arg('--prompt-file');
 if(!model||!file)throw Error('Нужны --model provider/model и --prompt-file PATH');
 const prompt=await readFile(file,'utf8');
 opencodeArgs(model,prompt);
 if(!args.includes('--allow-run'))console.log(JSON.stringify({mode:'dry-run',model,processStarted:false},null,2));
 else console.log(await askOpenCode({model,prompt,allowRun:true}));
} else if(cmd==='quote'){
 const args=process.argv.slice(3);
 const keys={'--connections':'connections','--per-connection':'setupPerConnection','--onboarding':'onboarding','--monthly':'supportMonthly'};
 const input={};
 for(let i=0;i<args.length;i+=2){
   const key=keys[args[i]],raw=args[i+1];
   if(!key||!raw||!/^\d+$/.test(raw))throw Error('Некорректные параметры quote');
   input[key]=Number(raw);
 }
 console.log(JSON.stringify(quote(input),null,2));
} else if(cmd==='help'||cmd==='--help'){
 console.log('node cli.mjs serve | status | help | nim --model provider/model --prompt-file PATH [--allow-external] | gemini --prompt-file PATH [--allow-run] | opencode --model provider/model --prompt-file PATH [--allow-run] | quote [--connections N] [--per-connection RUB] [--onboarding RUB] [--monthly RUB]');
} else {console.error('Неизвестная команда. Используйте help.');process.exitCode=1;}
