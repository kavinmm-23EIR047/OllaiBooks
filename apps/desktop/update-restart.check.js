const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createUpdateRestartScheduler } = require('./update-restart');

function fixture() {
  let nextTimer = 0;
  let restarts = 0;
  const timers = new Map();
  const schedules = [];
  const scheduler = createUpdateRestartScheduler({
    now: () => 1000,
    setTimer: (callback, delay) => {
      assert.equal(delay, 3000);
      const id = ++nextTimer;
      timers.set(id, callback);
      return id;
    },
    clearTimer: (id) => timers.delete(id),
    onSchedule: (time) => schedules.push(time),
    restart: () => { restarts++; },
  });
  return {
    scheduler, timers, schedules,
    restarts: () => restarts,
    fire: () => {
      const [id, callback] = timers.entries().next().value;
      timers.delete(id);
      callback();
    },
  };
}

test('restarts once after a download when the POS is ready', () => {
  const f = fixture();
  f.scheduler.setDownloaded(true);
  assert.equal(f.timers.size, 0);
  f.scheduler.setReady(true);
  f.scheduler.setReady(true);
  assert.deepEqual(f.schedules, [4000]);
  f.fire();
  f.scheduler.setReady(true);
  assert.equal(f.restarts(), 1);
  assert.equal(f.timers.size, 0);
});

test('cancels while billing and reschedules when ready again', () => {
  const f = fixture();
  f.scheduler.setReady(true);
  f.scheduler.setDownloaded(true);
  f.scheduler.setReady(false);
  assert.equal(f.timers.size, 0);
  assert.deepEqual(f.schedules, [4000, undefined]);
  f.scheduler.setReady(true);
  f.fire();
  assert.equal(f.restarts(), 1);
});

test('deferring or stopping prevents automatic restart', () => {
  for (const action of ['defer', 'stop']) {
    const f = fixture();
    f.scheduler.setReady(true);
    f.scheduler.setDownloaded(true);
    f.scheduler[action]();
    f.scheduler.setReady(false);
    f.scheduler.setReady(true);
    assert.equal(f.timers.size, 0);
    assert.equal(f.restarts(), 0);
  }
});
