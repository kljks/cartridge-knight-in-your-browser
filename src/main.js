"use strict";

// ═══════════════════════════════════════════
// Game loop
// ═══════════════════════════════════════════

function loop(timestamp) {
  var safeTimestamp = timestamp || performance.now();
  var dt = Math.min(0.033, (safeTimestamp - lastTime) / 1000 || 0);
  lastTime = safeTimestamp;
  update(dt);
  render();
  window.requestAnimationFrame(loop);
}

// ═══════════════════════════════════════════
// Bootstrap
// ═══════════════════════════════════════════

updateHud();
syncDebugApi();
if (debugApi) {
  window.__cartridgeKnightDebug = debugApi;
}
window.requestAnimationFrame(loop);
