"use strict";

// ═══════════════════════════════════════════
// Entity arrays
// ═══════════════════════════════════════════

var bullets = [];
var enemyBullets = [];
var enemies = [];
var particles = [];
var powerups = [];

// ═══════════════════════════════════════════
// Player
// ═══════════════════════════════════════════

var player = {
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
  meleeLevel: 1,
  rangedLevel: 0,
  blink: 0,
  shield: 0,
  shieldFlash: 0,
  meleeCooldown: 0,
  meleeTimer: 0,
  meleeDmgBonus: 0,
  meleeRangeBonus: 0,
  meleeSpdBonus: 0
};

function placePlayerInSafeZone() {
  player.x = WIDTH * 0.5;
  player.y = HEIGHT * 0.72;
  player.vx = 0;
  player.vy = 0;
  player.dashTimer = 0;
}

function clearCombatState() {
  bullets.length = 0;
  enemyBullets.length = 0;
  enemies.length = 0;
  particles.length = 0;
  powerups.length = 0;
}

function firePlayerShots() {
  if (player.rangedLevel <= 0) { return; }
  if (state.rangedEnergy < 20) { return; }

  state.rangedEnergy -= 20;

  var baseAngle = angleFromVector(player.aimX, player.aimY);
  var spreads;
  if (player.rangedLevel === 1) {
    spreads = [0];
  } else if (player.rangedLevel === 2) {
    spreads = [-0.15, 0.15];
  } else {
    spreads = [-0.24, 0, 0.24];
  }

  for (var i = 0; i < spreads.length; i += 1) {
    var angle = baseAngle + spreads[i];
    bullets.push({
      x: player.x,
      y: player.y - 4,
      vx: Math.cos(angle) * 140,
      vy: Math.sin(angle) * 140,
      life: 1.05
    });
  }

  player.shotCooldown = player.rangedLevel >= 3 ? 0.2 : 0.25;
  playTone(622, 0.06, "square", 0.03, 520);
}

function tryDash(moveX, moveY) {
  if (player.dashCooldown > 0 || (moveX === 0 && moveY === 0)) {
    return;
  }

  var dir = normalize(moveX, moveY);
  player.vx = dir.x * 220;
  player.vy = dir.y * 220;
  player.dashTimer = 0.18;
  player.dashCooldown = 1.15;
  player.invincible = Math.max(player.invincible, 0.28);
  spawnParticle(player.x, player.y, COLORS.cyan, 10, 36);
  playTone(240, 0.11, "triangle", 0.04, 110);
}

