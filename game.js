"use strict";

const canvas = document.getElementById("game");
const LOGICAL_WIDTH = 256;
const LOGICAL_HEIGHT = 240;
const RENDER_SCALE = 2;

canvas.width = LOGICAL_WIDTH * RENDER_SCALE;
canvas.height = LOGICAL_HEIGHT * RENDER_SCALE;

const ctx = canvas.getContext("2d");
ctx.imageSmoothingEnabled = false;
ctx.textBaseline = "top";
ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);

const hud = {
  score: document.getElementById("score"),
  wave: document.getElementById("wave"),
  lives: document.getElementById("lives"),
  shield: document.getElementById("shield"),
  best: document.getElementById("best")
};

const WIDTH = LOGICAL_WIDTH;
const HEIGHT = LOGICAL_HEIGHT;
const FLOOR_TOP = 20;
const FLOOR_BOTTOM = HEIGHT - 16;
const FLOOR_LEFT = 12;
const FLOOR_RIGHT = WIDTH - 12;
const TAU = Math.PI * 2;
const SAVE_KEY = "cartridge-knight-best";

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

const input = {
  held: new Set(),
  pressed: new Set()
};

const touchButtons = Array.from(document.querySelectorAll("[data-action]"));
let audioCtx = null;
let audioMuted = false;
let lastTime = 0;
let blinkTimer = 0;
let screenShake = 0;
let flashTimer = 0;

const state = {
  mode: "title",
  score: 0,
  best: loadBestScore(),
  wave: 1,
  lives: 3,
  banner: "按开始键",
  bannerTimer: 0,
  waveRemaining: 0,
  spawnTimer: 0,
  waveBreather: 0,
  paused: false,
  gameOverCooldown: 0
};

const player = {
  x: WIDTH * 0.5,
  y: HEIGHT * 0.72,
  vx: 0,
  vy: 0,
  speed: 72,
  aimX: 0,
  aimY: -1,
  shotCooldown: 0,
  dashCooldown: 0,
  dashTimer: 0,
  invincible: 0,
  weapon: 1,
  blink: 0,
  shield: 0,
  shieldFlash: 0
};

const bullets = [];
const enemyBullets = [];
const enemies = [];
const particles = [];
const powerups = [];
const stars = createStars(36);
const debugApi = typeof window !== "undefined" && (
  window.location.protocol === "file:" ||
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1"
) ? {} : null;

function loadBestScore() {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    return raw ? Number.parseInt(raw, 10) || 0 : 0;
  } catch {
    return 0;
  }
}

function saveBestScore() {
  try {
    window.localStorage.setItem(SAVE_KEY, String(state.best));
  } catch {
    return;
  }
}

function clearInputState() {
  input.held.clear();
  input.pressed.clear();
  for (const button of touchButtons) {
    button.classList.remove("is-active");
  }
}

function clearCombatState() {
  bullets.length = 0;
  enemyBullets.length = 0;
  enemies.length = 0;
  particles.length = 0;
  powerups.length = 0;
}

function placePlayerInSafeZone() {
  player.x = WIDTH * 0.5;
  player.y = HEIGHT * 0.72;
  player.vx = 0;
  player.vy = 0;
  player.dashTimer = 0;
}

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

function resetGame() {
  clearInputState();
  state.mode = "playing";
  state.score = 0;
  state.wave = 1;
  state.lives = 3;
  state.banner = "第 1 波";
  state.bannerTimer = 1.6;
  state.waveRemaining = 0;
  state.spawnTimer = 0.8;
  state.waveBreather = 0;
  state.gameOverCooldown = 0;
  screenShake = 0;
  flashTimer = 0;

  placePlayerInSafeZone();
  player.aimX = 0;
  player.aimY = -1;
  player.shotCooldown = 0;
  player.dashCooldown = 0;
  player.dashTimer = 0;
  player.invincible = 1.2;
  player.weapon = 1;
  player.shield = 0;
  player.shieldFlash = 0;

  clearCombatState();

  setupWave(state.wave);
  updateHud();
  playJingle([392, 523, 659], 0.07, "square", 0.05);
}

function setupWave(wave) {
  state.wave = wave;
  state.banner = wave % 5 === 0 ? `首领战 ${wave}` : `第 ${wave} 波`;
  state.bannerTimer = 1.45;
  state.waveRemaining = wave % 5 === 0 ? 1 : 4 + wave * 2;
  state.spawnTimer = wave % 5 === 0 ? 1.1 : 0.7;

  if (wave > 1 && wave % 3 === 1) {
    spawnPowerup(randomRange(FLOOR_LEFT + 26, FLOOR_RIGHT - 26), randomRange(FLOOR_TOP + 38, FLOOR_BOTTOM - 28), "heart");
  }
  if (wave > 2 && wave % 4 === 0) {
    spawnPowerup(randomRange(FLOOR_LEFT + 26, FLOOR_RIGHT - 26), randomRange(FLOOR_TOP + 38, FLOOR_BOTTOM - 28), "shield");
  }

  updateHud();
}

function updateHud() {
  hud.score.textContent = String(state.score).padStart(6, "0");
  hud.wave.textContent = String(state.wave).padStart(2, "0");
  hud.lives.textContent = String(state.lives);
  hud.shield.textContent = String(player.shield);
  hud.best.textContent = String(state.best).padStart(6, "0");
}

function isHeld(action) {
  return input.held.has(action);
}

function wasPressed(action) {
  return input.pressed.has(action);
}

function pressAction(action) {
  if (!input.held.has(action)) {
    input.pressed.add(action);
  }
  input.held.add(action);
  unlockAudio();
}

function releaseAction(action) {
  input.held.delete(action);
}

function keyToAction(code) {
  switch (code) {
    case "ArrowUp":
    case "KeyW":
      return "up";
    case "ArrowDown":
    case "KeyS":
      return "down";
    case "ArrowLeft":
    case "KeyA":
      return "left";
    case "ArrowRight":
    case "KeyD":
      return "right";
    case "KeyZ":
    case "KeyJ":
      return "fire";
    case "KeyX":
    case "KeyK":
      return "dash";
    case "Enter":
    case "Space":
      return "start";
    case "Escape":
    case "KeyP":
      return "pause";
    case "KeyM":
      return "mute";
    default:
      return null;
  }
}

