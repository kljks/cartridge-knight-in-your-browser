"use strict";

// ═══════════════════════════════════════════
// Title screen
// ═══════════════════════════════════════════

function updateTitle(dt) {
  updateStars(dt);
  blinkTimer += dt;
  if (wasPressed("start") || wasPressed("fire")) {
    resetGame();
  }
}

function drawTitle() {
  drawBackdrop();

  var boxY = 34;
  var boxH = 150;
  ctx.fillStyle = "rgba(0, 0, 0, 0.56)";
  ctx.fillRect(24, boxY, WIDTH - 48, boxH);
  ctx.strokeStyle = "rgba(241, 184, 91, 0.7)";
  ctx.strokeRect(24.5, boxY + 0.5, WIDTH - 49, boxH - 1);

  drawUiText("卡带骑士", WIDTH * 0.5, 44, 20, COLORS.gold, "center");
  drawUiText("像素裂缝防卫战", WIDTH * 0.5, 69, 10, COLORS.white, "center");

  // Controls — two-column layout
  var colL = 52;
  var colR = 182;
  var rowY = 90;
  var rowGap = 13;
  drawUiText("移动  WASD / 方向键", colL, rowY, 8, COLORS.white);
  drawUiText("攻击  Z/J (右键)", colR, rowY, 8, COLORS.white);
  rowY += rowGap;
  drawUiText("近战  C/L (左键)", colL, rowY, 8, COLORS.white);
  drawUiText("冲刺  空格/X/K", colR, rowY, 8, COLORS.white);
  rowY += rowGap;
  drawUiText("必杀  E (能量满)", colL, rowY, 8, COLORS.white);
  drawUiText("静音  M", colR, rowY, 8, COLORS.white);
  rowY += rowGap;
  drawUiText("暂停  Esc/P", colL, rowY, 8, COLORS.cyan);

  drawUiText("最高分 " + String(state.best).padStart(6, "0"), WIDTH * 0.5, 176, 10, COLORS.gold, "center");

  if (isBlinkingVisible(6)) {
    ctx.fillStyle = COLORS.red;
    ctx.fillRect(70, 200, 180, 18);
    drawUiText("按开始 / 攻击进入", WIDTH * 0.5, 204, 9, COLORS.white, "center");
  }

  // Animated demo sprites
  var prevPlayer = {
    x: player.x, y: player.y, aimX: player.aimX, aimY: player.aimY,
    dashTimer: player.dashTimer, invincible: player.invincible,
    blink: player.blink, shield: player.shield, shieldFlash: player.shieldFlash
  };
  player.x = WIDTH * 0.28;
  player.y = 226;
  player.aimX = 1;
  player.aimY = 0;
  player.dashTimer = 0;
  player.invincible = 0;
  player.blink = 0;
  player.shield = 0;
  player.shieldFlash = 0;
  drawPlayer(0, 0);
  drawEnemy({ type: "slime", x: WIDTH * 0.62, y: 224, size: 9, phase: blinkTimer, hp: 1 }, 0, 0);
  drawEnemy({ type: "bat", x: WIDTH * 0.74, y: 204, size: 8, phase: blinkTimer * 2, hp: 1 }, 0, 0);
  // Restore
  player.x = prevPlayer.x;
  player.y = prevPlayer.y;
  player.aimX = prevPlayer.aimX;
  player.aimY = prevPlayer.aimY;
  player.dashTimer = prevPlayer.dashTimer;
  player.invincible = prevPlayer.invincible;
  player.blink = prevPlayer.blink;
  player.shield = prevPlayer.shield;
  player.shieldFlash = prevPlayer.shieldFlash;
}

// ═══════════════════════════════════════════
// Playing
// ═══════════════════════════════════════════

function updatePlaying(dt) {
  blinkTimer += dt;
  if (wasPressed("pause")) {
    togglePause();
    return;
  }
  if (wasPressed("ultimate") && state.energy >= state.energyMax) {
    triggerUltimate();
  }
  flashTimer = Math.max(0, flashTimer - dt);
  screenShake = Math.max(0, screenShake - dt * 28);
  freezeTimer = Math.max(0, freezeTimer - dt);
  updateStars(dt);
  updatePlayer(dt);
  updateBullets(dt);
  updateEnemies(dt);
  if (state.mode !== "playing") { return; }
  updateEnemyBullets(dt);
  if (state.mode !== "playing") { return; }
  updateParticles(dt);
  updatePowerups(dt);
  if (state.mode !== "playing") { return; }
  updateSpawns(dt);
  state.bannerTimer = Math.max(0, state.bannerTimer - dt);
}

