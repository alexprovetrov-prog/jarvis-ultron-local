import {validateTask} from './core.mjs';
export const NIM_ENDPOINT='https://integrate.api.nvidia.com/v1/chat/completions';
export function nimRequest(model,prompt) {
  if(typeof model!=='string'||!/^[a-zA-Z0-9][a-zA-Z0-9_.-]*\/[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(model)||model.length>160)
    throw Error('Укажите идентификатор модели provider/model');
  const {prompt:content}=validateTask({provider:'local',prompt});
  return {model,messages:[{role:'user',content}],stream:false,max_tokens:512};
}
// No network call unless the caller explicitly opts in. Never include the key in errors or output.
export async function askNim({model,prompt,allowExternal=false,env=process.env},fetcher=fetch) {
  const payload=nimRequest(model,prompt);
  if(!allowExternal)throw Error('Внешний запрос не разрешён');
  if(!env.NVIDIA_API_KEY)throw Error('Не задан NVIDIA_API_KEY');
  let response;
  try {
    response=await fetcher(NIM_ENDPOINT,{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(120000),
      headers:{'Content-Type':'application/json',Authorization:'Bearer '+env.NVIDIA_API_KEY},
      body:JSON.stringify(payload)
    });
  } catch {throw Error('NVIDIA NIM: ошибка соединения');}
  if(!response.ok)throw Error('NVIDIA NIM: HTTP '+response.status);
  let data;
  try {data=await response.json();}catch{throw Error('NVIDIA NIM: некорректный JSON');}
  const content=data?.choices?.[0]?.message?.content;
  if(typeof content!=='string')throw Error('NVIDIA NIM: некорректный ответ');
  return content;
}