window.addEventListener("keydown", (event) => {
  const action = keyToAction(event.code);
  if (!action) {
    return;
  }
  event.preventDefault();
  if (action === "mute") {
    audioMuted = !audioMuted;
    return;
  }
  pressAction(action);
});

window.addEventListener("keyup", (event) => {
  const action = keyToAction(event.code);
  if (!action) {
    return;
  }
  event.preventDefault();
  releaseAction(action);
});

canvas.addEventListener("pointerdown", () => {
  if (state.mode !== "playing") {
    pressAction("start");
  }
});

canvas.addEventListener("pointerup", () => {
  releaseAction("start");
});

canvas.addEventListener("pointercancel", () => {
  releaseAction("start");
});

for (const button of touchButtons) {
  const action = button.dataset.action;
  const release = () => {
    button.classList.remove("is-active");
    releaseAction(action);
  };

  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    button.classList.add("is-active");
    pressAction(action);
    button.setPointerCapture(event.pointerId);
  });

  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", release);
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    input.held.clear();
    input.pressed.clear();
    if (state.mode === "playing") {
      state.mode = "paused";
    }
  }
});

function unlockAudio() {
  if (!audioCtx) {
    const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextCtor) {
      return;
    }
    audioCtx = new AudioContextCtor();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
}

function playTone(startFrequency, duration, type, volume, endFrequency = startFrequency) {
  if (!audioCtx || audioMuted) {
    return;
  }

  const now = audioCtx.currentTime;
  const oscillator = audioCtx.createOscillator();
  const gain = audioCtx.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(startFrequency, now);
  oscillator.frequency.linearRampToValueAtTime(endFrequency, now + duration);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  oscillator.connect(gain);
  gain.connect(audioCtx.destination);
  oscillator.start(now);
  oscillator.stop(now + duration + 0.02);
}

function playJingle(notes, stepDuration, type, volume) {
  if (!audioCtx || audioMuted) {
    return;
  }

  const now = audioCtx.currentTime;
  notes.forEach((frequency, index) => {
    const oscillator = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const startTime = now + index * stepDuration;
    const endTime = startTime + stepDuration * 0.9;

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, endTime);

    oscillator.connect(gain);
    gain.connect(audioCtx.destination);
    oscillator.start(startTime);
    oscillator.stop(endTime + 0.02);
  });
}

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

function isBlinkingVisible(freq, threshold = -0.1) {
  return Math.sin(blinkTimer * freq) > threshold;
}

function spawnParticle(x, y, color, count, force) {
  for (let index = 0; index < count; index += 1) {
    const angle = Math.random() * TAU;
    const speed = force * (0.45 + Math.random() * 0.8);
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.28 + Math.random() * 0.35,
      age: 0,
      color,
      size: Math.random() > 0.5 ? 2 : 1
    });
  }
}

function spawnPowerup(x, y, type) {
  powerups.push({
    type,
    x,
    y,
    vy: 0,
    bob: Math.random() * TAU,
    life: 8.5
  });
}

function enterGameOver() {
  state.mode = "gameover";
  state.banner = "游戏结束";
  state.bannerTimer = 0;
  state.gameOverCooldown = 0.28;
  if (state.score > state.best) {
    state.best = state.score;
    saveBestScore();
  }
  clearInputState();
  playJingle([196, 174, 146, 130], 0.12, "triangle", 0.05);
}

function enterTitleScreen() {
  state.mode = "title";
  state.banner = "按开始键";
  state.bannerTimer = 0;
  state.gameOverCooldown = 0;
  clearCombatState();
  clearInputState();
  player.shield = 0;
  player.shieldFlash = 0;
}

function maybeDropPowerup(enemy) {
  if (enemy.type === "boss") {
    spawnPowerup(enemy.x, enemy.y, "star");
    spawnPowerup(enemy.x + 10, enemy.y - 6, "shield");
    if (state.lives <= 3) {
      spawnPowerup(enemy.x - 12, enemy.y - 6, "heart");
    }
    return;
  }

  const roll = Math.random();
  if (roll < 0.08) {
    spawnPowerup(enemy.x, enemy.y, "star");
  } else if (roll < 0.13) {
    spawnPowerup(enemy.x, enemy.y, "heart");
  } else if (roll < 0.18) {
    spawnPowerup(enemy.x, enemy.y, "shield");
  }
}

function addScore(points) {
  state.score += points;
  if (state.score > state.best) {
    state.best = state.score;
    saveBestScore();
  }
  updateHud();
}

function firePlayerShots() {
  const baseAngle = angleFromVector(player.aimX, player.aimY);
  const spreads = player.weapon === 1
    ? [0]
    : player.weapon === 2
      ? [-0.15, 0.15]
      : [-0.24, 0, 0.24];

  for (const offset of spreads) {
    const angle = baseAngle + offset;
    bullets.push({
      x: player.x,
      y: player.y - 4,
      vx: Math.cos(angle) * 168,
      vy: Math.sin(angle) * 168,
      life: 1.05
    });
  }

  player.shotCooldown = player.weapon >= 3 ? 0.12 : 0.18;
  playTone(622, 0.06, "square", 0.03, 520);
}

function tryDash(moveX, moveY) {
  if (player.dashCooldown > 0 || (moveX === 0 && moveY === 0)) {
    return;
  }

  const dir = normalize(moveX, moveY);
  player.vx = dir.x * 220;
  player.vy = dir.y * 220;
  player.dashTimer = 0.18;
  player.dashCooldown = 1.15;
  player.invincible = Math.max(player.invincible, 0.28);
  spawnParticle(player.x, player.y, COLORS.cyan, 10, 36);
  playTone(240, 0.11, "triangle", 0.04, 110);
}

