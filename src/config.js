"use strict";

// ── Canvas ──
const canvas = document.getElementById("game");
const LOGICAL_WIDTH = 320;
const LOGICAL_HEIGHT = 272;
const RENDER_SCALE = 2;

canvas.width = LOGICAL_WIDTH * RENDER_SCALE;
canvas.height = LOGICAL_HEIGHT * RENDER_SCALE;

const ctx = canvas.getContext("2d");
ctx.imageSmoothingEnabled = false;
ctx.textBaseline = "top";
ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);

// ── Dimensions ──
const WIDTH = LOGICAL_WIDTH;
const HEIGHT = LOGICAL_HEIGHT;
const FLOOR_TOP = 20;
const FLOOR_BOTTOM = HEIGHT - 16;
const FLOOR_LEFT = 12;
const FLOOR_RIGHT = WIDTH - 12;
const TAU = Math.PI * 2;
const SAVE_KEY = "cartridge-knight-best";

// ── Palette ──
const COLORS = {
  night: "#08111f",
  sky: "#142744",
  floorA: "#16314b",
  floorB: "#10263d",
  trim: "#f1b85b",
  trimDark: "#a15d2b",
  wall: "#2a4d6d",
  white: "#fff4d2",
  red: "#e54b4b",
  gold: "#f1b85b",
  cyan: "#67d1df",
  blue: "#4f7dd7",
  green: "#8ecf5a",
  magenta: "#d57de3",
  shadow: "#09111d",
  heart: "#ff6f7c"
};

// ── DOM HUD elements ──
const hud = {
  score: document.getElementById("score"),
  wave: document.getElementById("wave"),
  lives: document.getElementById("lives"),
  shield: document.getElementById("shield"),
  best: document.getElementById("best")
};

// ── Shared mutable globals ──
let lastTime = 0;
let blinkTimer = 0;
let screenShake = 0;
let flashTimer = 0;
let slowMo = 0;
let freezeTimer = 0;

// ── Background stars ──
function createStars(count) {
  const items = [];
  for (let index = 0; index < count; index += 1) {
    items.push({
      x: Math.random() * WIDTH,
      y: Math.random() * HEIGHT,
      speed: 6 + Math.random() * 10,
      size: Math.random() > 0.55 ? 2 : 1
    });
  }
  return items;
}

const stars = createStars(52);
