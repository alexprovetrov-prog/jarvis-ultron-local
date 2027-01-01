export const defaults=Object.freeze({connections:0,setupPerConnection:990,onboarding:0,supportMonthly:0});
export const limits=Object.freeze({connections:20,setupPerConnection:100000,onboarding:100000,supportMonthly:100000});
export function quote(input={}){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Нужны параметры расчёта');
 const values={};
 for(const key of Object.keys(defaults)){
  const v=input[key]??defaults[key];
  if(!Number.isSafeInteger(v)||v<0||v>limits[key])throw Error('Некорректное значение: '+key);
  values[key]=v;
 }
 const oneTime=values.connections*values.setupPerConnection+values.onboarding;
 return {...values,oneTime,firstMonth:oneTime+values.supportMonthly,monthly:values.supportMonthly,
   firstYear:oneTime+12*values.supportMonthly,currency:'RUB',status:'hypothesis',payment:false,
   externalApiCosts:'excluded'};
}