function hurtPlayer() {
  if (player.invincible > 0 || state.mode !== "playing") {
    return;
  }

  if (player.shield > 0) {
    player.shield -= 1;
    player.invincible = 0.95;
    player.shieldFlash = Math.max(player.shieldFlash, 0.76);
    flashTimer = Math.max(flashTimer, 0.14);
    screenShake = Math.max(screenShake, 8);
    spawnParticle(player.x, player.y, COLORS.cyan, 16, 44);
    playTone(760, 0.12, "square", 0.05, 360);
    updateHud();
    return;
  }

  state.lives -= 1;
  player.weapon = Math.max(1, player.weapon - 1);
  player.invincible = 1.4;
  player.shieldFlash = Math.max(player.shieldFlash, 1.12);
  flashTimer = 0.18;
  screenShake = Math.max(screenShake, 10);
  spawnParticle(player.x, player.y, COLORS.red, 12, 46);
  playTone(180, 0.18, "sawtooth", 0.06, 70);

  updateHud();

  if (state.lives <= 0) {
    enterGameOver();
  }
}

function spawnEnemy() {
  const bossWave = state.wave % 5 === 0;
  const side = Math.floor(Math.random() * 4);
  let x = 0;
  let y = 0;

  if (side === 0) {
    x = FLOOR_LEFT - 10;
    y = randomRange(FLOOR_TOP + 16, FLOOR_BOTTOM - 10);
  } else if (side === 1) {
    x = FLOOR_RIGHT + 10;
    y = randomRange(FLOOR_TOP + 16, FLOOR_BOTTOM - 10);
  } else if (side === 2) {
    x = randomRange(FLOOR_LEFT + 12, FLOOR_RIGHT - 12);
    y = FLOOR_TOP - 8;
  } else {
    x = randomRange(FLOOR_LEFT + 12, FLOOR_RIGHT - 12);
    y = FLOOR_BOTTOM + 8;
  }

  if (bossWave) {
    enemies.push({
      type: "boss",
      x: WIDTH * 0.5,
      y: FLOOR_TOP + 24,
      vx: 0,
      vy: 0,
      hp: 18 + state.wave * 2,
      maxHp: 18 + state.wave * 2,
      size: 15,
      score: 600,
      cooldown: 1.1,
      phase: Math.random() * TAU
    });
    return;
  }

  const roll = Math.random();
  let enemy;
  if (state.wave >= 4 && roll > 0.78) {
    enemy = {
      type: "mage",
      x,
      y,
      vx: 0,
      vy: 0,
      hp: 2 + Math.floor(state.wave / 4),
      maxHp: 2 + Math.floor(state.wave / 4),
      size: 10,
      speed: 22 + state.wave * 0.9,
      score: 80,
      cooldown: randomRange(0.8, 1.6),
      phase: Math.random() * TAU
    };
  } else if (state.wave >= 2 && roll > 0.5) {
    enemy = {
      type: "bat",
      x,
      y,
      vx: 0,
      vy: 0,
      hp: 1,
      maxHp: 1,
      size: 8,
      speed: 34 + state.wave * 1.3,
      score: 50,
      cooldown: 0,
      phase: Math.random() * TAU
    };
  } else if (state.wave >= 3 && roll > 0.3) {
    enemy = {
      type: "shell",
      x,
      y,
      vx: 0,
      vy: 0,
      hp: 3 + Math.floor(state.wave / 5),
      maxHp: 3 + Math.floor(state.wave / 5),
      size: 11,
      speed: 18 + state.wave * 0.65,
      score: 100,
      cooldown: randomRange(1.2, 2.1),
      phase: Math.random() * TAU
    };
  } else {
    enemy = {
      type: "slime",
      x,
      y,
      vx: 0,
      vy: 0,
      hp: 1 + Math.floor(state.wave / 6),
      maxHp: 1 + Math.floor(state.wave / 6),
      size: 9,
      speed: 24 + state.wave,
      score: 35,
      cooldown: 0,
      phase: Math.random() * TAU
    };
  }

  enemies.push(enemy);
}

function updateStars(dt) {
  for (const star of stars) {
    star.y += star.speed * dt;
    if (star.y > HEIGHT) {
      star.y = -2;
      star.x = Math.random() * WIDTH;
    }
  }
}

function updatePlayer(dt) {
  let moveX = 0;
  let moveY = 0;

  if (isHeld("left")) {
    moveX -= 1;
  }
  if (isHeld("right")) {
    moveX += 1;
  }
  if (isHeld("up")) {
    moveY -= 1;
  }
  if (isHeld("down")) {
    moveY += 1;
  }

  if (moveX !== 0 || moveY !== 0) {
    const dir = normalize(moveX, moveY);
    moveX = dir.x;
    moveY = dir.y;
    player.aimX = dir.x;
    player.aimY = dir.y;
  }

  if (wasPressed("dash")) {
    tryDash(moveX, moveY);
  }

  if (player.dashTimer > 0) {
    player.dashTimer -= dt;
    if (player.dashTimer <= 0) {
      player.vx *= 0.25;
      player.vy *= 0.25;
    }
  } else {
    player.vx = moveX * player.speed;
    player.vy = moveY * player.speed;
  }

  player.x = clamp(player.x + player.vx * dt, FLOOR_LEFT + 8, FLOOR_RIGHT - 8);
  player.y = clamp(player.y + player.vy * dt, FLOOR_TOP + 12, FLOOR_BOTTOM - 10);
  player.shotCooldown = Math.max(0, player.shotCooldown - dt);
  player.dashCooldown = Math.max(0, player.dashCooldown - dt);
  player.invincible = Math.max(0, player.invincible - dt);
  player.shieldFlash = Math.max(0, player.shieldFlash - dt);
  player.blink += dt * 12;

  if (isHeld("fire") && player.shotCooldown <= 0) {
    firePlayerShots();
  }
}