function drawPlaying() {
  var offsetX = screenShake > 0 ? Math.round(randomRange(-screenShake, screenShake)) : 0;
  var offsetY = screenShake > 0 ? Math.round(randomRange(-screenShake * 0.65, screenShake * 0.65)) : 0;

  drawBackdrop();
  drawPowerups(offsetX, offsetY);
  drawBullets(offsetX, offsetY);
  for (var i = 0; i < enemies.length; i += 1) {
    drawEnemy(enemies[i], offsetX, offsetY);
  }
  drawPlayer(offsetX, offsetY);
  drawParticles(offsetX, offsetY);
  drawTopHud(0, 0);
  drawBanner(0, 0);

  var boss = null;
  for (var j = 0; j < enemies.length; j += 1) {
    if (enemies[j].type === "boss") {
      boss = enemies[j];
      break;
    }
  }
  if (boss) {
    var ratio = boss.hp / boss.maxHp;
    ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
    ctx.fillRect(36, HEIGHT - 18, WIDTH - 72, 8);
    ctx.fillStyle = COLORS.red;
    ctx.fillRect(38, HEIGHT - 16, (WIDTH - 76) * ratio, 4);
    ctx.strokeStyle = COLORS.white;
    ctx.strokeRect(36.5, HEIGHT - 18.5, WIDTH - 73, 8);
  }

  drawRangedEnergyBar(0, 0);
  drawEnergyBar(0, 0);

  if (freezeTimer > 0) {
    var alpha = 0.08 + (freezeTimer > 0.3 ? 0.06 : 0);
    ctx.fillStyle = "rgba(79, 125, 215, " + alpha + ")";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }

  drawFlashOverlay();
}

// ═══════════════════════════════════════════
// Paused
// ═══════════════════════════════════════════

function updatePaused(dt) {
  blinkTimer += dt;
  if (wasPressed("pause") || wasPressed("start")) {
    state.mode = "playing";
  }
}

function drawPaused() {
  drawPlaying();
  ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = "rgba(8, 17, 31, 0.88)";
  ctx.fillRect(98, 100, 124, 36);
  ctx.strokeStyle = COLORS.trim;
  ctx.strokeRect(98.5, 100.5, 123, 35);
  drawUiText("暂停", WIDTH * 0.5, 106, 16, COLORS.white, "center");
  if (isBlinkingVisible(5)) {
    drawUiText("Esc/P 继续", WIDTH * 0.5, 144, 8, COLORS.cyan, "center");
  }
}

// ═══════════════════════════════════════════
// Game Over
// ═══════════════════════════════════════════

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

function drawGameOver() {
  drawBackdrop();
  drawParticles(0, 0);

  ctx.fillStyle = "rgba(0, 0, 0, 0.64)";
  ctx.fillRect(36, 48, WIDTH - 72, 140);
  ctx.strokeStyle = "rgba(241, 184, 91, 0.7)";
  ctx.strokeRect(36.5, 48.5, WIDTH - 73, 139);

  drawUiText("游戏结束", WIDTH * 0.5, 64, 20, COLORS.red, "center");
  drawUiText("第 " + state.wave + " 波", WIDTH * 0.5, 90, 10, COLORS.cyan, "center");
  drawUiText("得分 " + String(state.score).padStart(6, "0"), WIDTH * 0.5, 112, 11, COLORS.white, "center");
  drawUiText("最高 " + String(state.best).padStart(6, "0"), WIDTH * 0.5, 130, 11, COLORS.gold, "center");

  if (isBlinkingVisible(6, -0.15)) {
    drawUiText("攻击键重开  冲刺键回标题", WIDTH * 0.5, 164, 8, COLORS.gold, "center");
  }
}

// ═══════════════════════════════════════════
// Spawns
// ═══════════════════════════════════════════

