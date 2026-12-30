import test from 'node:test';
import assert from 'node:assert/strict';
import {create,start,step,shootPanel,vulnerability} from './glasswake/game.js';
test('routes rotate and break independently to expose a different armored guard',()=>{
 const s=create();start(s);assert.equal(vulnerability(s),0);
 assert.equal(shootPanel(s,0),true);assert.equal(vulnerability(s),1);assert.equal(s.panels[0].angle,1);
 assert.equal(shootPanel(s,0,true),true);assert.equal(s.panels[0].integrity,1);
 assert.equal(shootPanel(s,0,true),true);assert.equal(s.panels[0].integrity,0);assert.equal(vulnerability(s),2);
 assert.equal(shootPanel(s,0),false);
});
test('only the exposed target takes hits and three waves end in victory',()=>{
 const s=create();s.player.x=300;start(s);step(s,{fire:true},.01);assert.equal(s.targets[0].hp,1);assert.equal(s.targets[1].hp,2);
 step(s,{fire:true},.3);assert.equal(s.targets[0].alive,false);assert.equal(s.score,1);
 for(let guard=0;guard<30&&s.status==='running';guard++){const alive=s.targets.filter(t=>t.alive);if(!alive.length)break;const t=alive[0];s.route=0;for(const e of alive)e.attack=999;while(t.alive)step(s,{fire:true},.3)}
 assert.equal(s.status,'won');assert.equal(s.wave,3);assert.equal(s.score,9);
});
test('movement evades a telegraphed attack and pause freezes all state',()=>{
 const s=create();start(s);s.player.x=600;step(s,{},2.1);assert.equal(s.hp,84);step(s,{x:-1},.5);assert.ok(s.player.x<600);
 s.status='paused';const copy=structuredClone(s);step(s,{fire:true,x:1},10);assert.deepEqual(s,copy);
});