function updateBullets(dt) {
  for (let index = bullets.length - 1; index >= 0; index -= 1) {
    const bullet = bullets[index];
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
    bullet.life -= dt;

    if (
      bullet.life <= 0 ||
      bullet.x < FLOOR_LEFT - 8 ||
      bullet.x > FLOOR_RIGHT + 8 ||
      bullet.y < FLOOR_TOP - 8 ||
      bullet.y > FLOOR_BOTTOM + 8
    ) {
      bullets.splice(index, 1);
      continue;
    }

    for (let enemyIndex = enemies.length - 1; enemyIndex >= 0; enemyIndex -= 1) {
      const enemy = enemies[enemyIndex];
      const radius = enemy.size + 3;
      if (distanceSquared(bullet, enemy) <= radius * radius) {
        bullets.splice(index, 1);
        enemy.hp -= 1;
        spawnParticle(bullet.x, bullet.y, COLORS.white, 3, 24);
        if (enemy.type === "boss") {
          playTone(130, 0.05, "square", 0.022, 110);
          flashTimer = Math.max(flashTimer, 0.05);
        }
        if (enemy.hp <= 0) {
          addScore(enemy.score);
          screenShake = Math.max(screenShake, enemy.type === "boss" ? 14 : 6);
          spawnParticle(enemy.x, enemy.y, enemy.type === "boss" ? COLORS.magenta : COLORS.gold, enemy.type === "boss" ? 22 : 10, enemy.type === "boss" ? 58 : 34);
          maybeDropPowerup(enemy);
          enemies.splice(enemyIndex, 1);
          playTone(enemy.type === "boss" ? 82 : 240, enemy.type === "boss" ? 0.2 : 0.08, enemy.type === "boss" ? "sawtooth" : "triangle", enemy.type === "boss" ? 0.06 : 0.04, enemy.type === "boss" ? 52 : 180);
        }
        break;
      }
    }
  }
}

function updateEnemyBullets(dt) {
  for (let index = enemyBullets.length - 1; index >= 0; index -= 1) {
    const bullet = enemyBullets[index];
    if (!bullet) {
      continue;
    }
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
    bullet.life -= dt;

    if (
      bullet.life <= 0 ||
      bullet.x < FLOOR_LEFT - 8 ||
      bullet.x > FLOOR_RIGHT + 8 ||
      bullet.y < FLOOR_TOP - 8 ||
      bullet.y > FLOOR_BOTTOM + 8
    ) {
      enemyBullets.splice(index, 1);
      continue;
    }

    if (distanceSquared(bullet, player) <= 110) {
      enemyBullets.splice(index, 1);
      hurtPlayer();
      break;
    }
  }
}

function fireEnemyShot(enemy, speed, size, color) {
  const dir = normalize(player.x - enemy.x, player.y - enemy.y);
  enemyBullets.push({
    x: enemy.x,
    y: enemy.y,
    vx: dir.x * speed,
    vy: dir.y * speed,
    size,
    color,
    life: 2.8
  });
}

function updateEnemies(dt) {
  for (let index = enemies.length - 1; index >= 0; index -= 1) {
    const enemy = enemies[index];
    enemy.cooldown -= dt;
    enemy.phase += dt * 4;

    if (enemy.type === "slime") {
      const dir = normalize(player.x - enemy.x, player.y - enemy.y);
      enemy.vx = dir.x * enemy.speed;
      enemy.vy = dir.y * enemy.speed + Math.sin(enemy.phase) * 4;
    } else if (enemy.type === "bat") {
      const dir = normalize(player.x - enemy.x, player.y - enemy.y);
      enemy.vx = dir.x * enemy.speed + Math.sin(enemy.phase * 2.2) * 18;
      enemy.vy = dir.y * enemy.speed + Math.cos(enemy.phase * 2.2) * 18;
    } else if (enemy.type === "shell") {
      const dir = normalize(player.x - enemy.x, player.y - enemy.y);
      const burst = enemy.cooldown < 0.35 ? 1.95 : 1;
      enemy.vx = dir.x * enemy.speed * burst;
      enemy.vy = dir.y * enemy.speed * burst;
      if (enemy.cooldown <= 0) {
        enemy.cooldown = randomRange(1.35, 2.15);
        playTone(140, 0.05, "square", 0.018, 110);
      }
    } else if (enemy.type === "mage") {
      const dirToPlayer = normalize(player.x - enemy.x, player.y - enemy.y);
      const distance = Math.hypot(player.x - enemy.x, player.y - enemy.y);
      const desired = distance > 86 ? 1 : -0.7;
      enemy.vx = dirToPlayer.x * enemy.speed * desired + Math.cos(enemy.phase) * 8;
      enemy.vy = dirToPlayer.y * enemy.speed * desired + Math.sin(enemy.phase) * 8;
      if (enemy.cooldown <= 0) {
        enemy.cooldown = randomRange(1.1, 1.9);
        fireEnemyShot(enemy, 70 + state.wave * 2, 3, COLORS.magenta);
        playTone(300, 0.08, "square", 0.025, 190);
      }
    } else if (enemy.type === "boss") {
      const dir = normalize(player.x - enemy.x, player.y - enemy.y);
      enemy.vx = dir.x * (14 + Math.sin(enemy.phase) * 4);
      enemy.vy = dir.y * 12 + Math.cos(enemy.phase * 0.7) * 8;
      if (enemy.cooldown <= 0) {
        enemy.cooldown = 1.15;
        for (let shot = 0; shot < 8; shot += 1) {
          const angle = (shot / 8) * TAU + enemy.phase * 0.3;
          enemyBullets.push({
            x: enemy.x,
            y: enemy.y,
            vx: Math.cos(angle) * 60,
            vy: Math.sin(angle) * 60,
            size: 4,
            color: COLORS.red,
            life: 3.1
          });
        }
        playTone(92, 0.16, "sawtooth", 0.05, 78);
      }
    }

    enemy.x += enemy.vx * dt;
    enemy.y += enemy.vy * dt;
    enemy.x = clamp(enemy.x, FLOOR_LEFT + 6, FLOOR_RIGHT - 6);
    enemy.y = clamp(enemy.y, FLOOR_TOP + 8, FLOOR_BOTTOM - 6);

    const hitRadius = enemy.size + 6;
    if (distanceSquared(enemy, player) <= hitRadius * hitRadius) {
      hurtPlayer();
    }
  }
}

function updateParticles(dt) {
  for (let index = particles.length - 1; index >= 0; index -= 1) {
    const particle = particles[index];
    particle.age += dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 26 * dt;
    if (particle.age >= particle.life) {
      particles.splice(index, 1);
    }
  }
}

