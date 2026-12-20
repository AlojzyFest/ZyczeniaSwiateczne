(function (global) {
  "use strict";

  const XmasGame = (global.XmasGame = global.XmasGame || {});
  const CONFIG = XmasGame.CONFIG;
  const Sprites = XmasGame.Sprites;
  const Audio = XmasGame.Audio;

  const W = CONFIG.LOGICAL_WIDTH;   // 540
  const H = CONFIG.LOGICAL_HEIGHT;  // 960
  const TARGET = CONFIG.TARGET_SCORE;
  const GP = CONFIG.GAMEPLAY;

  // Pozycje dopasowane dokładnie do ilustracji assets/bg_scene.jpg
  const BALCONY_FEET_Y = 278;
  const BASKET_W = 148;
  const BASKET_H = 104;
  const BASKET_Y = 824;
  const PARENTS_FEET_Y = 936;

  const BOY_H = 138;
  const GIRL_H = 122;
  const DAD_H = 252;
  const MOM_H = 218;

  // Proporcje podziału talii/bioder dla płynnej artykulacji nóg i tułowia
  const HIP_RATIOS = {
    boy: 0.64,
    girl: 0.72,
    dad: 0.58,
    mom: 0.70
  };

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const loadingOverlay = document.getElementById("loading-overlay");
  const loadingBarFill = document.getElementById("loading-bar-fill");
  const startOverlay = document.getElementById("start-overlay");
  const wishesOverlay = document.getElementById("wishes-overlay");
  const startBtn = document.getElementById("start-btn");
  const replayBtn = document.getElementById("replay-btn");
  const muteBtn = document.getElementById("mute-btn");

  let assetsReady = false;
  let state = "LOADING"; // LOADING | START | PLAYING | FINALE | WISHES
  let totalTime = 0;
  let playTime = 0;
  let finaleTime = 0;
  let wishesShown = false;

  const scores = { health: 0, luck: 0, money: 0 };
  const meterFlashRed = { health: 0, luck: 0, money: 0 };
  const meterFlashGold = { health: 0, luck: 0, money: 0 };

  const basket = {
    centerX: W / 2,
    prevX: W / 2,
    targetX: W / 2,
    tilt: 0,
    pointerActive: false,
    freezeTimer: 0,
    bounceTimer: 0
  };

  const keys = { left: false, right: false };

  function makeChild(x, minX, maxX, dir, speed, phase) {
    return {
      centerX: x,
      minX,
      maxX,
      dir,
      turnScale: 1,
      speed,
      walkPhase: phase,
      lastStepIndex: 0,
      throwStage: "idle", // idle | anticipate | release
      stageTimer: 0,
      pendingDrop: null
    };
  }

  const boy = makeChild(165, 112, 245, 1, 64, 0);
  const girl = makeChild(375, 295, 428, -1, 58, 1.5);

  let nextThrower = "boy";
  let spawnTimer = 0.45;
  let obstacleCooldown = 0;
  let shakeTimer = 0;
  let fireworkTimer = 0;
  let hugSfxPlayed = false;
  let jumpSfxPlayed = false;
  let parentStepAccum = 0;

  const items = [];
  const particles = [];
  const popups = [];
  const snow = [];
  const bokeh = [];
  const twinkles = [];

  function setupRetinaCanvas() {
    const dpr = Math.min(2.5, global.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
  }

  function initAtmosphere() {
    snow.length = 0;
    for (let i = 0; i < 68; i++) {
      const layer = i % 3;
      snow.push({
        x: Math.random() * W,
        y: Math.random() * H,
        vy:
          layer === 0
            ? 32 + Math.random() * 20
            : layer === 1
            ? 58 + Math.random() * 30
            : 88 + Math.random() * 40,
        vx: (Math.random() - 0.5) * 18,
        r:
          layer === 0
            ? 1.5 + Math.random() * 1
            : layer === 1
            ? 2.5 + Math.random() * 1.4
            : 4 + Math.random() * 2.2,
        alpha: layer === 0 ? 0.35 : layer === 1 ? 0.65 : 0.85,
        phase: Math.random() * Math.PI * 2
      });
    }

    bokeh.length = 0;
    for (let i = 0; i < 16; i++) {
      bokeh.push({
        x: Math.random() * W,
        y: 120 + Math.random() * 760,
        r: 10 + Math.random() * 22,
        vy: -6 - Math.random() * 10,
        phase: Math.random() * Math.PI * 2,
        color:
          i % 3 === 0
            ? "255, 224, 138"
            : i % 3 === 1
            ? "168, 240, 255"
            : "255, 198, 130"
      });
    }

    // Delikatne migoczące światełka na balkonie i choinkach
    twinkles.length = 0;
    const balconyPoints = [
      [42, 304], [108, 300], [176, 306], [248, 298], [322, 306], [392, 300], [462, 306], [508, 302]
    ];
    const treePoints = [
      [20, 560], [42, 622], [28, 695], [56, 755],
      [518, 562], [496, 624], [512, 698], [486, 760]
    ];
    balconyPoints.concat(treePoints).forEach(([x, y], i) => {
      twinkles.push({
        x,
        y,
        phase: i * 0.9,
        speed: 2.2 + (i % 4) * 0.65,
        size: i < balconyPoints.length ? 8 : 10
      });
    });
  }

  function applyWishesCopy() {
    const recipient = XmasGame.getRecipientFromUrl();
    const startRecEl = document.getElementById("start-recipient");
    const wishRecEl = document.getElementById("wishes-recipient");
    const wishTitleEl = document.getElementById("wishes-title");
    const wishBodyEl = document.getElementById("wishes-body");
    const wishSigEl = document.getElementById("wishes-signature");

    if (recipient) {
      const label = `${CONFIG.WISHES.recipientPrefix} ${recipient}!`;
      if (startRecEl) {
        startRecEl.textContent = label;
        startRecEl.hidden = false;
      }
      if (wishRecEl) {
        wishRecEl.textContent = label;
        wishRecEl.hidden = false;
      }
    } else {
      if (startRecEl) startRecEl.hidden = true;
      if (wishRecEl) wishRecEl.hidden = true;
    }

    if (wishTitleEl) wishTitleEl.textContent = CONFIG.WISHES.title;
    if (wishBodyEl) wishBodyEl.textContent = CONFIG.WISHES.body;
    if (wishSigEl) wishSigEl.textContent = CONFIG.WISHES.signature;
  }

  function resetGameState() {
    scores.health = 0;
    scores.luck = 0;
    scores.money = 0;
    meterFlashRed.health = 0;
    meterFlashRed.luck = 0;
    meterFlashRed.money = 0;
    meterFlashGold.health = 0;
    meterFlashGold.luck = 0;
    meterFlashGold.money = 0;

    playTime = 0;
    finaleTime = 0;
    wishesShown = false;
    hugSfxPlayed = false;
    jumpSfxPlayed = false;
    fireworkTimer = 0;
    shakeTimer = 0;
    parentStepAccum = 0;

    basket.centerX = W / 2;
    basket.prevX = W / 2;
    basket.targetX = W / 2;
    basket.tilt = 0;
    basket.pointerActive = false;
    basket.freezeTimer = 0;
    basket.bounceTimer = 0;

    Object.assign(boy, makeChild(165, 112, 245, 1, 64, 0));
    Object.assign(girl, makeChild(375, 295, 428, -1, 58, 1.5));

    nextThrower = "boy";
    spawnTimer = 0.42;
    obstacleCooldown = 0;

    items.length = 0;
    particles.length = 0;
    popups.length = 0;
  }

  function startPlaying() {
    if (!assetsReady) return;
    Audio.unlock();
    resetGameState();
    state = "PLAYING";
    startOverlay.hidden = true;
    wishesOverlay.hidden = true;
    Audio.playGameMusic();
  }

  function startFinale() {
    if (state === "FINALE" || state === "WISHES") return;
    state = "FINALE";
    startOverlay.hidden = true;
    finaleTime = 0;
    wishesShown = false;
    hugSfxPlayed = false;
    jumpSfxPlayed = false;
    fireworkTimer = 0.15;
    parentStepAccum = 0;
    popups.length = 0;
    boy.throwStage = "idle";
    girl.throwStage = "idle";
    boy.pendingDrop = null;
    girl.pendingDrop = null;

    for (const item of items) {
      spawnBurst(item.x, item.y, "#ffe066", 12, 130);
    }
    items.length = 0;

    Audio.sfxMeterFull();
    Audio.playFinaleMusic();
  }

  // =========================================================================
  // CZĄSTECZKI, FAJERWERKI I NAPISY
  // =========================================================================

  function spawnBurst(x, y, color, count, speedMax, gravity, isHeart) {
    const grav = gravity === undefined ? 150 : gravity;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const spd = (0.35 + Math.random() * 0.65) * (speedMax || 150);
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 28,
        gravity: grav,
        life: 0.55 + Math.random() * 0.55,
        maxLife: 1.1,
        color,
        size: isHeart ? 18 + Math.random() * 10 : 2.5 + Math.random() * 3.5,
        kind: isHeart ? "heart" : "spark"
      });
    }
  }

  function spawnSnowPuff(x, y, count) {
    for (let i = 0; i < count; i++) {
      particles.push({
        x: x + (Math.random() - 0.5) * 20,
        y: y - Math.random() * 4,
        vx: (Math.random() - 0.5) * 48,
        vy: -14 - Math.random() * 28,
        gravity: 40,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
        color: "#eef8ff",
        size: 3 + Math.random() * 4,
        kind: "smoke"
      });
    }
  }

  function spawnSmoke(x, y, count) {
    for (let i = 0; i < count; i++) {
      particles.push({
        x: x + (Math.random() - 0.5) * 34,
        y: y + (Math.random() - 0.5) * 18,
        vx: (Math.random() - 0.5) * 80,
        vy: -45 - Math.random() * 75,
        gravity: -20,
        life: 0.55 + Math.random() * 0.4,
        maxLife: 0.95,
        color: i % 3 === 0 ? "#ff9238" : "#8b98b5",
        size: 10 + Math.random() * 12,
        kind: i % 3 === 0 ? "spark" : "smoke"
      });
    }
  }

  function spawnFirework(x, y) {
    const palette = ["#ff7a94", "#ffe066", "#6cf2a3", "#9cf0ff", "#ffabe4", "#ffffff"];
    const color = palette[Math.floor(Math.random() * palette.length)];
    spawnBurst(x, y, color, 20, 195, 85, false);
    spawnBurst(x, y, "#fff5cc", 8, 90, 50, false);
    Audio.sfxFirework();
  }

  function addPopup(x, y, text, color) {
    popups.push({
      x: Math.max(68, Math.min(W - 68, x)),
      y,
      text,
      color,
      life: 1.05,
      maxLife: 1.05
    });
  }

  // =========================================================================
  // LOGIKA ROZGRYWKI I PRZEDMIOTÓW (Z ŁUKIEM RZUTU)
  // =========================================================================

  function pickPresentType() {
    const incomplete = [];
    for (const m of CONFIG.METERS) {
      if (scores[m.key] < TARGET) {
        incomplete.push(m.key);
      }
    }
    if (incomplete.length === 0) return "health";
    return incomplete[Math.floor(Math.random() * incomplete.length)];
  }

  function chooseDropType() {
    const progress =
      (scores.health + scores.luck + scores.money) / (TARGET * 3);
    const obstacleChance =
      GP.obstacleChanceStart +
      (GP.obstacleChanceMax - GP.obstacleChanceStart) * progress;

    if (playTime > GP.warmupSeconds && obstacleCooldown <= 0) {
      if (Math.random() < obstacleChance) {
        obstacleCooldown = GP.obstacleCooldown;
        return Math.random() < GP.snowballRatio ? "snowball" : "coal";
      }
    }
    return pickPresentType();
  }

  function spawnItemAt(type, x, y, withTossArc) {
    const isObstacle = type === "snowball" || type === "coal";
    const speedMin = isObstacle ? GP.obstacleFallSpeedMin : GP.presentFallSpeedMin;
    const speedMax = isObstacle ? GP.obstacleFallSpeedMax : GP.presentFallSpeedMax;
    const targetVy = speedMin + Math.random() * (speedMax - speedMin);
    const clampedX = Math.max(46, Math.min(W - 46, x));

    items.push({
      type,
      x: clampedX,
      baseX: clampedX,
      y: y === undefined ? BALCONY_FEET_Y - 52 : y,
      vy: withTossArc ? -140 : targetVy,
      targetVy,
      tossGravity: withTossArc ? 480 : 0,
      swayAmp: isObstacle ? 8 : 13,
      swayFreq: 2.2 + Math.random() * 1.4,
      rotAmp: isObstacle ? 0.14 : 0.12,
      age: Math.random() * Math.PI * 2
    });
  }

  function startChildThrow() {
    const child = nextThrower === "boy" ? boy : girl;
    nextThrower = nextThrower === "boy" ? "girl" : "boy";
    if (child.throwStage !== "idle") return;
    child.pendingDrop = chooseDropType();
    child.throwStage = "anticipate";
    child.stageTimer = 0.16;
  }

  function handleItemCatch(item) {
    const cx = item.x;
    const cy = BASKET_Y - 12;

    if (item.type === "health" || item.type === "luck" || item.type === "money") {
      const meter = CONFIG.METERS.find((m) => m.key === item.type);
      const prev = scores[item.type];
      if (prev < TARGET) {
        scores[item.type] = prev + 1;
        if (scores[item.type] >= TARGET) {
          meterFlashGold[item.type] = 0.9;
          addPopup(cx, cy - 26, "5/5! ★", "#ffe066");
          spawnBurst(cx, cy, "#ffe066", 18, 175);
          Audio.sfxMeterFull();
        } else {
          meterFlashGold[item.type] = 0.28;
          addPopup(cx, cy - 20, "+1", meter.color);
          spawnBurst(cx, cy, meter.color, 12, 140);
          Audio.sfxCatch(item.type);
        }
      } else {
        addPopup(cx, cy - 20, "+★", "#ffe066");
        spawnBurst(cx, cy, "#ffe066", 10, 110);
        Audio.sfxCatch(item.type);
      }

      basket.bounceTimer = 0.24;

      if (
        scores.health >= TARGET &&
        scores.luck >= TARGET &&
        scores.money >= TARGET
      ) {
        startFinale();
      }
    } else if (item.type === "snowball") {
      basket.freezeTimer = GP.freezeDuration;
      basket.bounceTimer = 0.18;
      addPopup(cx, cy - 26, "Zimno! ❄", "#a8f0ff");
      spawnBurst(cx, cy, "#b8f4ff", 14, 150);
      Audio.sfxSnowball();
    } else if (item.type === "coal") {
      shakeTimer = 0.3;
      basket.bounceTimer = 0.18;
      spawnSmoke(cx, cy, 14);

      const candidates = CONFIG.METERS.filter((m) => {
        if (GP.coalLocksCompleted) {
          return scores[m.key] > 0 && scores[m.key] < TARGET;
        }
        return scores[m.key] > 0;
      });

      if (candidates.length > 0) {
        const picked =
          candidates[Math.floor(Math.random() * candidates.length)];
        scores[picked.key] = Math.max(0, scores[picked.key] - 1);
        meterFlashRed[picked.key] = 0.55;
        addPopup(cx, cy - 26, "-1", "#ff6b7a");
      } else {
        addPopup(cx, cy - 26, "Ups!", "#ffbe73");
      }
      Audio.sfxCoal();
    }
  }

  // =========================================================================
  // AKTUALIZACJA LOGIKI I ANIMACJI
  // =========================================================================

  function updateAtmosphere(dt) {
    for (const f of snow) {
      f.y += f.vy * dt;
      f.x += (f.vx + Math.sin(totalTime * 1.2 + f.phase) * 14) * dt;
      if (f.y > H + 8) {
        f.y = -8;
        f.x = Math.random() * W;
      }
      if (f.x < -8) f.x = W + 6;
      if (f.x > W + 8) f.x = -6;
    }

    for (const b of bokeh) {
      b.y += b.vy * dt;
      b.x += Math.sin(totalTime * 0.5 + b.phase) * 8 * dt;
      if (b.y < -30) {
        b.y = H + 20;
        b.x = Math.random() * W;
      }
    }
  }

  function updateBalconyChild(child, dt, allowDrops) {
    // Płynny obrót twarzą
    const targetFacing = child.throwStage !== "idle" ? 1 : 1;
    child.turnScale += (targetFacing - child.turnScale) * Math.min(1, dt * 12);

    if (child.throwStage === "anticipate") {
      child.stageTimer -= dt;
      if (Math.random() < 0.35) {
        particles.push({
          x: child.centerX + (Math.random() - 0.5) * 44,
          y: BALCONY_FEET_Y - 56 + (Math.random() - 0.5) * 20,
          vx: (Math.random() - 0.5) * 20,
          vy: -18 - Math.random() * 18,
          gravity: 0,
          life: 0.25,
          maxLife: 0.25,
          color: "#ffe694",
          size: 3,
          kind: "spark"
        });
      }
      if (child.stageTimer <= 0) {
        child.throwStage = "release";
        child.stageTimer = 0.26;
        if (allowDrops && child.pendingDrop) {
          spawnItemAt(child.pendingDrop, child.centerX, BALCONY_FEET_Y - 62, true);
          spawnBurst(child.centerX, BALCONY_FEET_Y - 58, "#ffe066", 7, 90, 60);
          child.pendingDrop = null;
        }
      }
      return;
    }

    if (child.throwStage === "release") {
      child.stageTimer -= dt;
      if (child.stageTimer <= 0) {
        child.throwStage = "idle";
      }
      return;
    }

    child.centerX += child.dir * child.speed * dt;
    child.walkPhase += dt * 7.5;

    // Puszki śniegu przy każdym kroku
    const stepIdx = Math.floor(child.walkPhase / Math.PI);
    if (stepIdx !== child.lastStepIndex) {
      child.lastStepIndex = stepIdx;
      spawnSnowPuff(child.centerX, BALCONY_FEET_Y, 2);
    }

    if (child.centerX <= child.minX) {
      child.centerX = child.minX;
      child.dir = 1;
      child.turnScale = 0.72; // subtelny efekt obrotu
    } else if (child.centerX >= child.maxX) {
      child.centerX = child.maxX;
      child.dir = -1;
      child.turnScale = 0.72;
    }
  }

  function updateParticlesAndPopups(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === "smoke") {
        p.size += 18 * dt;
      }
    }

    for (let i = popups.length - 1; i >= 0; i--) {
      const pop = popups[i];
      pop.life -= dt;
      pop.y -= 58 * dt;
      if (pop.life <= 0) {
        popups.splice(i, 1);
      }
    }
  }

  function update(dt) {
    totalTime += dt;
    updateAtmosphere(dt);
    updateParticlesAndPopups(dt);

    for (const m of CONFIG.METERS) {
      if (meterFlashRed[m.key] > 0) {
        meterFlashRed[m.key] = Math.max(0, meterFlashRed[m.key] - dt);
      }
      if (meterFlashGold[m.key] > 0) {
        meterFlashGold[m.key] = Math.max(0, meterFlashGold[m.key] - dt);
      }
    }
    if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);

    if (state === "LOADING" || state === "START") {
      updateBalconyChild(boy, dt, false);
      updateBalconyChild(girl, dt, false);
      return;
    }

    if (state === "PLAYING") {
      playTime += dt;
      obstacleCooldown = Math.max(0, obstacleCooldown - dt);

      updateBalconyChild(boy, dt, true);
      updateBalconyChild(girl, dt, true);

      if (basket.freezeTimer > 0) {
        basket.freezeTimer = Math.max(0, basket.freezeTimer - dt);
        if (Math.random() < 0.42) {
          particles.push({
            x: basket.centerX + (Math.random() - 0.5) * 105,
            y: BASKET_Y + (Math.random() - 0.5) * 40,
            vx: (Math.random() - 0.5) * 40,
            vy: 20 + Math.random() * 40,
            gravity: 30,
            life: 0.4,
            maxLife: 0.4,
            color: "#b8f4ff",
            size: 3.5,
            kind: "spark"
          });
        }
      }
      if (basket.bounceTimer > 0) {
        basket.bounceTimer = Math.max(0, basket.bounceTimer - dt);
      }

      const maxSpeed =
        basket.freezeTimer > 0 ? GP.basketSpeedFrozen : GP.basketSpeedNormal;
      const minCenter = BASKET_W / 2 + 12;
      const maxCenter = W - BASKET_W / 2 - 12;

      basket.prevX = basket.centerX;
      if (keys.left && !keys.right) {
        const kbSpeed = basket.freezeTimer > 0 ? GP.basketSpeedFrozen : 550;
        basket.centerX = Math.max(minCenter, basket.centerX - kbSpeed * dt);
        basket.targetX = basket.centerX;
      } else if (keys.right && !keys.left) {
        const kbSpeed = basket.freezeTimer > 0 ? GP.basketSpeedFrozen : 550;
        basket.centerX = Math.min(maxCenter, basket.centerX + kbSpeed * dt);
        basket.targetX = basket.centerX;
      } else {
        const clampedTarget = Math.max(
          minCenter,
          Math.min(maxCenter, basket.targetX)
        );
        const diff = clampedTarget - basket.centerX;
        if (Math.abs(diff) > 0.4) {
          const step = Math.min(Math.abs(diff), maxSpeed * dt);
          basket.centerX += Math.sign(diff) * step;
        }
      }

      const velX = (basket.centerX - basket.prevX) / Math.max(0.008, dt);
      const targetTilt = Math.max(-0.15, Math.min(0.15, velX * 0.00023));
      basket.tilt += (targetTilt - basket.tilt) * Math.min(1, dt * 12);

      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        startChildThrow();
        const progress =
          (scores.health + scores.luck + scores.money) / (TARGET * 3);
        spawnTimer =
          GP.spawnIntervalStart -
          (GP.spawnIntervalStart - GP.spawnIntervalMin) * progress;
      }

      const bxLeft = basket.centerX - BASKET_W * 0.46;
      const bxRight = basket.centerX + BASKET_W * 0.46;
      const catchTop = BASKET_Y - 46;
      const catchBottom = BASKET_Y + 20;

      for (let i = items.length - 1; i >= 0; i--) {
        const item = items[i];
        item.age += dt;

        // Rzut paraboliczny przyspieszający do docelowej prędkości opadania
        if (item.tossGravity > 0 && item.vy < item.targetVy) {
          item.vy = Math.min(item.targetVy, item.vy + item.tossGravity * dt);
        }
        item.y += item.vy * dt;
        item.x =
          item.baseX + Math.sin(item.age * item.swayFreq) * item.swayAmp;

        if (item.type === "coal" && Math.random() < 0.45) {
          particles.push({
            x: item.x + (Math.random() - 0.5) * 18,
            y: item.y - 16,
            vx: (Math.random() - 0.5) * 26,
            vy: -40 - Math.random() * 25,
            gravity: -10,
            life: 0.4,
            maxLife: 0.4,
            color: Math.random() < 0.42 ? "#ff8a24" : "#8b98b5",
            size: Math.random() < 0.42 ? 3 : 6,
            kind: Math.random() < 0.42 ? "spark" : "smoke"
          });
        }

        const halfW = item.type === "snowball" ? 18 : item.type === "coal" ? 20 : 24;
        const itemBottom = item.y + 24;
        const itemTop = item.y - 24;

        const hitsX = item.x + halfW >= bxLeft && item.x - halfW <= bxRight;
        const hitsY = itemBottom >= catchTop && itemTop <= catchBottom;

        if (hitsX && hitsY) {
          items.splice(i, 1);
          handleItemCatch(item);
          continue;
        }

        if (item.y > H + 40) {
          items.splice(i, 1);
        }
      }
      return;
    }

    // FINALE / WISHES
    finaleTime += dt;

    fireworkTimer -= dt;
    if (fireworkTimer <= 0) {
      const fx = 65 + Math.random() * (W - 130);
      const fy = 125 + Math.random() * 250;
      spawnFirework(fx, fy);
      fireworkTimer = state === "FINALE" ? 0.65 : 1.25;
    }

    // Puszki śniegu spod butów rodziców podczas biegu na środek
    if (finaleTime >= 0.65 && finaleTime < 1.5) {
      parentStepAccum += dt;
      if (parentStepAccum >= 0.14) {
        parentStepAccum = 0;
        const p = Math.min(1, (finaleTime - 0.65) / 0.85);
        const ease = 1 - Math.pow(1 - p, 3);
        const dadX = -110 + (186 - -110) * ease;
        const momX = W + 110 + (354 - (W + 110)) * ease;
        spawnSnowPuff(dadX, PARENTS_FEET_Y, 3);
        spawnSnowPuff(momX, PARENTS_FEET_Y, 3);
      }
    }

    if (finaleTime >= 1.5 && !jumpSfxPlayed) {
      jumpSfxPlayed = true;
      Audio.sfxJump();
    }

    // Ślad złotego pyłku podczas skoku dzieci
    if (finaleTime >= 1.5 && finaleTime < 2.55 && Math.random() < 0.6) {
      const t = Math.min(1, (finaleTime - 1.5) / 1.05);
      const arc = Math.sin(t * Math.PI) * 128;
      const boyFeetY = BALCONY_FEET_Y + (PARENTS_FEET_Y - 88 - BALCONY_FEET_Y) * t - arc;
      const girlFeetY = BALCONY_FEET_Y + (PARENTS_FEET_Y - 78 - BALCONY_FEET_Y) * t - arc;
      particles.push({
        x: 185 + (Math.random() - 0.5) * 32,
        y: boyFeetY - 20,
        vx: (Math.random() - 0.5) * 30,
        vy: 15,
        gravity: 20,
        life: 0.45,
        maxLife: 0.45,
        color: "#ffe066",
        size: 3.5,
        kind: "spark"
      });
      particles.push({
        x: 355 + (Math.random() - 0.5) * 28,
        y: girlFeetY - 18,
        vx: (Math.random() - 0.5) * 30,
        vy: 15,
        gravity: 20,
        life: 0.45,
        maxLife: 0.45,
        color: "#ff9db0",
        size: 3.5,
        kind: "spark"
      });
    }

    if (finaleTime >= 2.55 && !hugSfxPlayed) {
      hugSfxPlayed = true;
      Audio.sfxHug();
      spawnBurst(188, 760, "#ff5c77", 8, 125, -45, true);
      spawnBurst(346, 770, "#ff5c77", 8, 125, -45, true);
      spawnSnowPuff(186, PARENTS_FEET_Y, 6);
      spawnSnowPuff(354, PARENTS_FEET_Y, 6);
    }

    if (finaleTime >= 2.6 && Math.random() < dt * 2.8) {
      particles.push({
        x: 130 + Math.random() * 280,
        y: 745 + Math.random() * 35,
        vx: (Math.random() - 0.5) * 34,
        vy: -55 - Math.random() * 45,
        gravity: -14,
        life: 1.25,
        maxLife: 1.25,
        color: "#ff5c77",
        size: 20 + Math.random() * 12,
        kind: "heart"
      });
    }

    if (finaleTime >= 3.35 && !wishesShown) {
      wishesShown = true;
      state = "WISHES";
      wishesOverlay.hidden = false;
    }
  }

  // =========================================================================
  // ARTYKULOWANE ANIMACJE 2.5D (CHÓD, SKOK, PRZYGOTOWANIE, KOŁYSANIE)
  // =========================================================================

  function drawArticulatedCharacter(img, opts) {
    if (!img) return;
    const natW = img.naturalWidth;
    const natH = img.naturalHeight;
    const drawH = opts.targetH;
    const drawW = drawH * (natW / natH);
    const hipRatio = opts.hipRatio || 0.65;

    const scaleX = opts.scaleX === undefined ? 1 : opts.scaleX;
    const scaleY = opts.scaleY === undefined ? 1 : opts.scaleY;
    const airHeight = Math.max(0, (opts.shadowFeetY || opts.feetY) - opts.feetY);

    // Miękki cień na śniegu, kurczący się przy podskoku
    if (opts.withShadow) {
      const shScale = Math.max(0.35, 1 - airHeight / 140);
      const shY = opts.shadowFeetY !== undefined ? opts.shadowFeetY : opts.feetY;
      ctx.save();
      const rx = drawW * 0.44 * shScale;
      const grad = ctx.createRadialGradient(opts.centerX, shY - 2, rx * 0.15, opts.centerX, shY - 2, rx);
      grad.addColorStop(0, `rgba(25, 45, 92, ${(0.45 * shScale).toFixed(2)})`);
      grad.addColorStop(1, "rgba(25, 45, 92, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(opts.centerX, shY - 2, rx, 10 * shScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const stride = opts.stridePhase || 0;
    const walkAmt = opts.walkAmount || 0;
    const airKick = opts.airKick || 0;
    const upperTilt = opts.upperTilt || 0;

    const hipSrcY = natH * hipRatio;
    const overlapSrcH = natH * 0.04;
    const legSrcH = natH - hipSrcY;
    const halfNatW = natW * 0.5;

    const legDrawH = drawH * (1 - hipRatio);
    const upperDrawH = drawH * (hipRatio + 0.04);
    const halfDrawW = drawW * 0.5;

    const leftLift = (Math.max(0, Math.sin(stride)) * 12) * walkAmt + Math.max(0, Math.sin(airKick)) * 8;
    const rightLift = (Math.max(0, -Math.sin(stride)) * 12) * walkAmt + Math.max(0, -Math.sin(airKick)) * 8;
    const leftLegAng = Math.sin(stride) * 0.2 * walkAmt + Math.sin(airKick) * 0.26;
    const rightLegAng = -Math.sin(stride) * 0.2 * walkAmt - Math.sin(airKick) * 0.26;

    ctx.save();
    ctx.translate(opts.centerX, opts.feetY);
    if (opts.wholeTilt) ctx.rotate(opts.wholeTilt);
    ctx.scale(scaleX, scaleY);

    // Lewa noga
    ctx.save();
    ctx.translate(-halfDrawW * 0.42, -legDrawH - leftLift);
    ctx.rotate(leftLegAng);
    ctx.drawImage(
      img,
      0, hipSrcY, halfNatW, legSrcH,
      -halfDrawW * 0.58, 0, halfDrawW, legDrawH
    );
    ctx.restore();

    // Prawa noga
    ctx.save();
    ctx.translate(halfDrawW * 0.42, -legDrawH - rightLift);
    ctx.rotate(rightLegAng);
    ctx.drawImage(
      img,
      halfNatW, hipSrcY, halfNatW, legSrcH,
      -halfDrawW * 0.42, 0, halfDrawW, legDrawH
    );
    ctx.restore();

    // Górna część ciała (nachodząca 4% na biodra, by nigdy nie powstała szpara)
    ctx.save();
    ctx.translate(0, -legDrawH + drawH * 0.04);
    ctx.rotate(upperTilt);
    ctx.drawImage(
      img,
      0, 0, natW, hipSrcY + overlapSrcH,
      -halfDrawW, -upperDrawH, drawW, upperDrawH
    );
    ctx.restore();

    ctx.restore();
  }

  function drawWholeCharacter(img, centerX, feetY, targetH, angleRad, scaleX, scaleY, withShadow, shadowFeetY) {
    if (!img) return;
    const drawH = targetH;
    const drawW = drawH * (img.naturalWidth / img.naturalHeight);
    const shY = shadowFeetY !== undefined ? shadowFeetY : feetY;
    const airHeight = Math.max(0, shY - feetY);

    if (withShadow) {
      const shScale = Math.max(0.35, 1 - airHeight / 140);
      const rx = drawW * 0.44 * shScale;
      ctx.save();
      const grad = ctx.createRadialGradient(centerX, shY - 2, rx * 0.15, centerX, shY - 2, rx);
      grad.addColorStop(0, `rgba(25, 45, 92, ${(0.45 * shScale).toFixed(2)})`);
      grad.addColorStop(1, "rgba(25, 45, 92, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(centerX, shY - 2, rx, 10 * shScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const sx = scaleX === undefined ? 1 : scaleX;
    const sy = scaleY === undefined ? 1 : scaleY;

    ctx.save();
    ctx.translate(centerX, feetY);
    if (angleRad) ctx.rotate(angleRad);
    ctx.scale(sx, sy);
    ctx.drawImage(img, -drawW / 2, -drawH, drawW, drawH);
    ctx.restore();
  }

  function drawBackdropAndBokeh() {
    const bg = Sprites.get("bg_scene");
    if (bg) {
      ctx.drawImage(bg, 0, 0, W, H);
    } else {
      const fallback = ctx.createLinearGradient(0, 0, 0, H);
      fallback.addColorStop(0, "#081230");
      fallback.addColorStop(1, "#1e3a73");
      ctx.fillStyle = fallback;
      ctx.fillRect(0, 0, W, H);
    }

    // Delikatne migoczące punkciki na girlandzie balkonu i choinkach
    for (const tw of twinkles) {
      const v = 0.25 + Math.pow(Math.max(0, Math.sin(totalTime * tw.speed + tw.phase)), 2) * 0.75;
      const g = ctx.createRadialGradient(tw.x, tw.y, 0.5, tw.x, tw.y, tw.size);
      g.addColorStop(0, `rgba(255, 245, 196, ${(v * 0.9).toFixed(2)})`);
      g.addColorStop(0.5, `rgba(255, 212, 102, ${(v * 0.35).toFixed(2)})`);
      g.addColorStop(1, "rgba(255, 212, 102, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(tw.x, tw.y, tw.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtelne unoszące się złote bokeh
    for (const b of bokeh) {
      const alpha = 0.08 + Math.sin(totalTime * 1.4 + b.phase) * 0.05;
      const g = ctx.createRadialGradient(b.x, b.y, 1, b.x, b.y, b.r);
      g.addColorStop(0, `rgba(${b.color}, ${(alpha * 1.6).toFixed(3)})`);
      g.addColorStop(1, `rgba(${b.color}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function renderChildOnBalcony(child, baseKey, targetH, hipRatio) {
    const baseImg = Sprites.get(baseKey);
    const walk1 = Sprites.get(baseKey + "_walk1");
    const walk2 = Sprites.get(baseKey + "_walk2");
    const jumpImg = Sprites.get(baseKey + "_jump");

    if (child.throwStage === "anticipate") {
      const p = 1 - child.stageTimer / 0.16;
      const sy = 1 - Math.sin(p * Math.PI * 0.5) * 0.13;
      const sx = child.turnScale * (1 + Math.sin(p * Math.PI * 0.5) * 0.11);
      const tilt = -0.08 * child.dir;
      drawWholeCharacter(baseImg, child.centerX, BALCONY_FEET_Y, targetH, tilt, sx, sy, true, BALCONY_FEET_Y);
      return;
    }

    if (child.throwStage === "release") {
      const p = 1 - child.stageTimer / 0.26;
      const lift = Math.sin(p * Math.PI) * 22;
      const sy = 1 + Math.sin(p * Math.PI) * 0.11;
      const sx = child.turnScale * (1 - Math.sin(p * Math.PI) * 0.07);
      const tilt = Math.sin(p * Math.PI) * 0.09 * child.dir;
      drawWholeCharacter(
        jumpImg || baseImg,
        child.centerX,
        BALCONY_FEET_Y - lift,
        targetH,
        tilt,
        sx,
        sy,
        true,
        BALCONY_FEET_Y
      );
      return;
    }

    // Prawdziwa animacja wieloklatkowa chodu (całe sprite'y bez cięcia bioder)
    const stepAbs = Math.abs(Math.sin(child.walkPhase));
    const lift = stepAbs * 9;
    const plant = 1 - stepAbs;

    if (walk1 && walk2) {
      const frame = Math.floor(child.walkPhase / Math.PI) % 2 === 0 ? walk1 : walk2;
      const sx = child.dir * child.turnScale * (1 + plant * 0.045);
      const sy = 1 - plant * 0.045;
      const tilt = child.dir * (0.04 + Math.sin(child.walkPhase) * 0.045);
      drawWholeCharacter(
        frame,
        child.centerX,
        BALCONY_FEET_Y - lift,
        targetH,
        tilt,
        sx,
        sy,
        true,
        BALCONY_FEET_Y
      );
      return;
    }

    // Zapasowe rysowanie artykułowane, gdyby klatki chodu nie były załadowane
    drawArticulatedCharacter(baseImg, {
      centerX: child.centerX,
      feetY: BALCONY_FEET_Y - lift,
      shadowFeetY: BALCONY_FEET_Y,
      targetH,
      hipRatio,
      stridePhase: child.walkPhase,
      walkAmount: 1,
      upperTilt: 0.045 * child.dir + Math.sin(child.walkPhase) * 0.075,
      scaleX: child.turnScale * (1 + plant * 0.04),
      scaleY: 1 - plant * 0.04,
      withShadow: true
    });
  }

  function drawBalconyChildren() {
    if ((state === "FINALE" && finaleTime >= 1.5) || state === "WISHES") {
      return;
    }

    if (state === "FINALE") {
      const boyJumpImg = Sprites.get("boy_jump") || Sprites.get("boy");
      const girlJumpImg = Sprites.get("girl_jump") || Sprites.get("girl");

      // Radosne podskoki z elastycznym ściskiem przy lądowaniu
      const hopPhaseA = finaleTime * 9.5;
      const hopPhaseB = finaleTime * 9.5 + 1.2;
      const hopA = Math.abs(Math.sin(hopPhaseA)) * 30;
      const hopB = Math.abs(Math.sin(hopPhaseB)) * 30;
      const stretchA = Math.abs(Math.sin(hopPhaseA));
      const stretchB = Math.abs(Math.sin(hopPhaseB));

      drawWholeCharacter(
        boyJumpImg,
        185,
        BALCONY_FEET_Y - hopA,
        BOY_H,
        Math.sin(hopPhaseA) * 0.07,
        1.07 - stretchA * 0.12,
        0.92 + stretchA * 0.14,
        true,
        BALCONY_FEET_Y
      );
      drawWholeCharacter(
        girlJumpImg,
        355,
        BALCONY_FEET_Y - hopB,
        GIRL_H,
        -Math.sin(hopPhaseB) * 0.07,
        1.07 - stretchB * 0.12,
        0.92 + stretchB * 0.14,
        true,
        BALCONY_FEET_Y
      );
      return;
    }

    renderChildOnBalcony(boy, "boy", BOY_H, HIP_RATIOS.boy);
    renderChildOnBalcony(girl, "girl", GIRL_H, HIP_RATIOS.girl);
  }

  function drawFallingItems() {
    for (const item of items) {
      const rot = Math.sin(item.age * item.swayFreq) * item.rotAmp;
      ctx.save();
      ctx.translate(item.x, item.y);
      ctx.rotate(rot);

      if (item.type === "health" || item.type === "luck" || item.type === "money") {
        Sprites.drawGift(ctx, item.type, 0, 0, 62, totalTime);
      } else if (item.type === "snowball") {
        Sprites.drawSnowball(ctx, 0, 0, 22, totalTime);
      } else if (item.type === "coal") {
        Sprites.drawCoal(ctx, 0, 0, 24, totalTime);
      }
      ctx.restore();
    }
  }

  function drawBasket() {
    if (state === "WISHES") return;

    let offsetY = 0;
    if (state === "FINALE") {
      if (finaleTime > 0.65) return;
      const p = finaleTime / 0.65;
      offsetY = p * p * 180;
    }

    const basketImg = Sprites.get("basket");
    if (!basketImg) return;

    const isFrozen = basket.freezeTimer > 0;
    const jitterX = isFrozen ? Math.sin(totalTime * 55) * 3.5 : 0;
    const bounce =
      basket.bounceTimer > 0
        ? Math.sin((basket.bounceTimer / 0.24) * Math.PI) * 0.11
        : 0;

    const cx = basket.centerX + jitterX;
    const cy = BASKET_Y + offsetY;

    if (state !== "FINALE") {
      ctx.save();
      const grad = ctx.createRadialGradient(cx, cy + 44, 12, cx, cy + 44, 72);
      grad.addColorStop(0, "rgba(25, 45, 92, 0.48)");
      grad.addColorStop(1, "rgba(25, 45, 92, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 44, 72, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(cx, cy + bounce * 36);
    ctx.rotate(basket.tilt);
    ctx.scale(1 + bounce * 0.85, 1 - bounce * 0.7);
    ctx.drawImage(basketImg, -BASKET_W / 2, -BASKET_H / 2, BASKET_W, BASKET_H);
    if (isFrozen) {
      Sprites.drawFrozenBasketOverlay(ctx, BASKET_W, BASKET_H, totalTime);
    }
    ctx.restore();
  }

  function drawFinaleCharacters() {
    if (state !== "FINALE" && state !== "WISHES") return;
    if (finaleTime < 0.65) return;

    const dadImg = Sprites.get("dad");
    const momImg = Sprites.get("mom");
    const dadWalk = Sprites.get("dad_walk");
    const momWalk = Sprites.get("mom_walk");
    const dadHug = Sprites.get("dad_hug");
    const momHug = Sprites.get("mom_hug");
    const boyJumpImg = Sprites.get("boy_jump") || Sprites.get("boy");
    const girlJumpImg = Sprites.get("girl_jump") || Sprites.get("girl");

    const dadTargetX = 186;
    const momTargetX = 354;

    // 1. Energiczne wejście Taty i Mamy z prawdziwymi klatkami chodu 3/4
    if (finaleTime < 1.5) {
      const p = Math.min(1, (finaleTime - 0.65) / 0.85);
      const ease = 1 - Math.pow(1 - p, 3);
      const dadX = -110 + (dadTargetX - -110) * ease;
      const momX = W + 110 + (momTargetX - (W + 110)) * ease;
      const stride = (finaleTime - 0.65) * 14.5;
      const bobA = Math.abs(Math.sin(stride)) * 11;
      const bobB = Math.abs(Math.sin(stride + 1.0)) * 11;
      const plantA = 1 - Math.abs(Math.sin(stride));
      const plantB = 1 - Math.abs(Math.sin(stride + 1.0));

      if (dadWalk) {
        drawWholeCharacter(
          dadWalk,
          dadX,
          PARENTS_FEET_Y - bobA,
          DAD_H,
          0.04 + Math.sin(stride) * 0.055,
          1 + plantA * 0.03,
          1 - plantA * 0.03,
          true,
          PARENTS_FEET_Y
        );
      } else {
        drawArticulatedCharacter(dadImg, {
          centerX: dadX,
          feetY: PARENTS_FEET_Y - bobA,
          shadowFeetY: PARENTS_FEET_Y,
          targetH: DAD_H,
          hipRatio: HIP_RATIOS.dad,
          stridePhase: stride,
          walkAmount: 1,
          upperTilt: 0.06 + Math.sin(stride) * 0.065,
          withShadow: true
        });
      }

      if (momWalk) {
        drawWholeCharacter(
          momWalk,
          momX,
          PARENTS_FEET_Y - bobB,
          MOM_H,
          -0.04 + Math.sin(stride + 1.0) * 0.055,
          1 + plantB * 0.03,
          1 - plantB * 0.03,
          true,
          PARENTS_FEET_Y
        );
      } else {
        drawArticulatedCharacter(momImg, {
          centerX: momX,
          feetY: PARENTS_FEET_Y - bobB,
          shadowFeetY: PARENTS_FEET_Y,
          targetH: MOM_H,
          hipRatio: HIP_RATIOS.mom,
          stridePhase: stride + 1.1,
          walkAmount: 1,
          upperTilt: -0.06 + Math.sin(stride + 1.1) * 0.065,
          withShadow: true
        });
      }
      return;
    }

    // 2. Rodzice czekają z szeroko otwartymi ramionami, dzieci lecą z balkonu
    if (finaleTime < 2.55) {
      const readyT = finaleTime - 1.5;
      const pop = readyT < 0.25 ? Math.sin((readyT / 0.25) * Math.PI) * 0.09 : 0;
      const breathe = Math.sin(readyT * 5) * 0.015;

      drawWholeCharacter(
        dadImg,
        dadTargetX,
        PARENTS_FEET_Y,
        DAD_H,
        Math.sin(readyT * 4) * 0.025,
        1 - pop * 0.5 - breathe * 0.4,
        1 + pop + breathe,
        true,
        PARENTS_FEET_Y
      );
      drawWholeCharacter(
        momImg,
        momTargetX,
        PARENTS_FEET_Y,
        MOM_H,
        -Math.sin(readyT * 4) * 0.025,
        1 - pop * 0.5 - breathe * 0.4,
        1 + pop + breathe,
        true,
        PARENTS_FEET_Y
      );

      const t = Math.min(1, readyT / 1.05);
      const arc = Math.sin(t * Math.PI) * 128;

      const boyX = 185 + (dadTargetX - 185) * t;
      const boyFeetY = BALCONY_FEET_Y + (PARENTS_FEET_Y - 88 - BALCONY_FEET_Y) * t - arc;
      drawWholeCharacter(
        boyJumpImg,
        boyX,
        boyFeetY,
        BOY_H,
        Math.sin(t * Math.PI) * -0.22,
        0.95,
        1.07,
        false
      );

      const girlX = 355 + (momTargetX - 355) * t;
      const girlFeetY = BALCONY_FEET_Y + (PARENTS_FEET_Y - 78 - BALCONY_FEET_Y) * t - arc;
      drawWholeCharacter(
        girlJumpImg,
        girlX,
        girlFeetY,
        GIRL_H,
        Math.sin(t * Math.PI) * 0.22,
        0.95,
        1.07,
        false
      );
      return;
    }

    // 3. Ciepłe, żywe przytulenie — elastyczny ścisk + delikatne kołysanie
    const hugT = finaleTime - 2.55;
    const catchSquish = hugT < 0.42 ? Math.sin((hugT / 0.42) * Math.PI) * 0.12 : 0;
    const rockDad = Math.sin(totalTime * 2.2) * 0.036;
    const rockMom = Math.sin(totalTime * 2.2 + 0.8) * -0.036;
    const swayDad = Math.sin(totalTime * 2.2) * 2.8;
    const swayMom = Math.sin(totalTime * 2.2 + 0.8) * -2.8;
    const breatheDad = Math.sin(totalTime * 3.1) * 0.02;
    const breatheMom = Math.sin(totalTime * 3.1 + 1.0) * 0.02;

    drawWholeCharacter(
      dadHug,
      dadTargetX + swayDad,
      PARENTS_FEET_Y,
      DAD_H,
      rockDad,
      1 + catchSquish * 0.75 - breatheDad * 0.4,
      1 - catchSquish * 0.85 + breatheDad,
      true
    );
    drawWholeCharacter(
      momHug,
      momTargetX + swayMom,
      PARENTS_FEET_Y,
      MOM_H,
      rockMom,
      1 + catchSquish * 0.75 - breatheMom * 0.4,
      1 - catchSquish * 0.85 + breatheMom,
      true
    );
  }

  function drawSnowAndParticles() {
    for (const f of snow) {
      ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const p of particles) {
      const alpha = Math.max(0, Math.min(1, p.life / (p.maxLife * 0.65)));
      if (p.kind === "heart") {
        Sprites.drawHeartParticle(ctx, p.x, p.y, p.size, alpha);
      } else if (p.kind === "smoke") {
        ctx.save();
        ctx.globalAlpha = alpha * 0.52;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    for (const pop of popups) {
      const alpha = Math.max(0, Math.min(1, pop.life / (pop.maxLife * 0.5)));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '800 32px "Nunito", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 6;
      ctx.strokeStyle = "rgba(8, 16, 42, 0.85)";
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }
  }

  function drawHUD() {
    const barGrad = ctx.createLinearGradient(0, 0, 0, 108);
    barGrad.addColorStop(0, "rgba(8, 15, 38, 0.86)");
    barGrad.addColorStop(1, "rgba(12, 24, 58, 0.62)");
    ctx.fillStyle = barGrad;
    ctx.fillRect(0, 0, W, 104);

    const lineGrad = ctx.createLinearGradient(0, 104, W, 104);
    lineGrad.addColorStop(0, "rgba(247, 213, 124, 0.25)");
    lineGrad.addColorStop(0.5, "rgba(247, 213, 124, 0.85)");
    lineGrad.addColorStop(1, "rgba(247, 213, 124, 0.25)");
    ctx.fillStyle = lineGrad;
    ctx.fillRect(0, 103, W, 2);

    const cardW = 166;
    const cardH = 82;
    const gap = 11;
    const startX = 10;

    for (let i = 0; i < CONFIG.METERS.length; i++) {
      const m = CONFIG.METERS[i];
      const val = Math.min(TARGET, scores[m.key]);
      const isFull = val >= TARGET;
      const x = startX + i * (cardW + gap);
      const y = 11;

      const redFlash = meterFlashRed[m.key] > 0;
      const goldFlash = meterFlashGold[m.key] > 0;

      Sprites.drawRoundedRect(ctx, x, y, cardW, cardH, 16);
      ctx.fillStyle = redFlash
        ? "rgba(145, 22, 42, 0.72)"
        : isFull
        ? "rgba(44, 48, 82, 0.78)"
        : "rgba(14, 26, 64, 0.7)";
      ctx.fill();

      ctx.lineWidth = isFull || redFlash || goldFlash ? 2.5 : 1.5;
      ctx.strokeStyle = redFlash
        ? "#ff5c77"
        : goldFlash
        ? "#ffffff"
        : isFull
        ? "#f7d57c"
        : "rgba(255, 255, 255, 0.22)";
      ctx.stroke();

      ctx.font = '800 18px "Nunito", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = isFull ? "#ffe694" : "#fff8ea";
      ctx.fillText(m.label, x + cardW / 2, y + 21);

      Sprites.drawHudIcon(ctx, m.icon, x + 24, y + 54, 28);

      const pipStartX = x + 46;
      const pipY = y + 42;
      const pipW = 19;
      const pipH = 26;
      const pipGap = 4;

      for (let p = 0; p < TARGET; p++) {
        const px = pipStartX + p * (pipW + pipGap);
        const filled = p < val;

        Sprites.drawRoundedRect(ctx, px, pipY, pipW, pipH, 6);
        if (filled) {
          const pGrad = ctx.createLinearGradient(px, pipY, px, pipY + pipH);
          pGrad.addColorStop(0, m.pipGlow);
          pGrad.addColorStop(0.45, m.pipFilled);
          pGrad.addColorStop(1, "rgba(0,0,0,0.45)");
          ctx.fillStyle = pGrad;
          ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,0.55)";
          Sprites.drawRoundedRect(ctx, px + 3, pipY + 3, pipW - 6, 5, 2);
          ctx.fill();
          ctx.lineWidth = 1;
          ctx.strokeStyle = isFull ? "#fff3b8" : "rgba(255,255,255,0.45)";
          ctx.stroke();
        } else {
          ctx.fillStyle = "rgba(8, 16, 40, 0.72)";
          ctx.fill();
          ctx.lineWidth = 1;
          ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
          ctx.stroke();
        }
      }
    }
  }

  function render() {
    ctx.save();
    if (shakeTimer > 0) {
      const sx = (Math.random() - 0.5) * 12;
      const sy = (Math.random() - 0.5) * 12;
      ctx.translate(sx, sy);
    }

    drawBackdropAndBokeh();
    drawBalconyChildren();
    drawFallingItems();
    drawBasket();
    drawFinaleCharacters();
    drawSnowAndParticles();
    drawHUD();

    ctx.restore();
  }

  // =========================================================================
  // STEROWANIE DOTYKIEM, MYSZĄ I KLAWIATURĄ
  // =========================================================================

  function clientXToLogical(clientX) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return W / 2;
    return ((clientX - rect.left) / rect.width) * W;
  }

  function setupInput() {
    canvas.addEventListener("pointerdown", (e) => {
      Audio.unlock();
      if (state !== "PLAYING") return;
      basket.pointerActive = true;
      basket.targetX = clientXToLogical(e.clientX);
      if (canvas.setPointerCapture) {
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch (_err) {}
      }
    });

    canvas.addEventListener("pointermove", (e) => {
      if (state !== "PLAYING") return;
      if (basket.pointerActive || e.pointerType === "mouse") {
        basket.targetX = clientXToLogical(e.clientX);
      }
    });

    const endPointer = () => {
      basket.pointerActive = false;
    };
    canvas.addEventListener("pointerup", endPointer);
    canvas.addEventListener("pointercancel", endPointer);

    canvas.addEventListener(
      "touchstart",
      (e) => {
        if (state === "PLAYING" && e.touches.length > 0) {
          e.preventDefault();
          basket.pointerActive = true;
          basket.targetX = clientXToLogical(e.touches[0].clientX);
        }
      },
      { passive: false }
    );

    canvas.addEventListener(
      "touchmove",
      (e) => {
        if (state === "PLAYING" && e.touches.length > 0) {
          e.preventDefault();
          basket.targetX = clientXToLogical(e.touches[0].clientX);
        }
      },
      { passive: false }
    );

    global.addEventListener("keydown", (e) => {
      if (e.code === "ArrowLeft" || e.code === "KeyA") {
        keys.left = true;
      } else if (e.code === "ArrowRight" || e.code === "KeyD") {
        keys.right = true;
      } else if (e.code === "KeyM") {
        Audio.toggleMute();
      } else if (e.code === "Space" || e.code === "Enter") {
        if (state === "START" || state === "WISHES") {
          e.preventDefault();
          startPlaying();
        }
      }
    });

    global.addEventListener("keyup", (e) => {
      if (e.code === "ArrowLeft" || e.code === "KeyA") {
        keys.left = false;
      } else if (e.code === "ArrowRight" || e.code === "KeyD") {
        keys.right = false;
      }
    });

    startBtn.addEventListener("click", () => {
      startPlaying();
    });

    replayBtn.addEventListener("click", () => {
      startPlaying();
    });

    muteBtn.addEventListener("click", () => {
      Audio.toggleMute();
    });
  }

  // =========================================================================
  // PĘTLA GŁÓWNA, ŁADOWANIE I API DIAGNOSTYCZNE
  // =========================================================================

  let lastTimestamp = 0;
  function loop(timestamp) {
    if (!lastTimestamp) lastTimestamp = timestamp;
    const rawDt = (timestamp - lastTimestamp) / 1000;
    lastTimestamp = timestamp;
    const dt = Math.min(0.05, Math.max(0, rawDt));

    update(dt);
    render();
    global.requestAnimationFrame(loop);
  }

  function boot() {
    setupRetinaCanvas();
    Audio.syncMuteButton();
    initAtmosphere();
    applyWishesCopy();
    setupInput();

    XmasGame.debug = {
      getState() {
        return {
          state,
          scores: {
            health: scores.health,
            luck: scores.luck,
            money: scores.money
          },
          freezeTimer: basket.freezeTimer,
          itemCount: items.length,
          finaleTime,
          basketCenterX: basket.centerX,
          assetsReady,
          spritesValidation: Sprites.validate()
        };
      },
      spawnItem(type, x) {
        if (state !== "PLAYING") return false;
        const dropX = x === undefined ? basket.centerX : x;
        spawnItemAt(type, dropX, 665, false);
        return true;
      },
      setScores(health, luck, money) {
        scores.health = Math.max(0, Math.min(TARGET, Number(health) || 0));
        scores.luck = Math.max(0, Math.min(TARGET, Number(luck) || 0));
        scores.money = Math.max(0, Math.min(TARGET, Number(money) || 0));
        if (
          scores.health >= TARGET &&
          scores.luck >= TARGET &&
          scores.money >= TARGET
        ) {
          startFinale();
        }
      },
      setFinaleTime(t) {
        if (state !== "FINALE" && state !== "WISHES") {
          startFinale();
        }
        finaleTime = Number(t) || 0;
        if (finaleTime < 3.35) {
          state = "FINALE";
          wishesShown = false;
          wishesOverlay.hidden = true;
        }
        render();
      }
    };

    Sprites.preloadAll((progress) => {
      if (loadingBarFill) {
        loadingBarFill.style.width = `${Math.round(progress * 100)}%`;
      }
    }).then(() => {
      assetsReady = true;
      if (loadingOverlay) loadingOverlay.hidden = true;
      startOverlay.hidden = false;
      state = "START";
    });

    global.requestAnimationFrame(loop);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})(window);