function performMelee() {
  var w = player.meleeLevel;
  // Weakened base stats + shop bonuses
  var damage = (w >= 3 ? 2 : 1) + player.meleeDmgBonus;
  var arcHalf = (w === 1 ? TAU / 8 : w === 2 ? TAU / 7 : TAU / 6);
  var range = (w === 1 ? 22 : w === 2 ? 26 : 30) + player.meleeRangeBonus;
  var cooldown = (w === 1 ? 0.5 : w === 2 ? 0.44 : 0.38) - player.meleeSpdBonus;
  var knockDist = (w === 1 ? 30 : w === 2 ? 38 : 46) + player.meleeRangeBonus;
  var knockVel = (w === 1 ? 38 : w === 2 ? 46 : 54) + player.meleeRangeBonus * 0.6;

  player.meleeCooldown = Math.max(0.18, cooldown);
  player.meleeTimer = 0.22;
  playTone(180, 0.12, "square", 0.04, 90);

  var aimAngle = angleFromVector(player.aimX, player.aimY);
  var hitCount = 0;

  for (var i = enemies.length - 1; i >= 0; i -= 1) {
    var enemy = enemies[i];
    var hitRadius = enemy.size * 0.6;
    var dist = Math.hypot(enemy.x - player.x, enemy.y - player.y);
    if (dist > range + hitRadius) { continue; }

    var toEnemy = angleFromVector(enemy.x - player.x, enemy.y - player.y);
    var diff = toEnemy - aimAngle;
    while (diff > Math.PI) { diff -= TAU; }
    while (diff < -Math.PI) { diff += TAU; }
    if (Math.abs(diff) > arcHalf) { continue; }

    enemy.hp -= damage;
    checkBossStage(enemy);
    hitCount += 1;
    spawnParticle(enemy.x, enemy.y, COLORS.white, 7, 36);
    if (enemy.type !== "boss") {
      var knock = normalize(enemy.x - player.x, enemy.y - player.y);
      enemy.x = clamp(enemy.x + knock.x * knockDist, FLOOR_LEFT + 6, FLOOR_RIGHT - 6);
      enemy.y = clamp(enemy.y + knock.y * knockDist, FLOOR_TOP + 8, FLOOR_BOTTOM - 6);
      enemy.vx += knock.x * knockVel;
      enemy.vy += knock.y * knockVel;
    }

    if (enemy.hp <= 0) {
      addScore(enemy.score);
      addEnergy(enemy.energy);
      screenShake = Math.max(screenShake, enemy.type === "boss" ? 14 : 5);
      spawnParticle(
        enemy.x, enemy.y,
        enemy.type === "boss" ? COLORS.magenta : COLORS.gold,
        enemy.type === "boss" ? 22 : 8,
        enemy.type === "boss" ? 58 : 28
      );
      maybeDropPowerup(enemy);
      enemies.splice(i, 1);
      playTone(
        enemy.type === "boss" ? 82 : 240,
        enemy.type === "boss" ? 0.2 : 0.08,
        enemy.type === "boss" ? "sawtooth" : "triangle",
        enemy.type === "boss" ? 0.06 : 0.04,
        enemy.type === "boss" ? 52 : 180
      );
    }
  }

  // Hit feedback
  if (hitCount > 0) {
    screenShake = Math.max(screenShake, 2);
    flashTimer = Math.max(flashTimer, 0.06);
    // Slash trail particles along the arc
    for (var si = 0; si < 6; si += 1) {
      var spAngle = aimAngle + randomRange(-arcHalf, arcHalf);
      var spDist = range * randomRange(0.3, 0.9);
      var spx = player.x + Math.cos(spAngle) * spDist;
      var spy = player.y - 4 + Math.sin(spAngle) * spDist;
      spawnParticle(spx, spy, COLORS.white, 2, 18);
    }
  }

  // Level 2+: destroy or reflect enemy projectiles
  if (w >= 2) {
    for (var bi = enemyBullets.length - 1; bi >= 0; bi -= 1) {
      var eb = enemyBullets[bi];
      var bdist = Math.hypot(eb.x - player.x, eb.y - player.y);
      if (bdist > range + 12) { continue; }

      var toBullet = angleFromVector(eb.x - player.x, eb.y - player.y);
      var bdiff = toBullet - aimAngle;
      while (bdiff > Math.PI) { bdiff -= TAU; }
      while (bdiff < -Math.PI) { bdiff += TAU; }
      if (Math.abs(bdiff) > arcHalf) { continue; }

      enemyBullets.splice(bi, 1);
      if (w >= 3) {
        bullets.push({
          x: eb.x,
          y: eb.y,
          vx: Math.cos(aimAngle) * 150,
          vy: Math.sin(aimAngle) * 150,
          life: 0.72
        });
        spawnParticle(eb.x, eb.y, COLORS.cyan, 4, 24);
        playTone(520, 0.07, "square", 0.03, 340);
      } else {
        spawnParticle(eb.x, eb.y, COLORS.white, 3, 16);
        playTone(400, 0.05, "square", 0.02, 220);
      }
    }
  }

  // Level 3: blade wave projectiles
  if (w >= 3) {
    for (var j = -1; j <= 1; j += 2) {
      var waveAngle = aimAngle + j * 0.18;
      bullets.push({
        x: player.x + Math.cos(waveAngle) * 16,
        y: player.y + Math.sin(waveAngle) * 16,
        vx: Math.cos(waveAngle) * 120,
        vy: Math.sin(waveAngle) * 120,
        life: 0.25
      });
    }
    playTone(260, 0.06, "triangle", 0.03, 140);
  }
}