function updatePowerups(dt) {
  for (let index = powerups.length - 1; index >= 0; index -= 1) {
    const powerup = powerups[index];
    powerup.life -= dt;
    powerup.bob += dt * 4;

    if (powerup.life <= 0) {
      powerups.splice(index, 1);
      continue;
    }

    if (distanceSquared(powerup, player) < 180) {
      if (powerup.type === "heart") {
        state.lives = Math.min(5, state.lives + 1);
      } else if (powerup.type === "shield") {
        player.shield = Math.min(3, player.shield + 1);
        player.shieldFlash = Math.max(player.shieldFlash, 0.6);
      } else {
        player.weapon = Math.min(3, player.weapon + 1);
      }
      updateHud();
      spawnParticle(powerup.x, powerup.y, powerup.type === "heart" ? COLORS.heart : COLORS.cyan, 10, 28);
      playTone(
        powerup.type === "heart" ? 540 : powerup.type === "shield" ? 620 : 740,
        0.12,
        "triangle",
        0.05,
        powerup.type === "heart" ? 660 : powerup.type === "shield" ? 820 : 920
      );
      powerups.splice(index, 1);
    }
  }
}

function updateSpawns(dt) {
  if (state.waveRemaining <= 0) {
    if (enemies.length === 0 && enemyBullets.length === 0) {
      if (!state.waveBreather) {
        state.waveBreather = 2.2;
        state.banner = state.wave % 5 === 0 ? "波次完成！" : "波次清除！";
        state.bannerTimer = 1.2;
        playJingle([330, 392, 523], 0.08, "square", 0.04);
      }
      state.waveBreather -= dt;
      if (state.waveBreather <= 0) {
        state.waveBreather = 0;
        setupWave(state.wave + 1);
      }
    } else {
      state.waveBreather = 0;
    }
    return;
  }

  state.waveBreather = 0;

  state.spawnTimer -= dt;
  if (state.spawnTimer > 0) {
    return;
  }

  spawnEnemy();
  state.waveRemaining -= 1;
  const interval = state.wave % 5 === 0
    ? 99
    : Math.max(0.26, 1.1 - state.wave * 0.05) * randomRange(0.72, 1.12);
  state.spawnTimer = interval;
}

function updateTitle(dt) {
  updateStars(dt);
  blinkTimer += dt;
  if (wasPressed("start") || wasPressed("fire")) {
    resetGame();
  }
}

function togglePause() {
  if (state.mode === "playing") {
    state.mode = "paused";
  } else if (state.mode === "paused") {
    state.mode = "playing";
  }
}

function updatePaused(dt) {
  blinkTimer += dt;
  if (wasPressed("pause") || wasPressed("start")) {
    state.mode = "playing";
  }
}

function updateGameOver(dt) {
  updateStars(dt);
  updateParticles(dt);
  blinkTimer += dt;
  state.gameOverCooldown = Math.max(0, state.gameOverCooldown - dt);
  if (state.gameOverCooldown > 0) {
    return;
  }
  if (wasPressed("start") || wasPressed("fire")) {
    resetGame();
  } else if (wasPressed("dash")) {
    enterTitleScreen();
  }
}

function updatePlaying(dt) {
  blinkTimer += dt;
  if (wasPressed("pause")) {
    togglePause();
    return;
  }
  flashTimer = Math.max(0, flashTimer - dt);
  screenShake = Math.max(0, screenShake - dt * 28);
  updateStars(dt);
  updatePlayer(dt);
  updateBullets(dt);
  updateEnemies(dt);
  if (state.mode !== "playing") {
    return;
  }
  updateEnemyBullets(dt);
  if (state.mode !== "playing") {
    return;
  }
  updateParticles(dt);
  updatePowerups(dt);
  if (state.mode !== "playing") {
    return;
  }
  updateSpawns(dt);
  state.bannerTimer = Math.max(0, state.bannerTimer - dt);
}

function update(dt) {
  if (state.mode === "title") {
    updateTitle(dt);
  } else if (state.mode === "playing") {
    updatePlaying(dt);
  } else if (state.mode === "paused") {
    updatePaused(dt);
  } else if (state.mode === "gameover") {
    updateGameOver(dt);
  }

  input.pressed.clear();
}

function syncDebugApi() {
  if (!debugApi) {
    return;
  }

  debugApi.state = state;
  debugApi.player = player;
  debugApi.bullets = bullets;
  debugApi.enemyBullets = enemyBullets;
  debugApi.enemies = enemies;
  debugApi.particles = particles;
  debugApi.powerups = powerups;
  debugApi.resetGame = resetGame;
  debugApi.setupWave = setupWave;
  debugApi.spawnEnemy = spawnEnemy;
  debugApi.update = update;
  debugApi.render = render;
  debugApi.hurtPlayer = hurtPlayer;
}

function drawPixelRect(x, y, width, height, color, offsetX, offsetY) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x + offsetX), Math.round(y + offsetY), width, height);
}

function drawUiText(text, x, y, size, color, align = "left") {
  ctx.textAlign = align;
  ctx.font = `bold ${size}px "Microsoft YaHei", "PingFang SC", "Noto Sans SC", "Trebuchet MS", sans-serif`;
  ctx.fillStyle = COLORS.shadow;
  ctx.fillText(text, Math.round(x) + 1, Math.round(y) + 1);
  ctx.fillStyle = color;
  ctx.fillText(text, Math.round(x), Math.round(y));
}

