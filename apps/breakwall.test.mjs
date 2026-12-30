import assert from 'node:assert/strict';
import test from 'node:test';
import {aimed,create,segmentHitsPanel,shoot,start,step,toggle} from './breakwall/game.js';
const run=(s,n,input={})=>{for(let i=0;i<n*100;i++)step(s,input,.01)};
test('intact cover blocks both shots and guard fire; two hits breach it',()=>{
 const s=create();start(s);s.player={x:0,z:-8,angle:0,hp:100};
 assert.equal(segmentHitsPanel(s.player,s.enemies[2],s.panels[1]),true);
 assert.equal(aimed(s),null);s.player.angle=Math.atan2(0-0,0-(-8));
 assert.equal(shoot(s).type,'panel-hit');assert.equal(s.panels[1].broken,false);
 run(s,.32);
 assert.equal(shoot(s).type,'panel-broken');assert.equal(s.panels[1].broken,true);
 assert.ok(aimed(s));
});
test('break exposes a firing lane, while repositioning avoids return fire',()=>{
 const s=create();start(s);s.player={x:0,z:-8,angle:0,hp:100};s.panels[1].broken=true;
 run(s,3);assert.ok(s.player.hp<100);
 const safe=create();start(safe);safe.player={x:0,z:-8,angle:0,hp:100};safe.enemies[0].alive=false;safe.enemies[1].alive=false;safe.panels[1].broken=true;safe.panels[2].broken=true;
 run(safe,2,{side:1});assert.equal(safe.player.hp,100);
});
test('three guards take two hits each; pause freezes the run and victory replays',()=>{
 const s=create();start(s);for(const e of s.enemies){s.player.x=e.x;s.player.z=e.z-2;s.player.angle=0;shoot(s);run(s,.32);shoot(s);run(s,.32)}
 assert.equal(s.status,'won');toggle(s);assert.equal(s.status,'won');
 const paused=create();start(paused);toggle(paused);const before=structuredClone(paused);run(paused,4,{side:1,fire:true});assert.deepEqual(paused,before);
});
