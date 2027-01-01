import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {randomBytes} from 'node:crypto';
import {providers,newTask,handoff,readTasks,writeTasks,models,askLocal} from './core.mjs';
const files={'/':['../public/index.html','text/html; charset=utf-8'],'/app.js':['../public/app.js','text/javascript; charset=utf-8'],'/style.css':['../public/style.css','text/css; charset=utf-8'],'/pricing.mjs':['./pricing.mjs','text/javascript; charset=utf-8']};
export function allowedHost(host,port) {
  return host==='127.0.0.1:'+port || host==='localhost:'+port;
}
export function validOrigin(origin,host) {return origin==='http://'+host;}
async function body(req) {
  let s='';
  for await(const chunk of req){s+=chunk;if(Buffer.byteLength(s)>16000)throw Error('Слишком большой запрос');}
  return JSON.parse(s||'{}');
}
export function createServer({port=3210,dataPath}={}) {
  const token=randomBytes(32).toString('hex');
  // Serialize local writes to avoid losing simultaneous task updates.
  let lock=Promise.resolve();
  const mutate=fn=>{const p=lock.then(fn);lock=p.catch(()=>{});return p;};
  return http.createServer(async(req,res)=>{
    const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"};
    const json=(status,obj)=>{res.writeHead(status,{...headers,'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(obj));};
    if(!allowedHost(req.headers.host,port))return json(403,{error:'Недопустимый Host'});
    const path=new URL(req.url,'http://'+req.headers.host).pathname;
    try {
      if(req.method==='GET' && files[path]){
        const [file,type]=files[path];
        const data=await readFile(fileURLToPath(new URL(file,import.meta.url)));
        res.writeHead(200,{...headers,'Content-Type':type});return res.end(data);
      }
      if(req.method==='GET' && path==='/api/session')return json(200,{token,providers});
      if(req.method==='GET' && path==='/api/tasks')return json(200,{tasks:await readTasks(dataPath)});
      if(req.method==='GET' && path==='/api/models') {
        try{return json(200,{models:await models()});}catch{return json(200,{models:[],error:'Ollama не запущена или недоступна'});}
      }
      if(req.method!=='POST')return json(404,{error:'Не найдено'});
      if(!validOrigin(req.headers.origin,req.headers.host)||req.headers['x-jarvis-token']!==token||!req.headers['content-type']?.startsWith('application/json'))return json(403,{error:'Запрос отклонён'});
      const input=await body(req);
      if(path==='/api/tasks'){
        const task=newTask(input);
        await mutate(async()=>{const ts=await readTasks(dataPath);ts.unshift(task);await writeTasks(ts,dataPath);});
        return json(201,{task,handoff:handoff(task)});
      }
      if(path==='/api/result'){
        if(typeof input.result!=='string'||input.result.length>12000)throw Error('Некорректный результат');
        const task=await mutate(async()=>{
          const ts=await readTasks(dataPath);const t=ts.find(x=>x.id===input.id);
          if(!t)throw Error('Задача не найдена');
          t.result=input.result;t.status='completed';t.completedAt=new Date().toISOString();await writeTasks(ts,dataPath);return t;
        });
        return json(200,{task});
      }
      if(path==='/api/ask'){
        const task=(await readTasks(dataPath)).find(x=>x.id===input.id);
        if(!task||task.provider!=='local')throw Error('Нужна локальная задача');
        if(task.status==='completed')return json(200,{task});
        const result=await askLocal(input.model,task.prompt);
        const updated=await mutate(async()=>{
          const ts=await readTasks(dataPath);const t=ts.find(x=>x.id===input.id);
          if(!t)throw Error('Задача не найдена');
          t.result=result;t.status='completed';t.completedAt=new Date().toISOString();await writeTasks(ts,dataPath);return t;
        });
        return json(200,{task:updated});
      }
      return json(404,{error:'Не найдено'});
    } catch(e){return json(400,{error:e.message||'Ошибка'});}
  });
}