function drawBackdrop() {
  ctx.fillStyle = COLORS.night;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  for (const star of stars) {
    ctx.fillStyle = star.size === 2 ? COLORS.white : "#9acbe2";
    ctx.fillRect(Math.round(star.x), Math.round(star.y), star.size, star.size);
  }

  ctx.fillStyle = COLORS.sky;
  ctx.fillRect(0, FLOOR_TOP, WIDTH, HEIGHT - FLOOR_TOP);

  for (let y = FLOOR_TOP; y < FLOOR_BOTTOM; y += 16) {
    for (let x = FLOOR_LEFT; x < FLOOR_RIGHT; x += 16) {
      ctx.fillStyle = ((x + y) / 16) % 2 === 0 ? COLORS.floorA : COLORS.floorB;
      ctx.fillRect(x, y, 16, 16);
    }
  }

  ctx.fillStyle = COLORS.wall;
  ctx.fillRect(FLOOR_LEFT - 6, FLOOR_TOP - 2, FLOOR_RIGHT - FLOOR_LEFT + 12, 8);
  ctx.fillRect(FLOOR_LEFT - 6, FLOOR_BOTTOM - 2, FLOOR_RIGHT - FLOOR_LEFT + 12, 8);
  ctx.fillRect(FLOOR_LEFT - 6, FLOOR_TOP - 2, 8, FLOOR_BOTTOM - FLOOR_TOP + 8);
  ctx.fillRect(FLOOR_RIGHT - 2, FLOOR_TOP - 2, 8, FLOOR_BOTTOM - FLOOR_TOP + 8);

  ctx.fillStyle = COLORS.trim;
  ctx.fillRect(FLOOR_LEFT - 6, FLOOR_TOP - 2, FLOOR_RIGHT - FLOOR_LEFT + 12, 3);
  ctx.fillRect(FLOOR_LEFT - 6, FLOOR_BOTTOM + 3, FLOOR_RIGHT - FLOOR_LEFT + 12, 3);
  ctx.fillRect(FLOOR_LEFT - 6, FLOOR_TOP - 2, 3, FLOOR_BOTTOM - FLOOR_TOP + 8);
  ctx.fillRect(FLOOR_RIGHT + 3, FLOOR_TOP - 2, 3, FLOOR_BOTTOM - FLOOR_TOP + 8);

  ctx.fillStyle = COLORS.trimDark;
  ctx.fillRect(WIDTH * 0.5 - 22, FLOOR_TOP + 8, 44, 6);
  ctx.fillRect(WIDTH * 0.5 - 14, FLOOR_TOP + 14, 28, 10);
  ctx.fillStyle = COLORS.cyan;
  ctx.fillRect(WIDTH * 0.5 - 8, FLOOR_TOP + 16, 16, 6);
}

function drawPlayer(offsetX, offsetY) {
  if (player.invincible > 0 && Math.floor(player.blink) % 2 === 0 && state.mode === "playing") {
    return;
  }

  const x = player.x - 6;
  const y = player.y - 8;
  const facing = player.aimX >= 0 ? 1 : -1;
  const dashGlow = player.dashTimer > 0 ? COLORS.cyan : COLORS.shadow;
  const shieldColor = player.shieldFlash > 0 ? COLORS.white : COLORS.cyan;

  if (player.shield > 0) {
    drawPixelRect(x - 2, y + 2, 2, 8, shieldColor, offsetX, offsetY);
    drawPixelRect(x + 11, y + 2, 2, 8, shieldColor, offsetX, offsetY);
    drawPixelRect(x, y, 10, 1, shieldColor, offsetX, offsetY);
    drawPixelRect(x, y + 10, 10, 1, shieldColor, offsetX, offsetY);
  }

  drawPixelRect(x + 1, y + 13, 10, 2, COLORS.shadow, offsetX, offsetY);
  drawPixelRect(x + 3, y + 1, 6, 2, COLORS.white, offsetX, offsetY);
  drawPixelRect(x + 2, y + 3, 8, 2, COLORS.red, offsetX, offsetY);
  drawPixelRect(x + 1, y + 5, 10, 5, COLORS.blue, offsetX, offsetY);
  drawPixelRect(x + 3, y + 5, 4, 2, COLORS.white, offsetX, offsetY);
  drawPixelRect(x + 4, y + 7, 2, 2, "#f7ca9c", offsetX, offsetY);
  drawPixelRect(x + 2, y + 10, 3, 3, COLORS.red, offsetX, offsetY);
  drawPixelRect(x + 7, y + 10, 3, 3, COLORS.red, offsetX, offsetY);
  drawPixelRect(x + 4 + (facing > 0 ? 4 : -3), y + 7, 5, 2, dashGlow, offsetX, offsetY);
  drawPixelRect(x + 4 + (facing > 0 ? 6 : -5), y + 6, 2, 4, COLORS.white, offsetX, offsetY);
}

function drawEnemy(enemy, offsetX, offsetY) {
  const x = enemy.x - enemy.size;
  const y = enemy.y - enemy.size;

  if (enemy.type === "slime") {
    drawPixelRect(x + 3, y + 13, 12, 2, COLORS.shadow, offsetX, offsetY);
    drawPixelRect(x + 4, y + 6, 10, 7, COLORS.green, offsetX, offsetY);
    drawPixelRect(x + 3, y + 9, 12, 4, COLORS.green, offsetX, offsetY);
    drawPixelRect(x + 6, y + 9, 2, 2, COLORS.white, offsetX, offsetY);
    drawPixelRect(x + 10, y + 9, 2, 2, COLORS.white, offsetX, offsetY);
  } else if (enemy.type === "bat") {
    drawPixelRect(x + 2, y + 10, 14, 2, COLORS.shadow, offsetX, offsetY);
    drawPixelRect(x + 2, y + 6 + Math.sin(enemy.phase) * 2, 5, 4, COLORS.magenta, offsetX, offsetY);
    drawPixelRect(x + 11, y + 6 + Math.sin(enemy.phase) * 2, 5, 4, COLORS.magenta, offsetX, offsetY);
    drawPixelRect(x + 7, y + 7, 4, 6, COLORS.magenta, offsetX, offsetY);
    drawPixelRect(x + 8, y + 9, 1, 1, COLORS.white, offsetX, offsetY);
    drawPixelRect(x + 10, y + 9, 1, 1, COLORS.white, offsetX, offsetY);
  } else if (enemy.type === "shell") {
    drawPixelRect(x + 3, y + 14, 14, 2, COLORS.shadow, offsetX, offsetY);
    drawPixelRect(x + 4, y + 4, 12, 9, COLORS.gold, offsetX, offsetY);
    drawPixelRect(x + 2, y + 7, 16, 6, COLORS.trimDark, offsetX, offsetY);
    drawPixelRect(x + 7, y + 9, 2, 2, COLORS.white, offsetX, offsetY);
    drawPixelRect(x + 11, y + 9, 2, 2, COLORS.white, offsetX, offsetY);
  } else if (enemy.type === "mage") {
    drawPixelRect(x + 3, y + 14, 12, 2, COLORS.shadow, offsetX, offsetY);
    drawPixelRect(x + 5, y + 3, 8, 4, COLORS.white, offsetX, offsetY);
    drawPixelRect(x + 4, y + 7, 10, 7, COLORS.magenta, offsetX, offsetY);
    drawPixelRect(x + 7, y + 8, 2, 2, COLORS.cyan, offsetX, offsetY);
    drawPixelRect(x + 10, y + 8, 2, 2, COLORS.cyan, offsetX, offsetY);
    drawPixelRect(x + 8, y + 3, 2, 3, COLORS.gold, offsetX, offsetY);
  } else if (enemy.type === "boss") {
    drawPixelRect(x + 5, y + 24, 22, 3, COLORS.shadow, offsetX, offsetY);
    drawPixelRect(x + 7, y + 6, 18, 16, COLORS.red, offsetX, offsetY);
    drawPixelRect(x + 3, y + 12, 26, 8, COLORS.magenta, offsetX, offsetY);
    drawPixelRect(x + 10, y + 10, 4, 4, COLORS.white, offsetX, offsetY);
    drawPixelRect(x + 18, y + 10, 4, 4, COLORS.white, offsetX, offsetY);
    drawPixelRect(x + 10, y + 5, 4, 4, COLORS.gold, offsetX, offsetY);
    drawPixelRect(x + 18, y + 5, 4, 4, COLORS.gold, offsetX, offsetY);
    drawPixelRect(x + 12, y + 17, 8, 3, COLORS.white, offsetX, offsetY);
  }
}

