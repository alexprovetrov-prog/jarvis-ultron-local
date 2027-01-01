import test from 'node:test';
import assert from 'node:assert/strict';
import {opencodeArgs,parseOpenCodeOutput,askOpenCode} from '../src/opencode.mjs';
test('OpenCode arguments contain a literal prompt, not shell code',()=>{
 const a=opencodeArgs('ollama/qwen3:8b','$(touch nope)');
 assert.deepEqual(a,['run','--format','json','--agent','plan','--model','ollama/qwen3:8b','--','$(touch nope)']);
 assert.throws(()=>opencodeArgs('bad; command','x'));
});
test('OpenCode parses only text events',()=>{
 assert.equal(parseOpenCodeOutput('{"type":"step_start"}\\n{"type":"text","part":{"text":"Привет"}}\\n{"type":"text","part":{"text":"!"}}'),'Привет!');
 assert.throws(()=>parseOpenCodeOutput('{"type":"error"}'));
 assert.throws(()=>parseOpenCodeOutput('not json'));
});
test('OpenCode is not started without explicit consent',async()=>{
 let calls=0;
 await assert.rejects(()=>askOpenCode({model:'ollama/qwen3:8b',prompt:'x'},()=>{calls++;}),/не разрешён/);
 assert.equal(calls,0);
});
