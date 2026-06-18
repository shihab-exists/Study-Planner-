/**
 * Background Timer Web Worker
 *
 * Runs a setInterval in a separate thread so the browser does NOT
 * throttle it when the tab is backgrounded or the phone is locked.
 * Posts a tick message every 1s and a 'complete' message when time is up.
 */

export function createTimerWorker() {
  const code = `
    let endTime = null;
    let interval = null;

    function tick() {
      if (endTime === null) return;
      const remaining = Math.round((endTime - Date.now()) / 1000);
      if (remaining <= 0) {
        clearInterval(interval);
        interval = null;
        self.postMessage({ type: 'complete' });
      } else {
        self.postMessage({ type: 'tick', remaining });
      }
    }

    self.onmessage = function(e) {
      const msg = e.data;
      if (msg.type === 'start') {
        // Clear any existing interval
        if (interval) clearInterval(interval);
        endTime = msg.endTime;
        interval = setInterval(tick, 1000);
      } else if (msg.type === 'stop') {
        if (interval) clearInterval(interval);
        interval = null;
        endTime = null;
      }
    };
  `;

  const blob = new Blob([code], { type: 'application/javascript' });
  const url = URL.createObjectURL(blob);
  const worker = new Worker(url);

  // Clean up blob URL after worker is created
  URL.revokeObjectURL(url);

  return worker;
}
