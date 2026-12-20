(function (global) {
  "use strict";

  const XmasGame = (global.XmasGame = global.XmasGame || {});
  const CONFIG = XmasGame.CONFIG;

  const images = {};
  const VALIDATION = { ok: false, count: 0, loaded: 0, errors: [] };

  function preloadAll(onProgress) {
    const entries = Object.entries(CONFIG.ASSETS || {});
    VALIDATION.count = entries.length;
    VALIDATION.loaded = 0;
    VALIDATION.errors = [];
    VALIDATION.ok = false;

    if (entries.length === 0) {
      VALIDATION.ok = true;
      if (onProgress) onProgress(1);
      return Promise.resolve(VALIDATION);
    }

    let settled = 0;
    const promises = entries.map(([key, src]) => {
      return new Promise((resolve) => {
        const img = new Image();
        img.decoding = "async";
        img.onload = () => {
          images[key] = img;
          VALIDATION.loaded++;
          settled++;
          if (onProgress) onProgress(settled / entries.length);
          resolve();
        };
        img.onerror = () => {
          VALIDATION.errors.push(`Failed to load ${key}: ${src}`);
          settled++;
          if (onProgress) onProgress(settled / entries.length);
          resolve();
        };
        img.src = src;
      });
    });

    return Promise.all(promises).then(() => {
      VALIDATION.ok =
        VALIDATION.errors.length === 0 &&
        VALIDATION.loaded === VALIDATION.count;
      return VALIDATION;
    });
  }

  function get(name) {
    return images[name] || null;
  }

  function validate() {
    const broken = [];
    for (const [key, img] of Object.entries(images)) {
      if (!img || !img.complete || img.naturalWidth === 0) {
        broken.push(key);
      }
    }
    return {
      ok:
        VALIDATION.ok &&
        VALIDATION.errors.length === 0 &&
        broken.length === 0,
      count: VALIDATION.count,
      loaded: VALIDATION.loaded,
      errors: VALIDATION.errors.concat(
        broken.map((k) => `Broken image: ${k}`)
      )
    };
  }

  // =========================================================================
  // WYSOKOROZDZIELCZE ILUSTRACJE WEKTOROWE (PREZENTY, IKONY, PRZESZKODY)
  // =========================================================================

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function drawVectorHeart(ctx, cx, cy, size, fillTop, fillBot, strokeColor) {
    ctx.save();
    ctx.translate(cx, cy + size * 0.08);
    ctx.beginPath();
    const s = size * 0.52;
    ctx.moveTo(0, s * 0.92);
    ctx.bezierCurveTo(-s * 1.15, s * 0.25, -s * 1.25, -s * 0.72, -s * 0.5, -s * 0.85);
    ctx.bezierCurveTo(-s * 0.14, -s * 0.92, 0, -s * 0.55, 0, -s * 0.42);
    ctx.bezierCurveTo(0, -s * 0.55, s * 0.14, -s * 0.92, s * 0.5, -s * 0.85);
    ctx.bezierCurveTo(s * 1.25, -s * 0.72, s * 1.15, s * 0.25, 0, s * 0.92);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, -s, 0, s);
    grad.addColorStop(0, fillTop || "#ff8fa3");
    grad.addColorStop(0.45, "#e62444");
    grad.addColorStop(1, fillBot || "#a30f29");
    ctx.fillStyle = grad;
    ctx.fill();

    if (strokeColor) {
      ctx.lineWidth = Math.max(1.2, size * 0.06);
      ctx.strokeStyle = strokeColor;
      ctx.stroke();
    }

    // Połysk
    ctx.beginPath();
    ctx.ellipse(-s * 0.42, -s * 0.35, s * 0.2, s * 0.12, -0.6, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
    ctx.fill();
    ctx.restore();
  }

  function drawVectorClover(ctx, cx, cy, size, strokeColor) {
    ctx.save();
    ctx.translate(cx, cy - size * 0.04);
    const r = size * 0.22;
    const dist = size * 0.21;

    // Łodyżka
    ctx.beginPath();
    ctx.moveTo(0, size * 0.08);
    ctx.quadraticCurveTo(size * 0.06, size * 0.32, -size * 0.08, size * 0.48);
    ctx.strokeStyle = "#166b32";
    ctx.lineWidth = Math.max(2, size * 0.11);
    ctx.lineCap = "round";
    ctx.stroke();

    const angles = [-Math.PI * 0.75, -Math.PI * 0.25, Math.PI * 0.25, Math.PI * 0.75];
    for (const a of angles) {
      const lx = Math.cos(a) * dist;
      const ly = Math.sin(a) * dist;
      const grad = ctx.createRadialGradient(lx - r * 0.3, ly - r * 0.3, r * 0.1, lx, ly, r * 1.15);
      grad.addColorStop(0, "#9effbe");
      grad.addColorStop(0.55, "#2ecc6a");
      grad.addColorStop(1, "#127a3a");
      ctx.beginPath();
      ctx.arc(lx, ly, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      if (strokeColor) {
        ctx.lineWidth = Math.max(1, size * 0.04);
        ctx.strokeStyle = strokeColor;
        ctx.stroke();
      }
      // Mini błysk listka
      ctx.beginPath();
      ctx.arc(lx - r * 0.28, ly - r * 0.28, r * 0.28, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255, 255, 255, 0.42)";
      ctx.fill();
    }

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2);
    ctx.fillStyle = "#5cf291";
    ctx.fill();
    ctx.restore();
  }

  function drawVectorCoinDollar(ctx, cx, cy, size, withDisk) {
    ctx.save();
    ctx.translate(cx, cy);
    const r = size * 0.46;

    if (withDisk) {
      const rimGrad = ctx.createLinearGradient(-r, -r, r, r);
      rimGrad.addColorStop(0, "#fff4b3");
      rimGrad.addColorStop(0.45, "#f5b822");
      rimGrad.addColorStop(1, "#9c6006");
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = rimGrad;
      ctx.fill();

      const innerGrad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r * 0.85);
      innerGrad.addColorStop(0, "#ffe87a");
      innerGrad.addColorStop(0.65, "#f0a911");
      innerGrad.addColorStop(1, "#b87406");
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2);
      ctx.fillStyle = innerGrad;
      ctx.fill();
    }

    ctx.font = `800 ${Math.round(size * (withDisk ? 0.62 : 0.72))}px "Nunito", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = withDisk ? "#754100" : "rgba(0, 0, 0, 0.45)";
    ctx.fillText("$", 0, withDisk ? 1.5 : 2);
    ctx.fillStyle = withDisk ? "#fff6cc" : "#ffe066";
    ctx.fillText("$", 0, 0.5);
    ctx.restore();
  }

  function drawHudIcon(ctx, kind, cx, cy, size) {
    if (kind === "health") {
      drawVectorHeart(ctx, cx, cy, size * 0.96, "#ff99aa", "#9e0e29", "rgba(255,255,255,0.4)");
    } else if (kind === "luck") {
      drawVectorClover(ctx, cx, cy, size, "rgba(255,255,255,0.35)");
    } else {
      drawVectorCoinDollar(ctx, cx, cy, size * 0.98, true);
    }
  }

  function drawGift(ctx, kind, x, y, size, time) {
    ctx.save();
    ctx.translate(x, y);

    const w = size * 0.96;
    const h = size * 0.84;
    const halfW = w / 2;
    const topY = -h * 0.36;

    // Delikatna świetlista aura wokół prezentu dla idealnej widoczności
    const auraColor =
      kind === "health"
        ? "rgba(255, 82, 114, 0.30)"
        : kind === "luck"
        ? "rgba(67, 230, 133, 0.28)"
        : "rgba(255, 217, 92, 0.30)";
    const aura = ctx.createRadialGradient(0, 4, w * 0.15, 0, 4, w * 0.88);
    aura.addColorStop(0, auraColor);
    aura.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 4, w * 0.88, 0, Math.PI * 2);
    ctx.fill();

    // Złota kokarda 3D na górze
    const bowGrad = ctx.createLinearGradient(-w * 0.3, topY - 16, w * 0.3, topY + 2);
    bowGrad.addColorStop(0, "#fff5b8");
    bowGrad.addColorStop(0.5, "#f5b822");
    bowGrad.addColorStop(1, "#a86805");

    ctx.fillStyle = bowGrad;
    ctx.strokeStyle = "#7a4903";
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.ellipse(-w * 0.18, topY - size * 0.1, w * 0.2, size * 0.12, -0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(w * 0.18, topY - size * 0.1, w * 0.2, size * 0.12, 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Paleta pudełka
    const boxGrad = ctx.createLinearGradient(-halfW, topY, halfW, topY + h);
    if (kind === "health") {
      boxGrad.addColorStop(0, "#ff5c77");
      boxGrad.addColorStop(0.45, "#d61e3c");
      boxGrad.addColorStop(1, "#820b20");
    } else if (kind === "luck") {
      boxGrad.addColorStop(0, "#50ed8c");
      boxGrad.addColorStop(0.45, "#1fa852");
      boxGrad.addColorStop(1, "#0d5929");
    } else {
      boxGrad.addColorStop(0, "#5c9aff");
      boxGrad.addColorStop(0.45, "#2357c9");
      boxGrad.addColorStop(1, "#112a6b");
    }

    // Korpus pudełka
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.48)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 5;
    drawRoundedRect(ctx, -halfW * 0.92, topY + h * 0.18, w * 0.92, h * 0.82, 8);
    ctx.fillStyle = boxGrad;
    ctx.fill();
    ctx.restore();

    // Złota wstążka pionowa
    const ribGrad = ctx.createLinearGradient(-w * 0.08, 0, w * 0.08, 0);
    ribGrad.addColorStop(0, "#c47e0c");
    ribGrad.addColorStop(0.5, "#fff2a6");
    ribGrad.addColorStop(1, "#b87408");
    ctx.fillStyle = ribGrad;
    ctx.fillRect(-w * 0.09, topY + 2, w * 0.18, h * 0.96);

    // Wieczko
    drawRoundedRect(ctx, -halfW, topY, w, h * 0.27, 6);
    ctx.fillStyle = boxGrad;
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = ribGrad;
    ctx.fillRect(-w * 0.09, topY, w * 0.18, h * 0.27);

    // Węzeł kokardy
    drawRoundedRect(ctx, -w * 0.09, topY - size * 0.13, w * 0.18, size * 0.16, 4);
    ctx.fillStyle = "#ffe575";
    ctx.fill();
    ctx.strokeStyle = "#8a5204";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Elegancki medalion z ikoną na froncie pudełka
    const medalY = topY + h * 0.6;
    const medalR = size * 0.27;
    ctx.beginPath();
    ctx.arc(0, medalY, medalR + 2.5, 0, Math.PI * 2);
    ctx.fillStyle = "#ffe26a";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, medalY, medalR, 0, Math.PI * 2);
    ctx.fillStyle = kind === "money" ? "#0e1d4a" : "#fffaf0";
    ctx.fill();

    if (kind === "health") {
      drawVectorHeart(ctx, 0, medalY + 1, medalR * 1.48, "#ff8da1", "#9c0d28", null);
    } else if (kind === "luck") {
      drawVectorClover(ctx, 0, medalY + 1, medalR * 1.55, null);
    } else {
      drawVectorCoinDollar(ctx, 0, medalY + 1, medalR * 1.62, false);
    }

    // Drobny migoczący połysk
    const twinkle = 0.55 + Math.sin((time || 0) * 5 + x * 0.1) * 0.45;
    ctx.fillStyle = `rgba(255, 255, 255, ${twinkle.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(-halfW * 0.52, topY + 6, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawSnowball(ctx, x, y, r, time) {
    ctx.save();
    ctx.translate(x, y);

    // Mroźna poświata
    const glow = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 1.65);
    glow.addColorStop(0, "rgba(156, 240, 255, 0.55)");
    glow.addColorStop(1, "rgba(156, 240, 255, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.65, 0, Math.PI * 2);
    ctx.fill();

    // Kula śnieżna 3D
    const grad = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.12, 0, 0, r);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.55, "#d8f5ff");
    grad.addColorStop(0.88, "#7fd0f2");
    grad.addColorStop(1, "#3f94c4");
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.8)";
    ctx.stroke();

    // Małe kryształowe błyski
    const sp = 0.55 + Math.sin((time || 0) * 6 + y * 0.05) * 0.45;
    ctx.fillStyle = `rgba(255,255,255,${sp.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(-r * 0.32, -r * 0.32, r * 0.22, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawCoal(ctx, x, y, r, time) {
    ctx.save();
    ctx.translate(x, y);

    const pulse = 0.65 + Math.sin((time || 0) * 10) * 0.35;

    // Ciepła żarząca się poświata (świetny kontrast na ciemnym niebie)
    const ember = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.7);
    ember.addColorStop(0, `rgba(255, 122, 31, ${(0.48 * pulse).toFixed(2)})`);
    ember.addColorStop(1, "rgba(255, 90, 20, 0)");
    ctx.fillStyle = ember;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.7, 0, Math.PI * 2);
    ctx.fill();

    // Wielościenna bryłka węgla
    ctx.beginPath();
    ctx.moveTo(-r * 0.92, -r * 0.25);
    ctx.lineTo(-r * 0.45, -r * 0.88);
    ctx.lineTo(r * 0.42, -r * 0.82);
    ctx.lineTo(r * 0.96, -r * 0.15);
    ctx.lineTo(r * 0.72, r * 0.72);
    ctx.lineTo(-r * 0.12, r * 0.92);
    ctx.lineTo(-r * 0.84, r * 0.56);
    ctx.closePath();

    const grad = ctx.createLinearGradient(-r, -r, r, r);
    grad.addColorStop(0, "#5c677d");
    grad.addColorStop(0.35, "#2b3140");
    grad.addColorStop(1, "#12151f");
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#8a98b8";
    ctx.stroke();

    // Żarzące się pęknięcia wewnątrz węgielka
    ctx.beginPath();
    ctx.moveTo(-r * 0.38, -r * 0.15);
    ctx.lineTo(0, r * 0.08);
    ctx.lineTo(r * 0.42, -r * 0.18);
    ctx.moveTo(0, r * 0.08);
    ctx.lineTo(r * 0.18, r * 0.48);
    ctx.strokeStyle = `rgba(255, 198, 56, ${(0.85 * pulse + 0.15).toFixed(2)})`;
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.stroke();

    ctx.strokeStyle = "#ff5b14";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.restore();
  }

  function drawHeartParticle(ctx, x, y, size, alpha) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    drawVectorHeart(ctx, x, y, size, "#ff9db0", "#b81434", "rgba(255,255,255,0.45)");
    ctx.restore();
  }

  function drawFrozenBasketOverlay(ctx, w, h, time) {
    ctx.save();
    // Półprzezroczysta mroźna tafla
    const frostGrad = ctx.createLinearGradient(0, -h * 0.5, 0, h * 0.5);
    frostGrad.addColorStop(0, "rgba(224, 249, 255, 0.72)");
    frostGrad.addColorStop(0.55, "rgba(128, 224, 255, 0.42)");
    frostGrad.addColorStop(1, "rgba(70, 178, 224, 0.25)");
    drawRoundedRect(ctx, -w * 0.48, -h * 0.48, w * 0.96, h * 0.85, 18);
    ctx.fillStyle = frostGrad;
    ctx.fill();

    // Błyszczące sople lodu zwisające z rantu koszyka
    const rimY = -h * 0.28;
    const count = 8;
    for (let i = 0; i < count; i++) {
      const ix = -w * 0.36 + (i / (count - 1)) * w * 0.72;
      const len = 14 + (i % 3) * 7 + Math.sin((time || 0) * 8 + i) * 1.5;
      ctx.beginPath();
      ctx.moveTo(ix - 4.5, rimY);
      ctx.lineTo(ix + 4.5, rimY);
      ctx.lineTo(ix, rimY + len);
      ctx.closePath();
      ctx.fillStyle = "rgba(225, 250, 255, 0.9)";
      ctx.fill();
    }
    ctx.restore();
  }

  XmasGame.Sprites = {
    preloadAll,
    get,
    validate,
    drawHudIcon,
    drawGift,
    drawSnowball,
    drawCoal,
    drawHeartParticle,
    drawFrozenBasketOverlay,
    drawRoundedRect
  };
})(window);
