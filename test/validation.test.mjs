import {test} from 'node:test';import assert from 'node:assert/strict';import {validateAnalysis} from '../netlify/functions/analyses.mjs';
const sections=Object.fromEntries(['Equipment','Process','People','Materials','Environment','Management'].map(k=>[k,{notes:'',causes:[{cause:'a',subcause:'b'}]}]));const good={effect:'Test',analysisDate:'',sections};
test('accepts a cause and effect diagram',()=>assert.equal(validateAnalysis(good),true));
test('rejects forged owner and malformed causes',()=>{assert.equal(validateAnalysis({...good,owner_id:'other'}),false);assert.equal(validateAnalysis({...good,sections:{...sections,People:{notes:'',causes:[{cause:{},subcause:''}]}}}),false)});
