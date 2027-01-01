import {quote,defaults} from '/pricing.mjs';
const $=id=>document.getElementById(id);
let token='',providers={},localModels=[];
function el(tag,text,cls) {const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
async function api(path,data) {
 const opts=data===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json','X-Jarvis-Token':token},body:JSON.stringify(data)};
 const r=await fetch(path,opts),v=await r.json();
 if(!r.ok)throw Error(v.error||'Ошибка');return v;
}
function notice(s){$('notice').textContent=s;}
async function copy(s){
 if(navigator.clipboard){try{await navigator.clipboard.writeText(s);return;}catch{}}
 const t=el('textarea');t.value=s;document.body.append(t);t.select();
 const ok=document.execCommand('copy');t.remove();if(!ok)throw Error('Не удалось скопировать');
}
function button(label,fn){
 const b=el('button',label);b.type='button';b.addEventListener('click',async()=>{
  b.disabled=true;try{await fn();}catch(e){notice(e.message);}finally{b.disabled=false;}
 });return b;
}
async function render(){
 const {tasks}=await api('/api/tasks');const box=$('tasks');box.replaceChildren();
 if(!tasks.length){box.append(el('p','Пока нет задач.'));return;}
 for(const t of tasks){
  const card=el('article',undefined,'task');card.append(el('h3',providers[t.provider]?.label||t.provider),el('p',t.status==='completed'?'Результат сохранён':'Подготовлено · '+new Date(t.createdAt).toLocaleString('ru-RU')),el('pre',t.prompt));
  card.append(button('Скопировать запрос',async()=>{await copy(t.prompt);notice('Запрос скопирован.');}));
  const p=providers[t.provider];
  if(p?.url){const a=el('a','Открыть '+p.label);a.href=p.url;a.target='_blank';a.rel='noopener noreferrer';card.append(a,el('p',p.hint));}
  if(t.provider==='local'&&t.status!=='completed'){
   card.append(button('Выполнить локально',async()=>{
    if(!$('model').value)throw Error('Сначала установите локальную модель Ollama');
    notice('Локальная модель обрабатывает запрос…');await api('/api/ask',{id:t.id,model:$('model').value});notice('Результат сохранён.');await render();
   }));
  }
  if(t.result)card.append(el('pre',t.result));
  if(t.provider!=='local'&&t.status!=='completed'){
   const input=el('textarea');input.placeholder='Вставьте полученный ответ';card.append(input,button('Сохранить ответ',async()=>{
    if(!input.value.trim())throw Error('Вставьте ответ');await api('/api/result',{id:t.id,result:input.value});notice('Ответ сохранён.');await render();
   }));
  }
  box.append(card);
 }
}
async function init(){
 const s=await api('/api/session');token=s.token;providers=s.providers;
 for(const [id,p] of Object.entries(providers)){const o=el('option',p.label);o.value=id;$('provider').append(o);}
 const m=await api('/api/models');localModels=m.models;
 for(const name of m.models){const o=el('option',name);o.value=name;$('model').append(o);}
 $('modelStatus').textContent=m.error|| (m.models.length?'Доступные установленные модели':'Установленных локальных моделей не найдено.');
 await render();
}
$('create').addEventListener('submit',async e=>{
 e.preventDefault();try{await api('/api/tasks',{provider:$('provider').value,prompt:$('prompt').value});$('prompt').value='';notice('Задача сохранена локально.');await render();}catch(err){notice(err.message);}
});
init().catch(e=>notice(e.message));

function updateQuote(){
 const form=$('quote');
 if(!form.checkValidity())throw Error('Проверьте значения тарифа');
 const data=Object.fromEntries(Object.keys(defaults).map(k=>[k,$(k).valueAsNumber]));
 const q=quote(data),format=n=>n.toLocaleString('ru-RU')+' ₽';
 $('quoteResult').textContent=['Разово: '+format(q.oneTime),'Первый месяц: '+format(q.firstMonth),'Со второго месяца: '+format(q.monthly),'Первый год: '+format(q.firstYear),'Гипотеза. Внешние API не включены. Оплата не проведена.'].join('\n');
}
$('quote').addEventListener('submit',e=>{e.preventDefault();try{updateQuote();}catch(e){$('quoteResult').textContent=e.message;}});
$('copyQuote').addEventListener('click',async()=>{try{updateQuote();await copy($('quoteResult').textContent);notice('Предварительный расчёт скопирован.');}catch(e){notice(e.message);}});
updateQuote();
