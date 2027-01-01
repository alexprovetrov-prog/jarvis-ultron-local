import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import {homedir} from 'node:os';
import {join,dirname} from 'node:path';
import {randomUUID} from 'node:crypto';

export const providers = Object.freeze({
  local:{label:'Ollama · локально',mode:'local'},
  gemini:{label:'Gemini',mode:'handoff',url:'https://gemini.google.com/',hint:'Скопируйте запрос в Gemini. Gemini CLI — отдельная программа.'},
  opencode:{label:'OpenCode',mode:'handoff',url:'https://opencode.ai/',hint:'Скопируйте запрос в OpenCode. Модель и разрешения настраиваются отдельно.'},
  chatgpt:{label:'ChatGPT',mode:'handoff',url:'https://chatgpt.com/',hint:'Скопируйте запрос в ChatGPT. Подписка и API не подключаются автоматически.'},
  meta:{label:'Meta AI',mode:'handoff',url:'https://www.meta.ai/',hint:'Скопируйте запрос в Meta AI. Доступность зависит от региона и аккаунта.'},
  alice:{label:'Алиса',mode:'handoff',url:'https://alice.yandex.ru/',hint:'Скопируйте запрос в Алису. Автоматического доступа к истории нет.'}
});
export function validateTask(input) {
  if(!input || typeof input!=='object') throw Error('Нужен объект задачи');
  const provider=String(input.provider||'local');
  if(!Object.hasOwn(providers,provider)) throw Error('Неизвестный исполнитель');
  const prompt=String(input.prompt||'').trim();
  if(!prompt || prompt.length>12000) throw Error('Запрос должен содержать 1–12000 символов');
  return {provider,prompt};
}
export function newTask(input) {
  const v=validateTask(input);
  return {id:randomUUID(),...v,status:'prepared',createdAt:new Date().toISOString(),result:''};
}
export function handoff(task) {
  const {provider,prompt}=validateTask(task);
  const p=providers[provider];
  return {provider,mode:p.mode,url:p.url||null,text:prompt,hint:p.hint||'Запрос будет обработан локальной моделью.'};
}
export function dataFile() {
  return process.env.JARVIS_DATA_FILE || join(homedir(),'.jarvis-ultron-studio','tasks.json');
}
export async function readTasks(path=dataFile()) {
  try {
    const data=JSON.parse(await readFile(path,'utf8'));
    if(!Array.isArray(data)) throw Error('Некорректный файл задач');
    return data;
  } catch(e) {if(e.code==='ENOENT')return [];throw e;}
}
export async function writeTasks(tasks,path=dataFile()) {
  await mkdir(dirname(path),{recursive:true,mode:0o700});
  const tmp=path+'.'+randomUUID()+'.tmp';
  await writeFile(tmp,JSON.stringify(tasks,null,2)+'\n',{mode:0o600,flag:'wx'});
  await rename(tmp,path);
}
export const LOCAL_URL='http://127.0.0.1:11434';
export function localModels(tags) {
  if(!Array.isArray(tags?.models))return [];
  return tags.models.filter(m=>typeof m.name==='string' && !/cloud|remote/i.test(m.name) && !m.remote_model && !m.remote_host).map(m=>m.name);
}
export async function models(fetcher=fetch) {
  const r=await fetcher(LOCAL_URL+'/api/tags',{signal:AbortSignal.timeout(3000),redirect:'error'});
  if(!r.ok)throw Error('Ollama недоступна: HTTP '+r.status);
  return localModels(await r.json());
}
export async function askLocal(model,prompt,fetcher=fetch) {
  validateTask({provider:'local',prompt});
  const available=await models(fetcher);
  if(!available.includes(model))throw Error('Выберите установленную локальную модель');
  const r=await fetcher(LOCAL_URL+'/api/chat',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(180000),
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({model,stream:false,messages:[{role:'user',content:prompt}]})
  });
  if(!r.ok)throw Error('Ошибка Ollama: HTTP '+r.status);
  const data=await r.json();
  if(typeof data.message?.content!=='string')throw Error('Некорректный ответ Ollama');
  return data.message.content;
}
