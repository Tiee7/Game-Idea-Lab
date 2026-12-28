import {test} from 'node:test';
import assert from 'node:assert/strict';
import {create,commit,extend,districts,boost,total,safe,budget} from './ash/game.js';
const orders=[
 [[24,17,10],[3,9,8],[11,12]],
 [[30,23,16],[9,2,1],['+',32,25,18,11,12],[22]],
 [[30,29,23],[16,9,8],[32,33,25],[18,11,12]],
 [[31,24,25],[26,19,12],[5,4,23],['+',22,21,15,8,27]],
 [[37,30,23],[16,9,2],[1,10,11],[4,5,22],[21,18,25],[26,27]],
 [[37,30,29],[22,15,16],[9,2,1],['+',0,3,4,5,6],[39],[32,33]],
 [[37,36,35],[28,21,14],[7,0,39],[32,25,18],[11,12,33],[34]],
 [[37,30,23],[16,9,2],[1,0,10],['+',11,4,5,6,13],[20],[15,14,36],[35,39,40],[41]]
];
test('ash: every district can be evacuated using only public actions',()=>{
 assert.equal(districts.length,orders.length);
 for(const [i,route] of orders.entries()){
  const s=create(i);
  for(const batch of route) {
   for(const id of batch) assert(id==='+'?boost(s):extend(s,id));
   assert(commit(s));
  }
  assert.equal(s.status,'won');
  assert.equal(total(s),safe(s));
  assert(!commit(s)); assert(!boost(s));
 }
});
test('ash: no ghost rails, overdrive incurs debt and a missed deadline ends the district',()=>{
 const s=create();
 assert(!extend(s,3));assert(!extend(s,31));assert(!commit(s));
 assert(boost(s));assert.equal(budget(s),5);
 for(const tile of [30,29,28])assert(extend(s,tile));
 assert(!extend(s,30));assert(commit(s));
 assert.equal(budget(s),1); assert(!boost(s));
 assert(extend(s,21));assert(!extend(s,22));assert(commit(s));
 assert(extend(s,14));commit(s);assert.equal(s.status,'lost');
});
