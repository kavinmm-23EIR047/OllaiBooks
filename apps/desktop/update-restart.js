/** Schedules a downloaded update once the POS reports that restarting is safe. */
function createUpdateRestartScheduler({
  restart,
  onSchedule,
  delayMs = 3000,
  now = Date.now,
  setTimer = setTimeout,
  clearTimer = clearTimeout,
}) {
  let downloaded = false;
  let ready = false;
  let deferred = false;
  let timer = null;

  function cancel() {
    if (timer === null) return;
    clearTimer(timer);
    timer = null;
    onSchedule(undefined);
  }

  function schedule() {
    if (!downloaded || !ready || deferred) {
      cancel();
      return;
    }
    if (timer !== null) return;
    const restartAt = now() + delayMs;
    timer = setTimer(() => {
      timer = null;
      if (downloaded && ready && !deferred) {
        downloaded = false;
        restart();
      }
    }, delayMs);
    onSchedule(restartAt);
  }

  return {
    setDownloaded(value) { downloaded = Boolean(value); schedule(); },
    setReady(value) { ready = Boolean(value); schedule(); },
    defer() { deferred = true; cancel(); },
    stop() { downloaded = false; cancel(); },
  };
}

module.exports = { createUpdateRestartScheduler };
