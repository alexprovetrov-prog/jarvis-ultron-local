import {spawn} from 'node:child_process';
import {validateTask} from './core.mjs';

export function geminiArgs(prompt) {
  const {prompt:content}=validateTask({provider:'local',prompt});
  return ['--approval-mode','default','--output-format','json','--prompt',content];
}
export function parseGeminiOutput(output) {
  let data;
  try {data=JSON.parse(output);} catch {throw Error('Gemini CLI вернул некорректный JSON');}
  if(data.error || typeof data.response!=='string' || !data.response.trim())throw Error('Gemini CLI не вернул ответ');
  return data.response;
}
export async function askGemini({prompt,allowRun=false},spawnFn=spawn) {
  const args=geminiArgs(prompt);
  if(!allowRun)throw Error('Запуск Gemini CLI не разрешён');
  return await new Promise((resolve,reject)=>{
    let child;
    try {child=spawnFn('gemini',args,{shell:false,stdio:['ignore','pipe','ignore']});}
    catch {reject(Error('Не удалось запустить Gemini CLI'));return;}
    let output='',done=false;
    const finish=(err,value)=>{if(done)return;done=true;clearTimeout(timer);if(err)reject(err);else resolve(value);};
    const timer=setTimeout(()=>{child.kill();finish(Error('Превышено время ожидания Gemini CLI'));},180000);
    child.stdout.setEncoding('utf8');
    child.stdout.on('data',chunk=>{
      output+=chunk;
      if(output.length>2000000){child.kill();finish(Error('Слишком большой ответ Gemini CLI'));}
    });
    child.on('error',()=>finish(Error('Gemini CLI не найден или не запущен')));
    child.on('close',code=>{
      if(code!==0){finish(Error('Gemini CLI завершился с ошибкой'));return;}
      try{finish(null,parseGeminiOutput(output));}catch(e){finish(e);}
    });
  });
}
