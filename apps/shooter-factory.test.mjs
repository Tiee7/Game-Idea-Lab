import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, act, tick, normalizeConfig, status } from './shooter-factory/engine.js';

const cfg = (overrides={}) => ({seed:4,enemyCount:1,waves:1,duration:15,goalCount:1,...overrides});

test('normalizes the shared 14-field wrapper config deterministically',()=>{
  const raw={slug:'x',title:'X',perspective:'tps',mechanic:'wind',objective:'extract',world:'ice',palette:{sky:'#123',ground:'#456',accent:'#789',hazard:'#abc'},seed:88,enemyCount:3,waves:2,duration:30,goalCount:4,tradeoff:'A tradeoff',gene_refs:['gene.fps']};
  assert.deepEqual(normalizeConfig(raw),raw);
  assert.deepEqual(createGame(raw),createGame(raw));
});

test('six mechanics change player state or the tactical scene',()=>{
  let s=createGame(cfg({mechanic:'echo'}));act(s,'special');assert.ok(s.echoUntil>0);
  s=createGame(cfg({mechanic:'phase'}));act(s,'special');assert.equal(s.player.phase,true);
  s=createGame(cfg({mechanic:'wind'}));const old=s.wind;act(s,'special');assert.equal(s.wind,-old);assert.equal(s.windDirection,-1);tick(s,.01);assert.equal(s.windDirection,-1);
  s=createGame(cfg({mechanic:'pressure'}));s.player.pressure=60;act(s,'special');assert.equal(s.player.pressure,0);assert.ok(s.events.at(-1).includes('VENT'));
  s=createGame(cfg({mechanic:'cover'}));act(s,'special');assert.equal(s.player.hidden,true);const before=s.player.health;s.enemies[0].attack=-1;tick(s,.01);assert.equal(s.player.health,before-8);
  s=createGame(cfg({mechanic:'salvage'}));s.pickups[0].taken=false;s.player.ammo=1;s.player.health=70;act(s,'special');assert.equal(s.pickups[0].taken,true);assert.equal(s.player.ammo,4);assert.equal(s.player.health,82);
});

test('clear objective advances through waves then ends in victory',()=>{
  const s=createGame(cfg({objective:'clear',waves:2}));s.player.ammo=0;s.enemies[0].alive=false;tick(s,.01);assert.equal(s.wave,2);assert.equal(s.enemies.length,1);assert.equal(s.player.ammo,12);s.enemies[0].alive=false;tick(s,.01);assert.equal(status(s).won,true);
});
test('survive objective wins at its timer',()=>{const s=createGame(cfg({objective:'survive',duration:15}));tick(s,15);assert.equal(s.reason,'SURVIVED');});
test('protect objective loses to asset damage and wins if defended',()=>{let s=createGame(cfg({objective:'protect'}));s.enemies[0].attack=-1;s.objectiveHp=3;tick(s,.01);assert.equal(s.reason,'ASSET LOST');s=createGame(cfg({objective:'protect'}));tick(s,15);assert.equal(s.reason,'ASSET SECURE');});
test('collect objective requires securing the goal count',()=>{const s=createGame(cfg({objective:'collect'}));s.player.x=s.pickups[0].x;s.player.z=s.pickups[0].z;tick(s,.01);assert.equal(s.reason,'SUPPLIES SECURED');});
test('extract objective opens a gate and requires reaching it',()=>{const s=createGame(cfg({objective:'extract'}));s.time=11;s.enemies[0].alive=false;tick(s,.01);assert.equal(s.extracted,true);s.player.x=.9;tick(s,.01);assert.equal(s.reason,'EXTRACTED');});
test('all objectives accept both perspective modes without changing deterministic rules',()=>{
  for(const perspective of ['fps','tps']) for(const objective of ['clear','survive','protect','collect','extract']) {
    const s=createGame(cfg({perspective,objective}));assert.equal(s.config.perspective,perspective);assert.equal(s.config.objective,objective);
    act(s,'reload');assert.equal(s.player.ammo,12);
    if(objective==='survive')tick(s,15);
    if(objective==='collect'){s.player.x=s.pickups[0].x;s.player.z=s.pickups[0].z;tick(s,.01);assert.equal(s.won,true);}
    if(objective==='extract'){s.time=11;s.enemies[0].alive=false;tick(s,.01);s.player.x=.9;tick(s,.01);assert.equal(s.won,true);}
  }
});
