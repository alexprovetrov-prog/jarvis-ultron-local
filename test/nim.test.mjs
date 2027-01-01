import test from 'node:test';
import assert from 'node:assert/strict';
import {askNim,nimRequest,NIM_ENDPOINT} from '../src/nim.mjs';
const model='meta/llama-3.3-70b-instruct';
test('NIM dry-run and missing key never contact network',async()=>{
 let calls=0;const f=async()=>{calls++;throw Error('should not call');};
 await assert.rejects(()=>askNim({model,prompt:'test',env:{}},f),/не разрешён/);
 await assert.rejects(()=>askNim({model,prompt:'test',allowExternal:true,env:{}},f),/NVIDIA_API_KEY/);
 assert.equal(calls,0);
});
test('NIM uses fixed endpoint and env key only with explicit consent',async()=>{
 let call;
 const f=async(url,opts)=>{call={url,opts};return {ok:true,json:async()=>({choices:[{message:{content:'ответ'}}]})};};
 assert.equal(await askNim({model,prompt:'тест',allowExternal:true,env:{NVIDIA_API_KEY:'test-only'}},f),'ответ');
 assert.equal(call.url,NIM_ENDPOINT);assert.equal(call.opts.headers.Authorization,'Bearer test-only');
 assert.equal(call.opts.redirect,'error');assert.equal(JSON.parse(call.opts.body).model,model);
});
test('NIM errors do not expose keys or provider response bodies',async()=>{
 await assert.rejects(()=>askNim({model,prompt:'test',allowExternal:true,env:{NVIDIA_API_KEY:'secret'}},async()=>({ok:false,status:429})),e=>e.message==='NVIDIA NIM: HTTP 429');
 await assert.rejects(()=>askNim({model,prompt:'test',allowExternal:true,env:{NVIDIA_API_KEY:'secret'}},async()=>{throw Error('secret')}),e=>!e.message.includes('secret'));
 assert.throws(()=>nimRequest('https://evil.test','test'));
});