function drawBullets(offsetX, offsetY) {
  for (const bullet of bullets) {
    drawPixelRect(bullet.x - 1, bullet.y - 1, 3, 3, COLORS.white, offsetX, offsetY);
    drawPixelRect(bullet.x, bullet.y, 1, 1, COLORS.cyan, offsetX, offsetY);
  }

  for (const bullet of enemyBullets) {
    drawPixelRect(bullet.x - bullet.size, bullet.y - bullet.size, bullet.size * 2, bullet.size * 2, bullet.color, offsetX, offsetY);
  }
}

function drawParticles(offsetX, offsetY) {
  for (const particle of particles) {
    const alpha = 1 - particle.age / particle.life;
    ctx.globalAlpha = alpha;
    drawPixelRect(particle.x, particle.y, particle.size, particle.size, particle.color, offsetX, offsetY);
  }
  ctx.globalAlpha = 1;
}

function drawPowerups(offsetX, offsetY) {
  for (const powerup of powerups) {
    const bobY = Math.sin(powerup.bob) * 2;
    const x = powerup.x - 6;
    const y = powerup.y - 6 + bobY;
    if (powerup.type === "heart") {
      drawPixelRect(x + 2, y + 1, 3, 3, COLORS.heart, offsetX, offsetY);
      drawPixelRect(x + 6, y + 1, 3, 3, COLORS.heart, offsetX, offsetY);
      drawPixelRect(x + 1, y + 4, 9, 3, COLORS.heart, offsetX, offsetY);
      drawPixelRect(x + 3, y + 7, 5, 3, COLORS.heart, offsetX, offsetY);
    } else if (powerup.type === "shield") {
      drawPixelRect(x + 3, y, 5, 2, COLORS.cyan, offsetX, offsetY);
      drawPixelRect(x + 2, y + 2, 7, 2, COLORS.white, offsetX, offsetY);
      drawPixelRect(x + 1, y + 4, 9, 4, COLORS.cyan, offsetX, offsetY);
      drawPixelRect(x + 2, y + 8, 7, 2, COLORS.white, offsetX, offsetY);
      drawPixelRect(x + 3, y + 10, 5, 1, COLORS.cyan, offsetX, offsetY);
    } else {
      drawPixelRect(x + 4, y, 3, 11, COLORS.gold, offsetX, offsetY);
      drawPixelRect(x + 1, y + 4, 9, 3, COLORS.gold, offsetX, offsetY);
      drawPixelRect(x + 4, y + 2, 3, 7, COLORS.white, offsetX, offsetY);
      drawPixelRect(x + 2, y + 4, 7, 3, COLORS.white, offsetX, offsetY);
    }
  }
}

function drawTopHud(offsetX, offsetY) {
  ctx.fillStyle = "rgba(8, 17, 31, 0.86)";
  ctx.fillRect(14 + offsetX, 8 + offsetY, WIDTH - 28, 16);
  ctx.strokeStyle = "rgba(241, 184, 91, 0.55)";
  ctx.strokeRect(14.5 + offsetX, 8.5 + offsetY, WIDTH - 29, 15);
  drawUiText(`分 ${String(state.score).padStart(6, "0")}`, 20 + offsetX, 11 + offsetY, 8, COLORS.white);
  var stars = player.weapon === 1 ? "★" : player.weapon === 2 ? "★★" : "★★★";
  drawUiText(stars, 82 + offsetX, 10 + offsetY, 9, COLORS.gold);
  drawUiText(`高 ${String(state.best).padStart(6, "0")}`, 108 + offsetX, 11 + offsetY, 8, COLORS.white);
  drawUiText(`命 ${state.lives}`, 186 + offsetX, 11 + offsetY, 8, COLORS.white);
  drawUiText(`盾 ${player.shield}`, 214 + offsetX, 11 + offsetY, 8, COLORS.cyan);
  var dashReady = player.dashCooldown <= 0;
  drawUiText("冲", 236 + offsetX, 11 + offsetY, 8, dashReady ? COLORS.cyan : "rgba(103,209,223,0.3)");
}

function drawBanner(offsetX, offsetY) {
  if (state.bannerTimer <= 0) {
    return;
  }
  ctx.fillStyle = "rgba(8, 17, 31, 0.86)";
  ctx.fillRect(58 + offsetX, 95 + offsetY, 140, 28);
  ctx.strokeStyle = COLORS.trim;
  ctx.strokeRect(58.5 + offsetX, 95.5 + offsetY, 139, 27);
  drawUiText(state.banner, WIDTH * 0.5 + offsetX, 102 + offsetY, 13, COLORS.white, "center");
}

