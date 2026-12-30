import assert from 'node:assert/strict';
import test from 'node:test';
import { create, dt, sites, tick, toggle } from './ironwake/game.js';
function live(hard=false,duo=false){const s=create(hard,duo);toggle(s);return s;}
test('ironwake: either forward station can be cleared first and expands the north route',()=>{
 const s=live();assert.equal(s.sites[0].active,true);assert.equal(s.sites[1].active,true);assert.equal(s.sites[2].active,false);
 for(const index of [2,3]){const c=s.cells[index];s.vehicles[0].x=c.x;s.vehicles[0].z=c.z;tick(s);}
 assert.equal(s.total,2);assert.equal(s.sites[1].secured,true);assert.equal(s.sites[2].active,true);assert.ok(s.range>7.5);
});
test('ironwake: all six cells close the quota while the beacon retains a shield',()=>{
 const s=live();for(const c of s.cells){s.vehicles[0].x=c.x;s.vehicles[0].z=c.z;tick(s);assert.ok(s.hp>0);}
 assert.equal(s.total,6);assert.equal(s.status,'won');assert.deepEqual(s.sites.map(x=>x.count),[2,2,2]);
});
test('ironwake: a forward ram hits, damages twice and pushes the target off its line',()=>{
 const s=live(),v=s.vehicles[0],d=s.raiders[0];v.x=-11.1;v.z=-2.8;v.a=Math.PI/2;d.x=-9;d.z=-2.8;d.hp=3;
 tick(s,[{x:1,ram:true}]);assert.equal(d.hp,1);assert.ok(d.knock>0);assert.ok(d.vx>0);assert.ok(v.ramCD>2);
});
test('ironwake: firing, pulse scarcity, two crew and restart are bounded',()=>{
 const s=live(false,true);assert.equal(s.vehicles.length,2);const d=s.raiders[0];d.x=-1.65;d.z=4;d.hp=3;
 tick(s,[{fire:true,pulse:true},{x:1,fire:true}]);assert.equal(s.pulses,1);assert.ok(d.stun>2);const hp=d.hp;
 for(let i=0;i<180;i++)tick(s,[{fire:true},{fire:true}]);assert.ok(d.hp<hp);toggle(s);const frozen=structuredClone(s);tick(s,[{x:1,fire:true}]);assert.deepEqual(s,frozen);
});
test('ironwake: signal damage can exhaust the beacon; hard mode has less time and armor',()=>{
 const s=live(),d=s.raiders[0];s.raiders=[d];d.x=0;d.z=4.6;d.attack=.01;
 s.spawnClock=999;s.towerCD=999;for(let i=0;i<1500&&s.hp>0;i++)tick(s,[{}]);assert.equal(s.hp,0);assert.equal(s.status,'lost');
 const hard=live(true);assert.equal(hard.left,70);assert.equal(hard.hp,4);hard.spawnClock=0;hard.towerCD=999;for(let i=0;i<dt*0+315;i++)tick(hard,[{}]);assert.ok(hard.raiders.some(e=>e.max===3));
});
