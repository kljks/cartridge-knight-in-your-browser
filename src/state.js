"use strict";

// ── Core state ──
var state = {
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
  gameOverCooldown: 0,
  energy: 0,
  energyMax: 120,
  rangedEnergy: 100,
  rangedEnergyMax: 100,
  slowNextWave: false
};

// ── Shop ──
var shopOptions = [];
var shopSelected = 0;

function getRangedShopOption() {
  if (player.rangedLevel >= 3) { return null; }
  if (player.rangedLevel === 0) {
    return { id: "rangedUpgrade", name: "解锁远程武器", desc: "获得远程攻击 ★", cost: 250, icon: "ranged" };
  } else if (player.rangedLevel === 1) {
    return { id: "rangedUpgrade", name: "远程武器升级", desc: "远程升至 ★★", cost: 350, icon: "ranged" };
  } else {
    return { id: "rangedUpgrade", name: "远程武器升级", desc: "远程升至 ★★★", cost: 450, icon: "ranged" };
  }
}

function getMeleeDmgOption() {
  if (player.meleeDmgBonus >= 2) { return null; }
  var level = player.meleeDmgBonus + 1;
  return { id: "meleeDmg", name: "近战伤害+" + level, desc: "永久提升近战伤害", cost: level === 1 ? 200 : 350, icon: "meleeDmg" };
}

function getMeleeRangeOption() {
  if (player.meleeRangeBonus >= 8) { return null; }
  var level = player.meleeRangeBonus / 4 + 1;
  return { id: "meleeRange", name: "近战范围+" + level, desc: "永久提升近战范围", cost: level === 1 ? 180 : 300, icon: "meleeRange" };
}

function getMeleeSpdOption() {
  if (player.meleeSpdBonus >= 0.1) { return null; }
  var level = player.meleeSpdBonus / 0.05 + 1;
  return { id: "meleeSpd", name: "近战攻速+" + level, desc: "永久提升近战攻速", cost: level === 1 ? 180 : 300, icon: "meleeSpd" };
}

function enterShop() {
  state.mode = "shop";
  shopOptions.length = 0;
  shopSelected = 0;

  var pool = [];

  // Always-available consumables
  if (state.lives < 5) { pool.push({ id: "fullHeal", name: "生命回满", desc: "生命恢复至 5", cost: 300, icon: "heart" }); }
  if (player.shield < 3) { pool.push({ id: "shield2", name: "+2 护盾", desc: "获得 2 层护盾", cost: 200, icon: "shield" }); }
  pool.push({ id: "slowNext", name: "降速波次", desc: "下一波敌人减速 20%", cost: 120, icon: "slow" });

  // Ranged energy restore
  if (state.rangedEnergy < state.rangedEnergyMax) {
    pool.push({ id: "rangedEnergy", name: "远程能量+50", desc: "恢复 50 点远程能量", cost: 150, icon: "rangedEnergy" });
  }

  // Permanent upgrades
  var rangedOpt = getRangedShopOption();
  if (rangedOpt) { pool.push(rangedOpt); }
  var meleeDmgOpt = getMeleeDmgOption();
  if (meleeDmgOpt) { pool.push(meleeDmgOpt); }
  var meleeRangeOpt = getMeleeRangeOption();
  if (meleeRangeOpt) { pool.push(meleeRangeOpt); }
  var meleeSpdOpt = getMeleeSpdOption();
  if (meleeSpdOpt) { pool.push(meleeSpdOpt); }

  // Pick 3 random options
  for (var i = 0; i < 3 && pool.length > 0; i += 1) {
    var idx = Math.floor(Math.random() * pool.length);
    shopOptions.push(pool[idx]);
    pool.splice(idx, 1);
  }

  clearInputState();
}

function purchaseShopItem(index) {
  if (index < 0 || index >= shopOptions.length) { return false; }
  var item = shopOptions[index];
  if (state.score < item.cost) { return false; }

  state.score -= item.cost;
  updateHud();

  switch (item.id) {
    case "fullHeal":
      state.lives = 5;
      break;
    case "shield2":
      player.shield = Math.min(3, player.shield + 2);
      player.shieldFlash = 0.5;
      break;
    case "rangedUpgrade":
      player.rangedLevel += 1;
      break;
    case "slowNext":
      state.slowNextWave = true;
      break;
    case "rangedEnergy":
      state.rangedEnergy = Math.min(state.rangedEnergyMax, state.rangedEnergy + 50);
      break;
    case "meleeDmg":
      player.meleeDmgBonus += 1;
      break;
    case "meleeRange":
      player.meleeRangeBonus += 4;
      break;
    case "meleeSpd":
      player.meleeSpdBonus += 0.05;
      break;
  }

  updateHud();
  playTone(620, 0.12, "square", 0.04, 420);
  return true;
}

