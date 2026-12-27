import {test} from 'node:test';
import assert from 'node:assert/strict';
import {studioDefaults,damp,motionHeading} from '../apps/web/studio-cursor.js';
import {normalizeConfig} from '../packages/core/index.js';
test('studio opens with the large puppy while retaining valid legacy pack format',()=>{
  assert.equal(studioDefaults.petId,'dog');
  assert.equal(normalizeConfig(studioDefaults).size,108);
});
test('damping is frame-rate independent and cannot overshoot',()=>{
  const full=damp(0,100,32);const half=damp(damp(0,100,16),100,16);
  assert.ok(Math.abs(full-half)<1e-9);assert.ok(full>0&&full<100);
});
test('heading preserves direction at rest and faces across pointer movement',()=>{
  assert.equal(motionHeading(0,0,1.2),1.2);
  assert.equal(motionHeading(200,0),Math.PI/2);
  assert.equal(motionHeading(-200,0),-Math.PI/2);
});