function updateSpawns(dt) {
  if (state.waveRemaining <= 0) {
    if (enemies.length === 0 && enemyBullets.length === 0) {
      if (!state.waveBreather) {
        state.waveBreather = 2.2;
        if (state.wave % 5 === 0) {
          state.banner = "首领击败！商店开启";
          state.bannerTimer = 1.5;
        } else {
          state.banner = "波次清除！";
          state.bannerTimer = 1.2;
          playJingle([330, 392, 523], 0.08, "square", 0.04);
        }
      }
      state.waveBreather -= dt;
      if (state.waveBreather <= 0) {
        state.waveBreather = 0;
        state.slowNextWave = false;
        if (state.wave % 5 === 0) {
          enterShop();
        } else {
          setupWave(state.wave + 1);
        }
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
  var interval = state.wave % 5 === 0
    ? 99
    : Math.max(0.26, 1.1 - state.wave * 0.05) * randomRange(0.72, 1.12);
  state.spawnTimer = interval;
}

// ═══════════════════════════════════════════
// Shop
// ═══════════════════════════════════════════

function updateShop(dt) {
  blinkTimer += dt;

  if (wasPressed("up") || wasPressed("left")) {
    shopSelected = Math.max(0, shopSelected - 1);
    playTone(440, 0.05, "square", 0.02, 360);
  }
  if (wasPressed("down") || wasPressed("right")) {
    shopSelected = Math.min(shopOptions.length - 1, shopSelected + 1);
    playTone(520, 0.05, "square", 0.02, 420);
  }

  if (wasPressed("fire") || wasPressed("start")) {
    if (purchaseShopItem(shopSelected)) {
      playTone(660, 0.08, "square", 0.04, 520);
      exitShop();
      return;
    } else {
      playTone(160, 0.1, "triangle", 0.04, 80);
    }
  }

  if (wasPressed("dash")) {
    exitShop();
    playTone(360, 0.06, "triangle", 0.03, 280);
  }
}

function drawShop() {
  drawBackdrop();

  ctx.fillStyle = "rgba(0, 0, 0, 0.62)";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  drawUiText("休息房间", WIDTH * 0.5, 26, 16, COLORS.gold, "center");
  drawUiText("得分 " + String(state.score).padStart(6, "0"), WIDTH * 0.5, 44, 10, COLORS.white, "center");
  drawUiText("花费分数购买补给", WIDTH * 0.5, 56, 7, COLORS.cyan, "center");

  var cardW = 200;
  var cardH = 44;
  var startY = 72;
  var gap = 10;
  var leftX = WIDTH * 0.5 - cardW * 0.5;

  for (var i = 0; i < shopOptions.length; i += 1) {
    var item = shopOptions[i];
    var cx = leftX;
    var cy = startY + i * (cardH + gap);
    var selected = i === shopSelected;

    ctx.fillStyle = selected ? "rgba(241, 184, 91, 0.18)" : "rgba(8, 17, 31, 0.78)";
    ctx.fillRect(cx, cy, cardW, cardH);
    ctx.strokeStyle = selected ? COLORS.gold : COLORS.trim;
    ctx.lineWidth = selected ? 2 : 1;
    ctx.strokeRect(cx + 0.5, cy + 0.5, cardW - 1, cardH - 1);
    ctx.lineWidth = 1;

    // Icon area
    var iconX = cx + 10;
    var iconY = cy + 8;
    if (item.icon === "heart") {
      drawPixelRect(iconX + 5, iconY + 2, 2, 2, COLORS.heart, 0, 0);
      drawPixelRect(iconX + 9, iconY + 2, 2, 2, COLORS.heart, 0, 0);
      drawPixelRect(iconX + 4, iconY + 4, 8, 2, COLORS.heart, 0, 0);
      drawPixelRect(iconX + 6, iconY + 6, 4, 2, COLORS.heart, 0, 0);
    } else if (item.icon === "shield") {
      drawPixelRect(iconX + 6, iconY, 4, 2, COLORS.cyan, 0, 0);
      drawPixelRect(iconX + 5, iconY + 2, 6, 2, COLORS.white, 0, 0);
      drawPixelRect(iconX + 4, iconY + 4, 8, 4, COLORS.cyan, 0, 0);
      drawPixelRect(iconX + 5, iconY + 8, 6, 2, COLORS.white, 0, 0);
      drawPixelRect(iconX + 6, iconY + 10, 4, 1, COLORS.cyan, 0, 0);
    } else if (item.icon === "star") {
      drawPixelRect(iconX + 5, iconY + 1, 2, 2, COLORS.gold, 0, 0);
      drawPixelRect(iconX + 2, iconY + 3, 8, 3, COLORS.gold, 0, 0);
      drawPixelRect(iconX + 2, iconY + 6, 8, 3, COLORS.white, 0, 0);
      drawPixelRect(iconX + 5, iconY + 9, 2, 2, COLORS.gold, 0, 0);
    } else if (item.icon === "ranged") {
      drawPixelRect(iconX + 6, iconY + 1, 1, 4, COLORS.white, 0, 0);
      drawPixelRect(iconX + 5, iconY + 5, 3, 1, COLORS.white, 0, 0);
      drawPixelRect(iconX + 4, iconY + 6, 5, 2, COLORS.white, 0, 0);
      drawPixelRect(iconX + 7, iconY + 8, 2, 2, COLORS.cyan, 0, 0);
    } else if (item.icon === "slow") {
      drawPixelRect(iconX + 2, iconY + 3, 8, 2, COLORS.blue, 0, 0);
      drawPixelRect(iconX + 3, iconY + 5, 6, 2, COLORS.cyan, 0, 0);
      drawPixelRect(iconX + 2, iconY + 7, 8, 2, COLORS.blue, 0, 0);
    } else if (item.icon === "meleeDmg") {
      drawPixelRect(iconX + 6, iconY, 2, 8, COLORS.white, 0, 0);
      drawPixelRect(iconX + 4, iconY + 1, 6, 2, COLORS.red, 0, 0);
      drawPixelRect(iconX + 5, iconY + 6, 4, 3, COLORS.gold, 0, 0);
    } else if (item.icon === "meleeRange") {
      drawPixelRect(iconX + 1, iconY + 4, 12, 2, COLORS.white, 0, 0);
      drawPixelRect(iconX + 3, iconY + 3, 8, 1, COLORS.cyan, 0, 0);
      drawPixelRect(iconX + 3, iconY + 7, 8, 1, COLORS.cyan, 0, 0);
      drawPixelRect(iconX + 6, iconY + 2, 2, 2, COLORS.white, 0, 0);
      drawPixelRect(iconX + 6, iconY + 8, 2, 2, COLORS.white, 0, 0);
    } else if (item.icon === "meleeSpd") {
      drawPixelRect(iconX + 6, iconY + 2, 2, 6, COLORS.white, 0, 0);
      drawPixelRect(iconX + 3, iconY + 4, 8, 2, COLORS.cyan, 0, 0);
      drawPixelRect(iconX + 1, iconY + 5, 2, 1, COLORS.white, 0, 0);
      drawPixelRect(iconX + 10, iconY + 3, 2, 1, COLORS.white, 0, 0);
      drawPixelRect(iconX + 10, iconY + 6, 2, 1, COLORS.white, 0, 0);
    } else if (item.icon === "rangedEnergy") {
      drawPixelRect(iconX + 5, iconY + 1, 2, 3, COLORS.cyan, 0, 0);
      drawPixelRect(iconX + 6, iconY + 3, 3, 5, COLORS.white, 0, 0);
      drawPixelRect(iconX + 4, iconY + 5, 8, 2, COLORS.cyan, 0, 0);
      drawPixelRect(iconX + 3, iconY + 8, 3, 3, COLORS.white, 0, 0);
    }

    drawUiText(item.name, cx + 33, cy + 14, 9, selected ? COLORS.gold : COLORS.white, "left");
    drawUiText(item.desc, cx + 33, cy + 30, 7, COLORS.cyan, "left");

    var canAfford = state.score >= item.cost;
    drawUiText(
      String(item.cost),
      cx + cardW - 10, cy + 14, 8,
      canAfford ? COLORS.gold : COLORS.red,
      "right"
    );
  }

  // Controls hint
  drawUiText("攻击键购买  冲刺键跳过", WIDTH * 0.5, startY + 3 * (cardH + gap) + 14, 8, COLORS.gold, "center");

  drawRangedEnergyBar(0, 0);
  drawEnergyBar(0, 0);
}

// ═══════════════════════════════════════════
// Main update & render dispatchers
// ═══════════════════════════════════════════

function update(dt) {
  if (state.mode === "title") {
    updateTitle(dt);
  } else if (state.mode === "playing") {
    updatePlaying(dt);
  } else if (state.mode === "paused") {
    updatePaused(dt);
  } else if (state.mode === "gameover") {
    updateGameOver(dt);
  } else if (state.mode === "shop") {
    updateShop(dt);
  }

  input.pressed.clear();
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
  } else if (state.mode === "shop") {
    drawShop();
  }
}
