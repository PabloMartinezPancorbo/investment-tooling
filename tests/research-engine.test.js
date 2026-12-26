const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../src/research-engine.js');
test('seeded simulations reproduce exactly',()=>{assert.deepEqual(E.simulate({paths:30}),E.simulate({paths:30}));});
test('zero volatility and zero costs match compound growth',()=>{const r=E.simulate({initial:100,monthly:0,years:10,mean:.07,vol:0,fee:0,inflation:0,paths:2});assert.ok(Math.abs(r.bands[10][2]-100*1.07**10)<1e-8);});
test('inflation converts nominal to real value',()=>{const r=E.simulate({initial:100,monthly:0,years:1,mean:0,vol:0,fee:0,inflation:.02,paths:2});assert.ok(Math.abs(r.bands[1][2]-100/1.02)<1e-8);});
test('portfolio variance includes covariance',()=>{const r=E.portfolio([.5,.5],[.08,.04],[[.04,0],[0,.01]]);assert.ok(Math.abs(r.mean-.06)<1e-10);assert.ok(Math.abs(r.vol-Math.sqrt(.0125))<1e-10);});
test('frontier includes both endpoints',()=>{const f=E.frontier([.08,.04],[[.04,0],[0,.01]],10);assert.deepEqual(f[0].weights,[0,1]);assert.deepEqual(f[10].weights,[1,0]);});
test('invalid inputs rejected',()=>{assert.throws(()=>E.simulate({paths:0}));assert.throws(()=>E.portfolio([.2,.2],[0,0],[[0,0],[0,0]]));});
