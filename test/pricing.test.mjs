import test from 'node:test';
import assert from 'node:assert/strict';
import {quote} from '../src/pricing.mjs';
test('free tier: zero, no charge or provider costs',()=>{
 const q=quote();assert.equal(q.firstYear,0);assert.equal(q.payment,false);assert.equal(q.externalApiCosts,'excluded');
});
test('three one-time connections plus onboarding and support',()=>{
 const q=quote({connections:3,setupPerConnection:990,onboarding:1990,supportMonthly:490});
 assert.equal(q.oneTime,4960);assert.equal(q.firstMonth,5450);assert.equal(q.monthly,490);assert.equal(q.firstYear,10840);
});
test('invalid negative, fractional or out-of-bounds values rejected',()=>{
 for(const values of [{connections:-1},{connections:21},{setupPerConnection:1.5},{supportMonthly:100001},{onboarding:'490'}])
  assert.throws(()=>quote(values));
});