function triggerUltimate() {
  state.energy = 0;
  updateHud();

  // Damage all enemies
  for (var ui = enemies.length - 1; ui >= 0; ui -= 1) {
    var ue = enemies[ui];
    ue.hp -= 3;
    checkBossStage(ue);
    spawnParticle(ue.x, ue.y, COLORS.white, 2, 20);
    if (ue.hp <= 0) {
      addScore(ue.score);
      addEnergy(ue.energy);
      spawnParticle(ue.x, ue.y, COLORS.gold, 8, 28);
      maybeDropPowerup(ue);
      enemies.splice(ui, 1);
      playTone(240, 0.06, "triangle", 0.03, 160);
    }
  }

  // Time-stop: freeze enemies and enemy bullets
  freezeTimer = 1.6;
  player.invincible = 1.6;
  flashTimer = 0.22;
  screenShake = Math.max(screenShake, 4);
  spawnParticle(player.x, player.y, COLORS.white, 20, 40);
  spawnParticle(player.x, player.y, COLORS.cyan, 12, 32);

  // Rising jingle
  playTone(392, 0.08, "square", 0.04, 200);
  playTone(523, 0.08, "square", 0.04, 260);
  playTone(659, 0.1, "square", 0.05, 300);
  playTone(784, 0.14, "square", 0.06, 360);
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
    screenShake = Math.max(screenShake, 10);

    // Shield counter-attack — AoE blast around player
    spawnParticle(player.x, player.y, COLORS.cyan, 24, 48);
    for (var si = enemies.length - 1; si >= 0; si -= 1) {
      var e = enemies[si];
      if (distanceSquared(player, e) > 3600) { continue; } // 60px radius
      e.hp -= 2;
      checkBossStage(e);
      var knockDir = normalize(e.x - player.x, e.y - player.y);
      e.x = clamp(e.x + knockDir.x * 34, FLOOR_LEFT + 6, FLOOR_RIGHT - 6);
      e.y = clamp(e.y + knockDir.y * 34, FLOOR_TOP + 8, FLOOR_BOTTOM - 6);
      e.vx += knockDir.x * 42;
      e.vy += knockDir.y * 42;
      spawnParticle(e.x, e.y, COLORS.white, 4, 28);
      if (e.hp <= 0) {
        addScore(e.score);
        addEnergy(e.energy);
        spawnParticle(e.x, e.y, COLORS.gold, 8, 28);
        maybeDropPowerup(e);
        enemies.splice(si, 1);
        playTone(240, 0.08, "triangle", 0.04, 180);
      }
    }

    playTone(760, 0.12, "square", 0.05, 360);
    playTone(110, 0.14, "sawtooth", 0.03, 60);
    updateHud();
    return;
  }

  state.lives -= 1;
  player.meleeLevel = Math.max(1, player.meleeLevel - 1);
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