function drawTitle() {
  drawBackdrop();

  ctx.fillStyle = "rgba(0, 0, 0, 0.56)";
  ctx.fillRect(24, 34, WIDTH - 48, 166);
  ctx.strokeStyle = "rgba(241, 184, 91, 0.7)";
  ctx.strokeRect(24.5, 34.5, WIDTH - 49, 165);

  drawUiText("卡带骑士", WIDTH * 0.5, 44, 18, COLORS.gold, "center");
  drawUiText("像素裂缝防卫战", WIDTH * 0.5, 70, 11, COLORS.white, "center");
  drawUiText("击退故障史莱姆，撑过越来越凶的波次。", WIDTH * 0.5, 92, 8, COLORS.cyan, "center");
  drawUiText("移动  方向键 / WASD", WIDTH * 0.5, 116, 9, COLORS.white, "center");
  drawUiText("攻击  Z / J", WIDTH * 0.5, 132, 9, COLORS.white, "center");
  drawUiText("冲刺  X / K", WIDTH * 0.5, 146, 9, COLORS.white, "center");
  drawUiText("每 5 波出现首领，护盾可抵消一次伤害。", WIDTH * 0.5, 160, 8, COLORS.cyan, "center");
  drawUiText(`最高分 ${String(state.best).padStart(6, "0")}`, WIDTH * 0.5, 174, 9, COLORS.gold, "center");

  if (isBlinkingVisible(6)) {
    ctx.fillStyle = COLORS.red;
    ctx.fillRect(58, 204, 140, 18);
    drawUiText("按开始或攻击进入", WIDTH * 0.5, 208, 9, COLORS.white, "center");
  }

  const titleHero = { x: WIDTH * 0.3, y: 198, aimX: 1, aimY: 0, dashTimer: 0, invincible: 0, blink: 0, shield: 0, shieldFlash: 0 };
  Object.assign(player, titleHero);
  drawPlayer(0, 0);
  drawEnemy({ type: "slime", x: WIDTH * 0.67, y: 196, size: 9, phase: blinkTimer, hp: 1 }, 0, 0);
  drawEnemy({ type: "bat", x: WIDTH * 0.78, y: 176, size: 8, phase: blinkTimer * 2, hp: 1 }, 0, 0);
}

function drawGameOver() {
  drawBackdrop();
  drawParticles(0, 0);

  ctx.fillStyle = "rgba(0, 0, 0, 0.64)";
  ctx.fillRect(30, 50, WIDTH - 60, 136);
  ctx.strokeStyle = "rgba(241, 184, 91, 0.7)";
  ctx.strokeRect(30.5, 50.5, WIDTH - 61, 135);
  drawUiText("游戏结束", WIDTH * 0.5, 68, 18, COLORS.red, "center");
  drawUiText(`最终得分 ${String(state.score).padStart(6, "0")}`, WIDTH * 0.5, 108, 10, COLORS.white, "center");
  drawUiText(`最高纪录 ${String(state.best).padStart(6, "0")}`, WIDTH * 0.5, 126, 10, COLORS.white, "center");
  drawUiText(`坚持到第 ${String(state.wave).padStart(2, "0")} 波`, WIDTH * 0.5, 144, 10, COLORS.cyan, "center");
  if (isBlinkingVisible(7, -0.15)) {
    drawUiText("按开始或攻击重开，按冲刺回标题", WIDTH * 0.5, 166, 8, COLORS.gold, "center");
  }
}

function drawPaused() {
  drawPlaying();
  ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = "rgba(8, 17, 31, 0.86)";
  ctx.fillRect(78, 98, 100, 32);
  ctx.strokeStyle = COLORS.trim;
  ctx.strokeRect(78.5, 98.5, 99, 31);
  drawUiText("暂停", WIDTH * 0.5, 105, 14, COLORS.white, "center");
  if (isBlinkingVisible(5)) {
    drawUiText("Esc/P 继续", WIDTH * 0.5, 140, 8, COLORS.cyan, "center");
  }
}

function drawPlaying() {
  const offsetX = screenShake > 0 ? Math.round(randomRange(-screenShake, screenShake)) : 0;
  const offsetY = screenShake > 0 ? Math.round(randomRange(-screenShake * 0.65, screenShake * 0.65)) : 0;

  drawBackdrop();
  drawPowerups(offsetX, offsetY);
  drawBullets(offsetX, offsetY);
  for (const enemy of enemies) {
    drawEnemy(enemy, offsetX, offsetY);
  }
  drawPlayer(offsetX, offsetY);
  drawParticles(offsetX, offsetY);
  drawTopHud(0, 0);
  drawBanner(0, 0);

  const boss = enemies.find(function(e) { return e.type === "boss"; });
  if (boss) {
    const ratio = boss.hp / boss.maxHp;
    ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
    ctx.fillRect(36, HEIGHT - 18, WIDTH - 72, 8);
    ctx.fillStyle = COLORS.red;
    ctx.fillRect(38, HEIGHT - 16, (WIDTH - 76) * ratio, 4);
    ctx.strokeStyle = COLORS.white;
    ctx.strokeRect(36.5, HEIGHT - 18.5, WIDTH - 73, 8);
  }

  if (flashTimer > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${flashTimer * 2.2})`;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }
}

function render() {
  ctx.clearRect(0, 0, WIDTH, HEIGHT);

  if (state.mode === "title") {
    drawTitle();
  } else if (state.mode === "playing") {
    drawPlaying();
  } else if (state.mode === "paused") {
    drawPaused();
  } else if (state.mode === "gameover") {
    drawGameOver();
  }
}

function loop(timestamp) {
  const safeTimestamp = timestamp || performance.now();
  const dt = Math.min(0.033, (safeTimestamp - lastTime) / 1000 || 0);
  lastTime = safeTimestamp;
  update(dt);
  render();
  window.requestAnimationFrame(loop);
}

updateHud();
syncDebugApi();
if (debugApi) {
  window.__cartridgeKnightDebug = debugApi;
}
window.requestAnimationFrame(loop);
