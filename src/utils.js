"use strict";

// ── Math helpers ──
function randomRange(min, max) {
  return min + Math.random() * (max - min);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function distanceSquared(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

function normalize(x, y) {
  const length = Math.hypot(x, y) || 1;
  return { x: x / length, y: y / length };
}

function angleFromVector(x, y) {
  return Math.atan2(y, x);
}

// ── Blink helper ──
function isBlinkingVisible(freq, threshold) {
  if (threshold === undefined) { threshold = -0.1; }
  return Math.sin(blinkTimer * freq) > threshold;
}

// ── Pixel drawing primitives ──
function drawPixelRect(x, y, width, height, color, offsetX, offsetY) {
  ctx.fillStyle = color;
  ctx.fillRect(
    Math.round(x + (offsetX || 0)),
    Math.round(y + (offsetY || 0)),
    width,
    height
  );
}

function drawUiText(text, x, y, size, color, align) {
  if (align === undefined) { align = "left"; }
  ctx.textAlign = align;
  ctx.font = "bold " + size + "px \"Microsoft YaHei\", \"PingFang SC\", \"Noto Sans SC\", \"Trebuchet MS\", sans-serif";
  ctx.fillStyle = COLORS.shadow;
  ctx.fillText(text, Math.round(x) + 1, Math.round(y) + 1);
  ctx.fillStyle = color;
  ctx.fillText(text, Math.round(x), Math.round(y));
}