function updatePlayer(dt) {
  var moveX = 0;
  var moveY = 0;

  if (isHeld("left"))  { moveX -= 1; }
  if (isHeld("right")) { moveX += 1; }
  if (isHeld("up"))    { moveY -= 1; }
  if (isHeld("down"))  { moveY += 1; }

  if (mouseOnCanvas) {
    var mouseDir = normalize(mouseX - player.x, mouseY - player.y);
    player.aimX = mouseDir.x;
    player.aimY = mouseDir.y;
  } else if (moveX !== 0 || moveY !== 0) {
    var dir = normalize(moveX, moveY);
    moveX = dir.x;
    moveY = dir.y;
    player.aimX = dir.x;
    player.aimY = dir.y;
  }

  if (wasPressed("dash")) {
    tryDash(moveX, moveY);
  }

  if ((wasPressed("melee") || isHeld("melee")) && player.meleeCooldown <= 0) {
    performMelee();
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
  player.meleeCooldown = Math.max(0, player.meleeCooldown - dt);
  player.meleeTimer = Math.max(0, player.meleeTimer - dt);
  player.invincible = Math.max(0, player.invincible - dt);
  player.shieldFlash = Math.max(0, player.shieldFlash - dt);
  player.blink += dt * 12;

  if (isHeld("fire") && player.shotCooldown <= 0) {
    firePlayerShots();
  }
}

// ═══════════════════════════════════════════
// Enemies
// ═══════════════════════════════════════════

function maybeDropPowerup(enemy) {
  if (enemy.type === "boss") {
    spawnPowerup(enemy.x, enemy.y, "star");
    spawnPowerup(enemy.x + 10, enemy.y - 6, "shield");
    if (state.lives <= 3) {
      spawnPowerup(enemy.x - 12, enemy.y - 6, "heart");
    }
    return;
  }

  var roll = Math.random();
  if (roll < 0.05) {
    spawnPowerup(enemy.x, enemy.y, "star");
  } else if (roll < 0.08) {
    spawnPowerup(enemy.x, enemy.y, "heart");
  } else if (roll < 0.11) {
    spawnPowerup(enemy.x, enemy.y, "shield");
  }
}

function spawnEnemy() {
  var bossWave = state.wave % 5 === 0;
  var side = Math.floor(Math.random() * 4);
  var x = 0;
  var y = 0;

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

  var speedMult = state.slowNextWave ? 0.8 : 1;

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
      score: 400,
      energy: 30,
      stage: 1,
      dashCooldown: 2.8,
      cooldown: 1.1,
      phase: Math.random() * TAU
    });
    return;
  }

  var roll = Math.random();
  var enemy;
  if (state.wave >= 4 && roll > 0.78) {
    enemy = {
      type: "mage",
      x: x, y: y, vx: 0, vy: 0,
      hp: 2 + Math.floor(state.wave / 4),
      maxHp: 2 + Math.floor(state.wave / 4),
      size: 10,
      speed: (22 + state.wave * 0.9) * speedMult,
      score: 50,
      energy: 7,
      cooldown: randomRange(0.8, 1.6),
      phase: Math.random() * TAU
    };
  } else if (state.wave >= 2 && roll > 0.5) {
    enemy = {
      type: "bat",
      x: x, y: y, vx: 0, vy: 0,
      hp: 1, maxHp: 1,
      size: 8,
      speed: (34 + state.wave * 1.3) * speedMult,
      score: 30,
      energy: 4,
      cooldown: 0,
      phase: Math.random() * TAU
    };
  } else if (state.wave >= 3 && roll > 0.3) {
    enemy = {
      type: "shell",
      x: x, y: y, vx: 0, vy: 0,
      hp: 3 + Math.floor(state.wave / 5),
      maxHp: 3 + Math.floor(state.wave / 5),
      size: 11,
      speed: (18 + state.wave * 0.65) * speedMult,
      score: 60,
      energy: 5,
      cooldown: randomRange(1.2, 2.1),
      phase: Math.random() * TAU
    };
  } else {
    enemy = {
      type: "slime",
      x: x, y: y, vx: 0, vy: 0,
      hp: 1 + Math.floor(state.wave / 6),
      maxHp: 1 + Math.floor(state.wave / 6),
      size: 9,
      speed: (24 + state.wave) * speedMult,
      score: 20,
      energy: 4,
      cooldown: 0,
      phase: Math.random() * TAU
    };
  }

  enemies.push(enemy);
}

function checkBossStage(enemy) {
  if (enemy.type !== "boss" || enemy.stage !== 1) { return; }
  if (enemy.hp > enemy.maxHp * 0.5) { return; }

  enemy.stage = 2;
  enemy.size = 18;
  enemy.invincible = 0.5;
  flashTimer = 0.35;
  screenShake = Math.max(screenShake, 20);
  spawnParticle(enemy.x, enemy.y, COLORS.red, 30, 60);
  playTone(60, 0.4, "sawtooth", 0.1, 40);
  playTone(90, 0.3, "square", 0.08, 60);
}

function fireEnemyShot(enemy, speed, size, color) {
  var dir = normalize(player.x - enemy.x, player.y - enemy.y);
  enemyBullets.push({
    x: enemy.x,
    y: enemy.y,
    vx: dir.x * speed,
    vy: dir.y * speed,
    size: size,
    color: color,
    life: 2.8
  });
}