function exitShop() {
  state.mode = "playing";
  state.waveBreather = 0;
  setupWave(state.wave + 1);
}

// ── Persistence ──
function loadBestScore() {
  try {
    var raw = window.localStorage.getItem(SAVE_KEY);
    return raw ? Number.parseInt(raw, 10) || 0 : 0;
  } catch (e) {
    return 0;
  }
}

function saveBestScore() {
  try {
    window.localStorage.setItem(SAVE_KEY, String(state.best));
  } catch (e) {
    return;
  }
}

// ── HUD sync ──
function updateHud() {
  hud.score.textContent = String(state.score).padStart(6, "0");
  hud.wave.textContent = String(state.wave).padStart(2, "0");
  hud.lives.textContent = String(state.lives);
  hud.shield.textContent = String(player.shield);
  hud.best.textContent = String(state.best).padStart(6, "0");
}

function addScore(points) {
  state.score += points;
  if (state.score > state.best) {
    state.best = state.score;
    saveBestScore();
  }
  updateHud();
}

function addEnergy(amount) {
  state.energy = Math.min(state.energyMax, state.energy + amount);
}

// ── Mode transitions ──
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
  player.meleeCooldown = 0;
  player.meleeTimer = 0;
}

function togglePause() {
  if (state.mode === "playing") {
    state.mode = "paused";
  } else if (state.mode === "paused") {
    state.mode = "playing";
  }
}

// ── Wave setup ──
function setupWave(wave) {
  state.wave = wave;
  state.banner = wave % 5 === 0 ? "首领战 " + wave : "第 " + wave + " 波";
  state.bannerTimer = 1.45;
  state.waveRemaining = wave % 5 === 0 ? 1 : 4 + wave * 2;
  state.spawnTimer = wave % 5 === 0 ? 1.1 : 0.7;

  // Ranged energy recovery per wave
  state.rangedEnergy = Math.min(state.rangedEnergyMax, state.rangedEnergy + 35);

  // Guaranteed star before ranged enemies appear (wave 4)
  if (wave === 1) {
    spawnPowerup(randomRange(FLOOR_LEFT + 26, FLOOR_RIGHT - 26), randomRange(FLOOR_TOP + 38, FLOOR_BOTTOM - 28), "star");
  }

  if (wave > 1 && wave % 3 === 1) {
    spawnPowerup(randomRange(FLOOR_LEFT + 26, FLOOR_RIGHT - 26), randomRange(FLOOR_TOP + 38, FLOOR_BOTTOM - 28), "heart");
  }
  if (wave > 2 && wave % 4 === 0) {
    spawnPowerup(randomRange(FLOOR_LEFT + 26, FLOOR_RIGHT - 26), randomRange(FLOOR_TOP + 38, FLOOR_BOTTOM - 28), "shield");
  }

  updateHud();
}

// ── Full reset ──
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
  state.energy = 0;
  state.rangedEnergy = 100;
  screenShake = 0;
  flashTimer = 0;
  slowMo = 0;
  freezeTimer = 0;
  state.slowNextWave = false;

  placePlayerInSafeZone();
  player.aimX = 0;
  player.aimY = -1;
  player.shotCooldown = 0;
  player.dashCooldown = 0;
  player.dashTimer = 0;
  player.invincible = 1.2;
  player.meleeLevel = 1;
  player.rangedLevel = 0;
  player.shield = 0;
  player.shieldFlash = 0;
  player.meleeCooldown = 0;
  player.meleeTimer = 0;
  player.meleeDmgBonus = 0;
  player.meleeRangeBonus = 0;
  player.meleeSpdBonus = 0;

  clearCombatState();

  setupWave(state.wave);
  updateHud();
  playJingle([392, 523, 659], 0.07, "square", 0.05);
}

// ── Debug API ──
var debugApi = (typeof window !== "undefined" && (
  window.location.protocol === "file:" ||
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1"
)) ? {} : null;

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
