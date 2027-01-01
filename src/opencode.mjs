import {spawn} from 'node:child_process';
import {validateTask} from './core.mjs';

export function opencodeArgs(model,prompt) {
  if(typeof model!=='string' || model.length>180 || !/^[a-zA-Z0-9][a-zA-Z0-9_.-]*\/[a-zA-Z0-9][a-zA-Z0-9_.:/-]*$/.test(model))
    throw Error('Укажите модель OpenCode в формате provider/model');
  const {prompt:content}=validateTask({provider:'local',prompt});
  return ['run','--format','json','--agent','plan','--model',model,'--',content];
}

export function parseOpenCodeOutput(output) {
  let result='';
  for(const line of output.split('\n')) {
    if(!line.trim())continue;
    let event;
    try {event=JSON.parse(line);} catch {throw Error('OpenCode вернул некорректный JSON');}
    if(event.type==='error')throw Error('OpenCode сообщил об ошибке');
    if(event.type==='text' && typeof event.part?.text==='string')result+=event.part.text;
  }
  if(!result.trim())throw Error('OpenCode не вернул текст');
  return result;
}

// Only invoked after explicit consent. No shell interpolation or credential extraction.
export async function askOpenCode({model,prompt,allowRun=false},spawnFn=spawn) {
  const args=opencodeArgs(model,prompt);
  if(!allowRun)throw Error('Запуск OpenCode не разрешён');
  return await new Promise((resolve,reject)=>{
    let child;
    try {child=spawnFn('opencode',args,{shell:false,stdio:['ignore','pipe','ignore']});}
    catch {reject(Error('Не удалось запустить OpenCode'));return;}
    let output='',done=false;
    const finish=(err,value)=>{
      if(done)return;done=true;clearTimeout(timer);
      if(err)reject(err);else resolve(value);
    };
    const timer=setTimeout(()=>{child.kill();finish(Error('Превышено время ожидания OpenCode'));},180000);
    child.stdout.setEncoding('utf8');
    child.stdout.on('data',chunk=>{
      output+=chunk;
      if(output.length>2000000){child.kill();finish(Error('Слишком большой ответ OpenCode'));}
    });
    child.on('error',()=>finish(Error('OpenCode не найден или не запущен')));
    child.on('close',code=>{
      if(code!==0){finish(Error('OpenCode завершился с ошибкой'));return;}
      try{finish(null,parseOpenCodeOutput(output));}catch(e){finish(e);}
    });
  });
}
