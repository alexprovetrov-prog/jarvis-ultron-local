import test from 'node:test';
import assert from 'node:assert/strict';
import {geminiArgs,parseGeminiOutput,askGemini} from '../src/gemini.mjs';
test('Gemini uses default approval and JSON',()=>{
 assert.deepEqual(geminiArgs(' Привет '),['--approval-mode','default','--output-format','json','--prompt','Привет']);
 assert.throws(()=>geminiArgs(' '));
});
test('Gemini response parsing rejects failures',()=>{
 assert.equal(parseGeminiOutput('{"response":"Привет"}'),'Привет');
 assert.throws(()=>parseGeminiOutput('{"error":{},"response":"x"}'));
 assert.throws(()=>parseGeminiOutput('not json'));
});
test('Gemini never launches without consent',async()=>{
 let calls=0;
 await assert.rejects(()=>askGemini({prompt:'x'},()=>{calls++;}),/не разрешён/);
 assert.equal(calls,0);
});
