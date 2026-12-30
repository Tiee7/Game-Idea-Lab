import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, start, togglePause, setMode, shoot, reload, step, status } from './quiet-meridian/game.js';

const aimAt = (s, target) => { s.player.yaw = Math.atan2(target.x - s.player.x, target.z - s.player.z); };

test('a pylon shot chooses the short pulse or long cover with distinct rifle costs', () => {
  let s=createGame();start(s);aimAt(s,s.pylons[0]);setMode(s,'short');assert.equal(shoot(s),true);assert.equal(s.jam,2.7);assert.equal(s.weaponLock,.18);
  s=createGame();start(s);aimAt(s,s.pylons[1]);setMode(s,'long');assert.equal(shoot(s),true);assert.equal(s.jam,8.2);assert.equal(s.weaponLock,2.25);
  assert.equal(s.ammo,11);
});

test('pylons have a cooldown and cannot be used as unlimited cover', () => {
  const s=createGame();start(s);aimAt(s,s.pylons[0]);shoot(s);const ammo=s.ammo;step(s,{},4.2);assert.equal(s.pylons[0].ready,4.2);assert.equal(s.ammo,ammo);
  assert.equal(shoot(s),true);assert.equal(s.ammo,ammo-1);
});

test('scouts take two aligned shots and stop attacking when disabled', () => {
  const s=createGame();start(s);const e=s.enemies[0];aimAt(s,e);assert.equal(shoot(s),true);assert.equal(e.hp,1);assert.equal(shoot(s),true);assert.equal(e.alive,false);assert.equal(s.kills,1);
});

test('long jam suppresses scheduled convoy damage while the rifle cools', () => {
  const s=createGame();start(s);s.convoy.integrity=50;aimAt(s,s.pylons[0]);setMode(s,'long');shoot(s);s.enemies[0].attack=0;step(s,{},1);assert.equal(s.convoy.integrity,50);assert.ok(s.weaponLock>0);step(s,{},3);assert.equal(s.convoy.integrity,50);assert.ok(s.convoy.progress>0);
});

test('reload restores a magazine after the timer and blocks firing during the change', () => {
  const s=createGame();start(s);const e=s.enemies[0];aimAt(s,e);shoot(s);assert.equal(s.ammo,11);assert.equal(reload(s),true);assert.equal(shoot(s),false);step(s,{},1.2);assert.equal(s.ammo,12);assert.equal(s.reload,0);
});

test('movement and aim remain forward-facing controls and pause freezes the route', () => {
  const s=createGame();start(s);step(s,{forward:1,turn:.1},1);assert.ok(s.player.z>0);assert.ok(s.player.yaw>0);togglePause(s);const progress=s.convoy.progress;step(s,{forward:1},4);assert.equal(s.convoy.progress,progress);togglePause(s);step(s,{},.5);assert.ok(s.convoy.progress>progress);
});

test('the convoy wins at extraction and loses if integrity reaches zero first', () => {
  let s=createGame();start(s);step(s,{},61);assert.equal(status(s).state,'won');
  s=createGame();start(s);s.convoy.integrity=5;s.enemies[0].attack=0;step(s,{},.1);assert.equal(status(s).state,'lost');
});
