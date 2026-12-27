const { test } = require('node:test');
const assert = require('node:assert/strict');
const { advance, windowBounds, equalBounds } = require('../motion.cjs');
const area = { x:0, y:0, width:1920, height:1080 };
const run = (prev, x, y, time, displayId=1, extended={}) => advance(prev, { cursor:{x,y}, area, time, displayId, ...extended });
test('native cursor remains an exact DIP point; overlay is placed beyond the gap', () => {
  const state = run(null, 400, 250, 100);
  assert.deepEqual(state.cursor,{x:400,y:250});
  assert.equal(state.bounds.x,420);
  assert.equal(state.bounds.width,144);
});
test('overlay flips to left rather than escaping monitor bounds', () => {
  const result = windowBounds({x:1915,y:1077},area,144,1);
  assert.equal(result.side,-1);
  assert.ok(result.x + result.width <= 1920);
  assert.ok(result.y + result.height <= 1080);
  assert.ok(result.x >= 0 && result.y >= 0);
});
test('supports negative monitor coordinates, mixed scale-independent DIPs', () => {
  const result = windowBounds({x:-1880,y:45},{x:-1920,y:0,width:1920,height:1080},144);
  assert.equal(result.x,-1860);
  assert.ok(result.y >= 0);
});
test('monitor change resets lag rather than crossing screens', () => {
  const before = run(null, 900,300,0);
  const next = run(before,-400,200,16,2,{area:{x:-1000,y:0,width:1000,height:900}});
  assert.equal(next.vx,0);
  assert.equal(next.bounds.x,-380);
});
test('velocity selects walking and resting; mouse coordinate never smoothed', () => {
  let state = run(null,200,200,0);
  state = run(state,206,200,16);
  assert.equal(state.state,'move');
  assert.equal(state.cursor.x,206);
  state = run(state,206,200,1600);
  assert.equal(state.state,'rest');
});
test('very fast movements trigger a finite reaction', () => {
  let state=run(null,200,200,0);
  state=run(state,400,200,20);
  assert.equal(state.state,'shake');
  state=run(state,400,200,700);
  assert.equal(state.state,'idle');
});
test('reduced motion removes animated tracking lag', () => {
  let state=run(null,200,200,0,1,{reduced:true});
  state=run(state,400,200,16,1,{reduced:true});
  assert.equal(state.state,'rest');
  assert.equal(state.bounds.x,420);
});
test('equal bounds compares coordinates and dimensions', () => {
  assert.equal(equalBounds({x:1,y:1,width:10,height:10},{x:1,y:1,width:10,height:10}),true);
  assert.equal(equalBounds({x:1,y:1,width:10,height:10},{x:1,y:1,width:11,height:10}),false);
  assert.ok(!equalBounds(null,{x:1,y:1,width:10,height:10}));
});
