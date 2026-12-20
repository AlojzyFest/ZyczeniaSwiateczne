(function (global) {
  "use strict";

  const XmasGame = (global.XmasGame = global.XmasGame || {});

  XmasGame.CONFIG = {
    LOGICAL_WIDTH: 540,
    LOGICAL_HEIGHT: 960,
    TARGET_SCORE: 5,

    WISHES: {
      title: "Wesołych Świąt!",
      body: "Dużo zdrowia, szczęścia i pieniędzy!",
      signature: "Wszystkiego najlepszego od rodziny Hulaków!",
      recipientPrefix: "Dla:"
    },

    ASSETS: {
      bg_scene: "assets/bg_scene.jpg",
      boy: "assets/boy.png",
      boy_walk1: "assets/boy_walk1.png",
      boy_walk2: "assets/boy_walk2.png",
      boy_jump: "assets/boy_jump.png",
      girl: "assets/girl.png",
      girl_walk1: "assets/girl_walk1.png",
      girl_walk2: "assets/girl_walk2.png",
      dad: "assets/dad.png",
      dad_walk: "assets/dad_walk.png",
      mom: "assets/mom.png",
      mom_walk: "assets/mom_walk.png",
      dad_hug: "assets/dad_hug.png",
      mom_hug: "assets/mom_hug.png",
      basket: "assets/basket.png"
    },

    METERS: [
      {
        key: "health",
        label: "Zdrowie",
        color: "#ff5c77",
        pipFilled: "#ff4766",
        pipGlow: "#ffb3c0",
        icon: "health"
      },
      {
        key: "luck",
        label: "Szczęście",
        color: "#43e685",
        pipFilled: "#2fd16e",
        pipGlow: "#b8ffd4",
        icon: "luck"
      },
      {
        key: "money",
        label: "Pieniądze",
        color: "#ffd95c",
        pipFilled: "#f5b822",
        pipGlow: "#fff4b3",
        icon: "money"
      }
    ],

    GAMEPLAY: {
      warmupSeconds: 2.5,
      spawnIntervalStart: 1.15,
      spawnIntervalMin: 0.76,
      obstacleChanceStart: 0.18,
      obstacleChanceMax: 0.28,
      obstacleCooldown: 2.3,
      snowballRatio: 0.55,
      freezeDuration: 1.1,
      basketSpeedNormal: 1320,
      basketSpeedFrozen: 188,
      coalLocksCompleted: true,
      presentFallSpeedMin: 224,
      presentFallSpeedMax: 308,
      obstacleFallSpeedMin: 264,
      obstacleFallSpeedMax: 356
    }
  };

  /**
   * Pobiera opcjonalne imię odbiorcy z parametru URL `?dla=Imie`.
   * Zwraca oczyszczony tekst gotowy do bezpiecznego wyświetlenia przez textContent.
   */
  XmasGame.getRecipientFromUrl = function getRecipientFromUrl() {
    try {
      const params = new URLSearchParams(global.location.search || "");
      const raw = params.get("dla");
      if (!raw) return "";
      const cleaned = raw
        .replace(/[\u0000-\u001F\u007F]/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 32);
      return cleaned;
    } catch (_err) {
      return "";
    }
  };
})(window);
