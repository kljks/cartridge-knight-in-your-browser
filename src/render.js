"use strict";

// ═══════════════════════════════════════════
// Backdrop
// ═══════════════════════════════════════════

function drawBackdrop() {
  ctx.fillStyle = COLORS.night;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  for (var i = 0; i < stars.length; i += 1) {
    var star = stars[i];
    ctx.fillStyle = star.size === 2 ? COLORS.white : "#9acbe2";
    ctx.fillRect(Math.round(star.x), Math.round(star.y), star.size, star.size);
  }

  ctx.fillStyle = COLORS.sky;
  ctx.fillRect(0, FLOOR_TOP, WIDTH, HEIGHT - FLOOR_TOP);

  for (var y = FLOOR_TOP; y < FLOOR_BOTTOM; y += 16) {
    for (var x = FLOOR_LEFT; x < FLOOR_RIGHT; x += 16) {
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

// ═══════════════════════════════════════════
// Sprite drawing
// ═══════════════════════════════════════════

function drawPlayer(offsetX, offsetY) {
  if (player.invincible > 0 && Math.floor(player.blink) % 2 === 0 && state.mode === "playing") {
    return;
  }

  var x = player.x - 6;
  var y = player.y - 8;
  var facing = player.aimX >= 0 ? 1 : -1;
  var dashGlow = player.dashTimer > 0 ? COLORS.cyan : COLORS.shadow;
  var shieldColor = player.shieldFlash > 0 ? COLORS.white : COLORS.cyan;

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

  // Readiness indicators below player
  if (player.dashCooldown <= 0 && player.invincible <= 0) {
    drawPixelRect(player.x - 2, player.y + 6, 4, 1, COLORS.cyan, offsetX, offsetY);
  }
  if (player.meleeCooldown <= 0 && player.invincible <= 0) {
    drawPixelRect(player.x - 1, player.y + 8, 2, 2, COLORS.white, offsetX, offsetY);
  }

  // Melee slash arc
  if (player.meleeTimer > 0) {
    var w = player.meleeLevel;
    var slashLife = 1 - player.meleeTimer / 0.22;
    var fade = player.meleeTimer / 0.22;
    var range = (w === 1 ? 22 : w === 2 ? 26 : 30) + player.meleeRangeBonus;
    var arcHalf = w === 1 ? TAU / 8 : w === 2 ? TAU / 7 : TAU / 6;
    var aimAngle = angleFromVector(player.aimX, player.aimY);
    var sx = player.x;
    var sy = player.y - 4;

    ctx.globalAlpha = Math.min(1, fade * 2);

    // Outer arc sweep — dense dots along the arc
    var step = 0.06;
    for (var a = -arcHalf; a <= arcHalf; a += step) {
      var nearEdge = Math.abs(a) > arcHalf * 0.72;
      var r = range - 2;
      var ax = sx + Math.cos(aimAngle + a) * r;
      var ay = sy + Math.sin(aimAngle + a) * r;
      var dotColor = nearEdge ? COLORS.cyan : COLORS.white;
      drawPixelRect(Math.round(ax), Math.round(ay), 2, 2, dotColor, offsetX, offsetY);
    }

    // Mid arc — slightly smaller, brighter
    for (var b = -arcHalf * 0.8; b <= arcHalf * 0.8; b += step) {
      var mr = range * 0.72;
      var mx = sx + Math.cos(aimAngle + b) * mr;
      var my = sy + Math.sin(aimAngle + b) * mr;
      drawPixelRect(Math.round(mx), Math.round(my), 1, 2, COLORS.white, offsetX, offsetY);
    }

    // Center slash line — bright white
    for (var d = 5; d <= range; d += 5) {
      var cx = sx + Math.cos(aimAngle) * d;
      var cy = sy + Math.sin(aimAngle) * d;
      var lw = d > range * 0.7 ? 4 : 2;
      drawPixelRect(Math.round(cx - lw / 2), Math.round(cy - 1), lw, 2, COLORS.white, offsetX, offsetY);
    }

    // Impact flash at center
    if (slashLife < 0.15) {
      var flashAlpha = 1 - slashLife / 0.15;
      ctx.globalAlpha = flashAlpha;
      var fx = sx + Math.cos(aimAngle) * range * 0.55;
      var fy = sy + Math.sin(aimAngle) * range * 0.55;
      drawPixelRect(Math.round(fx - 3), Math.round(fy - 3), 6, 6, COLORS.white, offsetX, offsetY);
      drawPixelRect(Math.round(fx - 1), Math.round(fy - 1), 2, 2, COLORS.cyan, offsetX, offsetY);
    }

    ctx.globalAlpha = 1;
  }
}

function drawEnemy(enemy, offsetX, offsetY) {
  var x = enemy.x - enemy.size;
  var y = enemy.y - enemy.size;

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
    var bodyColor = enemy.stage === 2 ? "#6b1a4a" : COLORS.red;
    var eyeColor = enemy.stage === 2 ? COLORS.white : COLORS.gold;
    var flicker = enemy.stage === 2 && Math.sin(enemy.phase * 10) > 0.3;
    var stripeColor = (enemy.stage === 2 && flicker) ? COLORS.red : COLORS.magenta;

    drawPixelRect(x + 5, y + 24, 22, 3, COLORS.shadow, offsetX, offsetY);
    drawPixelRect(x + 7, y + 6, 18, 16, bodyColor, offsetX, offsetY);
    drawPixelRect(x + 3, y + 12, 26, 8, stripeColor, offsetX, offsetY);
    drawPixelRect(x + 10, y + 10, 4, 4, COLORS.white, offsetX, offsetY);
    drawPixelRect(x + 18, y + 10, 4, 4, COLORS.white, offsetX, offsetY);
    drawPixelRect(x + 10, y + 5, 4, 4, eyeColor, offsetX, offsetY);
    drawPixelRect(x + 18, y + 5, 4, 4, eyeColor, offsetX, offsetY);
    drawPixelRect(x + 12, y + 17, 8, 3, COLORS.white, offsetX, offsetY);
  }
}

function drawBullets(offsetX, offsetY) {
  for (var i = 0; i < bullets.length; i += 1) {
    var b = bullets[i];
    drawPixelRect(b.x - 1, b.y - 1, 3, 3, COLORS.white, offsetX, offsetY);
    drawPixelRect(b.x, b.y, 1, 1, COLORS.cyan, offsetX, offsetY);
  }

  for (var j = 0; j < enemyBullets.length; j += 1) {
    var eb = enemyBullets[j];
    drawPixelRect(eb.x - eb.size, eb.y - eb.size, eb.size * 2, eb.size * 2, eb.color, offsetX, offsetY);
  }
}

function drawParticles(offsetX, offsetY) {
  for (var i = 0; i < particles.length; i += 1) {
    var p = particles[i];
    var alpha = 1 - p.age / p.life;
    ctx.globalAlpha = alpha;
    drawPixelRect(p.x, p.y, p.size, p.size, p.color, offsetX, offsetY);
  }
  ctx.globalAlpha = 1;
}

function drawPowerups(offsetX, offsetY) {
  for (var i = 0; i < powerups.length; i += 1) {
    var powerup = powerups[i];
    var bobY = Math.sin(powerup.bob) * 2;
    var x = powerup.x - 6;
    var y = powerup.y - 6 + bobY;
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

// ═══════════════════════════════════════════
// HUD & Overlays
// ═══════════════════════════════════════════

function drawTopHud(offsetX, offsetY) {
  ctx.fillStyle = "rgba(8, 17, 31, 0.86)";
  ctx.fillRect(14 + offsetX, 8 + offsetY, WIDTH - 28, 16);
  ctx.strokeStyle = "rgba(241, 184, 91, 0.55)";
  ctx.strokeRect(14.5 + offsetX, 8.5 + offsetY, WIDTH - 29, 15);

  // Left group — score, wave, weapon stars
  drawUiText("分 " + String(state.score).padStart(6, "0"), 20 + offsetX, 11 + offsetY, 8, COLORS.white);
  drawUiText("波 " + String(state.wave).padStart(2, "0"), 92 + offsetX, 11 + offsetY, 8, COLORS.white);
  var starsText = player.meleeLevel === 1 ? "★" : player.meleeLevel === 2 ? "★★" : "★★★";
  drawUiText(starsText, 130 + offsetX, 10 + offsetY, 9, COLORS.gold);
  if (player.rangedLevel > 0) {
    drawUiText("远" + player.rangedLevel, 156 + offsetX, 11 + offsetY, 7, COLORS.cyan);
  }

  // Right group — best, lives, shield
  drawUiText("高 " + String(state.best).padStart(6, "0"), 170 + offsetX, 11 + offsetY, 8, COLORS.white);
  drawUiText("命" + state.lives, 234 + offsetX, 11 + offsetY, 8, COLORS.white);
  drawUiText("盾" + player.shield, 260 + offsetX, 11 + offsetY, 8, COLORS.cyan);
  if (state.energy >= state.energyMax) {
    drawUiText("极", 286 + offsetX, 10 + offsetY, 9, COLORS.gold);
  }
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

function drawEnergyBar(offsetX, offsetY) {
  var barX = 58 + offsetX;
  var barY = HEIGHT - 26 + offsetY;
  var barW = WIDTH - 116;
  var barH = 6;
  var ratio = state.energy / state.energyMax;

  ctx.fillStyle = "rgba(0, 0, 0, 0.65)";
  ctx.fillRect(barX, barY, barW, barH);

  var fillColor = ratio >= 1 ? COLORS.gold : COLORS.blue;
  if (ratio > 0) {
    ctx.fillStyle = fillColor;
    ctx.fillRect(barX + 1, barY + 1, (barW - 2) * ratio, barH - 2);
    if (ratio >= 1) {
      ctx.fillStyle = "rgba(255, 255, 255, " + (0.3 + Math.sin(blinkTimer * 8) * 0.2) + ")";
      ctx.fillRect(barX + 1, barY + 1, barW - 2, barH - 2);
    }
  }

  ctx.strokeStyle = ratio >= 1 ? COLORS.gold : "rgba(79, 125, 215, 0.5)";
  ctx.strokeRect(barX + 0.5, barY + 0.5, barW - 1, barH - 1);

  if (ratio >= 1 && isBlinkingVisible(6)) {
    drawUiText("极", barX - 6, barY - 3, 7, COLORS.gold, "right");
    drawUiText("按 E 释放", barX + barW + 6, barY - 3, 7, COLORS.gold, "left");
  }
}

function drawFlashOverlay() {
  if (flashTimer > 0) {
    ctx.fillStyle = "rgba(255, 255, 255, " + (flashTimer * 2.2) + ")";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }
}

function drawRangedEnergyBar(offsetX, offsetY) {
  if (player.rangedLevel <= 0) { return; }
  var barX = 58 + offsetX;
  var barY = HEIGHT - 34 + offsetY;
  var barW = WIDTH - 116;
  var barH = 4;
  var ratio = state.rangedEnergy / state.rangedEnergyMax;

  ctx.fillStyle = "rgba(0, 0, 0, 0.65)";
  ctx.fillRect(barX, barY, barW, barH);

  if (ratio > 0) {
    ctx.fillStyle = COLORS.cyan;
    ctx.fillRect(barX + 1, barY + 1, (barW - 2) * ratio, barH - 2);
  }

  ctx.strokeStyle = "rgba(103, 209, 223, 0.45)";
  ctx.strokeRect(barX + 0.5, barY + 0.5, barW - 1, barH - 1);
}

function updateStars(dt) {
  for (var i = 0; i < stars.length; i += 1) {
    var star = stars[i];
    star.y += star.speed * dt;
    if (star.y > HEIGHT) {
      star.y = -2;
      star.x = Math.random() * WIDTH;
    }
  }
}