function updateEnemies(dt) {
  var frozen = freezeTimer > 0;

  for (var index = enemies.length - 1; index >= 0; index -= 1) {
    if (index >= enemies.length) { continue; }
    var enemy = enemies[index];

    if (!frozen) {
      enemy.cooldown -= dt;
      enemy.phase += dt * 4;

      if (enemy.type === "slime") {
        var dirSlime = normalize(player.x - enemy.x, player.y - enemy.y);
        enemy.vx = dirSlime.x * enemy.speed;
        enemy.vy = dirSlime.y * enemy.speed + Math.sin(enemy.phase) * 4;
      } else if (enemy.type === "bat") {
        var dirBat = normalize(player.x - enemy.x, player.y - enemy.y);
        enemy.vx = dirBat.x * enemy.speed + Math.sin(enemy.phase * 2.2) * 18;
        enemy.vy = dirBat.y * enemy.speed + Math.cos(enemy.phase * 2.2) * 18;
      } else if (enemy.type === "shell") {
        var dirShell = normalize(player.x - enemy.x, player.y - enemy.y);
        var burst = enemy.cooldown < 0.35 ? 1.95 : 1;
        enemy.vx = dirShell.x * enemy.speed * burst;
        enemy.vy = dirShell.y * enemy.speed * burst;
        if (enemy.cooldown <= 0) {
          enemy.cooldown = randomRange(1.35, 2.15);
          playTone(140, 0.05, "square", 0.018, 110);
        }
      } else if (enemy.type === "mage") {
        var dirMage = normalize(player.x - enemy.x, player.y - enemy.y);
        var dist = Math.hypot(player.x - enemy.x, player.y - enemy.y);
        var desired = dist > 86 ? 1 : -0.7;
        enemy.vx = dirMage.x * enemy.speed * desired + Math.cos(enemy.phase) * 8;
        enemy.vy = dirMage.y * enemy.speed * desired + Math.sin(enemy.phase) * 8;
        if (enemy.cooldown <= 0) {
          enemy.cooldown = randomRange(1.1, 1.9);
          fireEnemyShot(enemy, 70 + state.wave * 2, 3, COLORS.magenta);
          playTone(300, 0.08, "square", 0.025, 190);
        }
      } else if (enemy.type === "boss") {
        var dirBoss = normalize(player.x - enemy.x, player.y - enemy.y);
        enemy.invincible = Math.max(0, enemy.invincible - dt);

        if (enemy.stage === 1) {
          // P1: slow track + 8-way ring shot
          enemy.vx = dirBoss.x * (14 + Math.sin(enemy.phase) * 4);
          enemy.vy = dirBoss.y * 12 + Math.cos(enemy.phase * 0.7) * 8;
          if (enemy.cooldown <= 0) {
            enemy.cooldown = 1.15;
            for (var shot = 0; shot < 8; shot += 1) {
              var angle = (shot / 8) * TAU + enemy.phase * 0.3;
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
        } else {
          // P2: faster track + 5-way fan + dash
          enemy.dashCooldown -= dt;

          if (enemy.dashTimer > 0) {
            // Dashing — lock direction
            enemy.dashTimer -= dt;
            enemy.vx = enemy._dashDirX * 180;
            enemy.vy = enemy._dashDirY * 180;
          } else {
            // Normal movement — 1.4x speed
            enemy.vx = dirBoss.x * (20 + Math.sin(enemy.phase) * 6);
            enemy.vy = dirBoss.y * 18 + Math.cos(enemy.phase * 0.7) * 10;

            // 5-way fan shot toward player
            if (enemy.cooldown <= 0) {
              enemy.cooldown = 0.9;
              var baseAngle = angleFromVector(dirBoss.x, dirBoss.y);
              for (var si = -2; si <= 2; si += 1) {
                var fa = baseAngle + si * 0.15;
                enemyBullets.push({
                  x: enemy.x,
                  y: enemy.y,
                  vx: Math.cos(fa) * 72,
                  vy: Math.sin(fa) * 72,
                  size: 4,
                  color: COLORS.magenta,
                  life: 3.1
                });
              }
              playTone(110, 0.14, "sawtooth", 0.05, 88);
            }

            // Dash attack
            if (enemy.dashCooldown <= 0 && enemy.dashTimer <= 0) {
              enemy.dashTimer = 0.25;
              enemy.dashCooldown = 2.8;
              enemy._dashDirX = dirBoss.x;
              enemy._dashDirY = dirBoss.y;
              spawnParticle(enemy.x, enemy.y, COLORS.magenta, 6, 30);
              playTone(140, 0.1, "square", 0.04, 100);
            }
          }
        }
      }

      enemy.x += enemy.vx * dt;
      enemy.y += enemy.vy * dt;
      enemy.x = clamp(enemy.x, FLOOR_LEFT + 6, FLOOR_RIGHT - 6);
      enemy.y = clamp(enemy.y, FLOOR_TOP + 8, FLOOR_BOTTOM - 6);
    }

    var hitRadius = enemy.size + 6;
    if (distanceSquared(enemy, player) <= hitRadius * hitRadius) {
      hurtPlayer();
    }
  }
}

// ═══════════════════════════════════════════
// Bullets
// ═══════════════════════════════════════════

function updateBullets(dt) {
  for (var index = bullets.length - 1; index >= 0; index -= 1) {
    var bullet = bullets[index];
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

    for (var enemyIndex = enemies.length - 1; enemyIndex >= 0; enemyIndex -= 1) {
      var enemy = enemies[enemyIndex];
      var radius = enemy.size + 3;
      if (distanceSquared(bullet, enemy) <= radius * radius) {
        bullets.splice(index, 1);
        enemy.hp -= 1;
        checkBossStage(enemy);
        spawnParticle(bullet.x, bullet.y, COLORS.white, 3, 24);
        if (enemy.type === "boss") {
          playTone(130, 0.05, "square", 0.022, 110);
          flashTimer = Math.max(flashTimer, 0.05);
        }
        if (enemy.hp <= 0) {
          addScore(enemy.score);
          addEnergy(enemy.energy);
          screenShake = Math.max(screenShake, enemy.type === "boss" ? 14 : 6);
          spawnParticle(
            enemy.x, enemy.y,
            enemy.type === "boss" ? COLORS.magenta : COLORS.gold,
            enemy.type === "boss" ? 22 : 10,
            enemy.type === "boss" ? 58 : 34
          );
          maybeDropPowerup(enemy);
          enemies.splice(enemyIndex, 1);
          playTone(
            enemy.type === "boss" ? 82 : 240,
            enemy.type === "boss" ? 0.2 : 0.08,
            enemy.type === "boss" ? "sawtooth" : "triangle",
            enemy.type === "boss" ? 0.06 : 0.04,
            enemy.type === "boss" ? 52 : 180
          );
        }
        break;
      }
    }
  }
}

function updateEnemyBullets(dt) {
  var frozen = freezeTimer > 0;

  for (var index = enemyBullets.length - 1; index >= 0; index -= 1) {
    var bullet = enemyBullets[index];
    if (!bullet) {
      continue;
    }

    if (!frozen) {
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
    }

    if (distanceSquared(bullet, player) <= 110) {
      enemyBullets.splice(index, 1);
      hurtPlayer();
      break;
    }
  }
}

// ═══════════════════════════════════════════
// Particles
// ═══════════════════════════════════════════

function spawnParticle(x, y, color, count, force) {
  for (var index = 0; index < count; index += 1) {
    var angle = Math.random() * TAU;
    var speed = force * (0.45 + Math.random() * 0.8);
    particles.push({
      x: x,
      y: y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.28 + Math.random() * 0.35,
      age: 0,
      color: color,
      size: Math.random() > 0.5 ? 2 : 1
    });
  }
}

function updateParticles(dt) {
  for (var index = particles.length - 1; index >= 0; index -= 1) {
    var particle = particles[index];
    particle.age += dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 26 * dt;
    if (particle.age >= particle.life) {
      particles.splice(index, 1);
    }
  }
}

// ═══════════════════════════════════════════
// Powerups
// ═══════════════════════════════════════════

function spawnPowerup(x, y, type) {
  powerups.push({
    type: type,
    x: x,
    y: y,
    vy: 0,
    bob: Math.random() * TAU,
    life: 8.5
  });
}

function updatePowerups(dt) {
  for (var index = powerups.length - 1; index >= 0; index -= 1) {
    var powerup = powerups[index];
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
        player.meleeLevel = Math.min(3, player.meleeLevel + 1);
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
