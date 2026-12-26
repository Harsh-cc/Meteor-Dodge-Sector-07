import { sound } from './audio.js';

export class MeteorGame {
  constructor(canvas, { onScore, onLevel, onCombo, onHudTick, onBossUpdate, onGameOver, onAchievement }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onScore = onScore;
    this.onLevel = onLevel;
    this.onCombo = onCombo;
    this.onHudTick = onHudTick;
    this.onBossUpdate = onBossUpdate;
    this.onGameOver = onGameOver;
    this.onAchievement = onAchievement;

    this._resizeCanvas();
    this.isMobile = 'ontouchstart' in window || navigator.maxTouchPoints > 0 || this.width <= 768;

    this.player = {
      x: this.width / 2,
      y: this.height - 80,
      targetX: this.width / 2,
      targetY: this.height - 80,
      baseRadius: 15,
      radius: 15,
      shield: false,
      slowMoTimer: 0,
      shrinkTimer: 0,
      skin: { color: '#ef4444', shape: 'circle' },
    };

    this.stars = this._createStars(90);
    this.meteors = [];
    this.powerUps = [];
    this.collectibles = [];
    this.blackHoles = [];
    this.boss = null;
    this.weakPointOrb = null;
    this.lastBossLevel = 0;
    this.warnings = [];
    this.floatingTexts = [];
    this.particles = [];
    this.playerTrail = [];
    this.keys = new Set();
    this.paused = false;
    this.shakeEnabled = true;
    this.hitStopTimer = 0;
    this.shakeTimer = 0;
    this.shakeIntensity = 0;
    this.stormFlashTimer = 0;
    this.levelFlashTimer = 0;
    this.alive = false;
    this.score = 0;
    this.level = 1;
    this.combo = 1;
    this.maxCombo = 1;
    this.comboTimer = 0;
    this.elapsedTime = 0;
    this.nearMissCount = 0;
    this.lastTime = 0;
    this.collectibleTimer = 0;
    this.blackHoleTimer = 0;
    this.stormTimer = 0;
    this.lastStormLevel = 0;
    this.spawnTimer = 0;
    this.powerUpTimer = 0;
    this.rafId = null;

    this._bindEvents();
    this._drawIdleBackground();
  }

  _createStars(count) {
    return Array.from({ length: count }, () => {
      const layer = Math.random();
      const depth = layer < 0.5 ? 0.5 : layer < 0.85 ? 1 : 1.7;
      return {
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        r: depth * 1.1,
        speed: depth * 22,
        alpha: Math.min(0.85, depth * 0.4),
      };
    });
  }

  _bindEvents() {
    const updateTarget = (clientX, clientY, target) => {
      if (target && target.closest && target.closest('.overlay, .hud, button, input, label')) {
        return;
      }
      this.player.targetX = Math.max(this.player.radius, Math.min(this.width - this.player.radius, clientX));
      this.player.targetY = Math.max(this.player.radius, Math.min(this.height - this.player.radius, clientY));
    };

    window.addEventListener('mousemove', (e) => updateTarget(e.clientX, e.clientY, e.target));
    window.addEventListener('mousedown', (e) => updateTarget(e.clientX, e.clientY, e.target));

    window.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches[0]) updateTarget(e.touches[0].clientX, e.touches[0].clientY, e.target);
      },
      { passive: true }
    );

    window.addEventListener(
      'touchmove',
      (e) => {
        if (e.touches[0]) updateTarget(e.touches[0].clientX, e.touches[0].clientY, e.target);
      },
      { passive: true }
    );

    window.addEventListener('keydown', (e) => {
      this.keys.add(e.key.toLowerCase());
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });

    window.addEventListener('resize', () => {
      this._resizeCanvas();
    this.isMobile = 'ontouchstart' in window || navigator.maxTouchPoints > 0 || this.width <= 768;
      this.stars = this._createStars(90);
      if (!this.alive) this._drawIdleBackground();
    });
  }

  _resizeCanvas() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
  }

  setSkin(skin) {
    if (skin) {
      this.player.skin = skin;
    }
  }

  setShakeEnabled(enabled) {
    this.shakeEnabled = enabled;
  }

  pause() {
    if (!this.alive || this.paused) return;
    this.paused = true;
    sound.stopMusic();
  }

  resume() {
    if (!this.alive || !this.paused) return;
    this.paused = false;
    this.lastTime = performance.now();
    sound.startMusic();
    this.rafId = requestAnimationFrame((t) => this._loop(t));
  }

  returnToMenu() {
    this.alive = false;
    this.paused = false;
    this.boss = null;
    this.weakPointOrb = null;
    if (this.onBossUpdate) this.onBossUpdate(null);
    if (this.rafId) cancelAnimationFrame(this.rafId);
    sound.stopMusic();
    this._drawIdleBackground();
  }

  _drawIdleBackground() {
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.ctx.fillStyle = '#05070e';
    this.ctx.fillRect(0, 0, this.width, this.height);
    for (const s of this.stars) {
      this.ctx.fillStyle = `rgba(255, 255, 255, ${s.alpha})`;
      this.ctx.beginPath();
      this.ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      this.ctx.fill();
    }
  }

  start({ mode = 'endless' } = {}) {
    this.mode = mode;
    this.timeRemaining = mode === 'time60' ? 60 : mode === 'time120' ? 120 : 0;
    this.starsCollected = 0;
    this.bossesDefeated = 0;
    this.bossRushBreather = 0;
    this.runEnded = false;
    this.meteors = [];
    this.powerUps = [];
    this.collectibles = [];
    this.blackHoles = [];
    this.boss = null;
    this.weakPointOrb = null;
    this.lastBossLevel = 0;
    this.warnings = [];
    this.floatingTexts = [];
    this.particles = [];
    this.playerTrail = [];
    this.shakeTimer = 0;
    this.shakeIntensity = 0;
    this.stormFlashTimer = 0;
    this.levelFlashTimer = 0;
    this.score = 0;
    this.level = 1;
    this.combo = 1;
    this.maxCombo = 1;
    this.comboTimer = 0;
    this.elapsedTime = 0;
    this.nearMissCount = 0;
    this.collectibleTimer = 0;
    this.blackHoleTimer = 0;
    this.stormTimer = 0;
    this.lastStormLevel = 0;
    this.spawnTimer = 0;
    this.powerUpTimer = 0;
    this.alive = true;
    this.paused = false;
    this.hitStopTimer = 0;
    this.player.x = this.width / 2;
    this.player.y = this.height - 80;
    this.player.targetX = this.player.x;
    this.player.targetY = this.player.y;
    this.player.radius = this.player.baseRadius;
    this.player.shield = false;
    this.player.slowMoTimer = 0;
    this.player.shrinkTimer = 0;

    this.onScore(0);
    this.onLevel(1);
    if (this.onCombo) this.onCombo(1);
    if (this.onBossUpdate) this.onBossUpdate(null);
    sound.setIntensity(1, false);
    sound.playStart();
    sound.startMusic();

    if (this.mode === 'bossrush') {
      this._spawnBoss(1);
    }

    this.lastTime = performance.now();
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = requestAnimationFrame((t) => this._loop(t));
  }

  _spawnMeteor() {
    const mobileSpeedScale = this.isMobile ? 0.8 : 1;
    const baseSpeed = (155 + Math.min(this.level - 1, 10) * 14) * mobileSpeedScale;
    const colors = ['#ef4444', '#f97316', '#f59e0b', '#dc2626', '#fb7185'];
    const roll = Math.random();

    // Sniper meteor (from level 2+)
    if (this.level >= 2 && roll < 0.08) {
      this.warnings.push({
        x: Math.random() * (this.width - 40) + 20,
        timer: 0.6,
      });
      return;
    }

    // Splitter meteor (from level 3+)
    if (this.level >= 3 && roll < 0.16) {
      this.meteors.push({
        x: Math.random() * this.width,
        y: -12,
        m: 0,
        vy: baseSpeed * 0.85,
        radius: 6,
        color: '#a855f7',
        type: 'splitter',
        splitY: this.height * (0.3 + Math.random() * 0.25),
        hasSplit: false,
        nearMissed: false,
        trail: [],
      });
      return;
    }

    this.meteors.push({
      x: Math.random() * this.width,
      y: -12,
      m: 0,
      vy: baseSpeed + Math.random() * 100,
      radius: 3,
      color: colors[Math.floor(Math.random() * colors.length)],
      type: 'normal',
      nearMissed: false,
      trail: [],
    });
  }

  _spawnPowerUp() {
    const types = [
      { type: 'shield', color: '#38bdf8', label: 'S' },
      { type: 'slowmo', color: '#eab308', label: 'T' },
      { type: 'shrink', color: '#4ade80', label: 'M' },
    ];
    const picked = types[Math.floor(Math.random() * types.length)];
    this.powerUps.push({
      x: Math.random() * (this.width - 60) + 30,
      y: -16,
      vy: 120,
      radius: 12,
      ...picked,
    });
  }

  _addScore(basePoints, bumpCombo = false) {
    const total = Math.round(basePoints * this.combo);
    this.score += total;
    this.onScore(this.score);

    if (bumpCombo) {
      this.combo = Math.min(5, this.combo + 1);
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;
      this.comboTimer = 3;
      if (this.onCombo) this.onCombo(this.combo);
    }

    const newLevel = Math.floor(this.score / 400) + 1;
    if (newLevel > this.level) {
      this.level = newLevel;
      this.onLevel(this.level);
      this.levelFlashTimer = 0.6;
      sound.playLevelUp();
      this._spawnParticles(this.player.x, this.player.y, '#38bdf8', 18);
      this._triggerShake(4, 0.18);
      if (this.onAchievement) {
        if (this.level >= 3) this.onAchievement('level_3');
        if (this.level >= 5) this.onAchievement('level_5');
      }
      if (this.mode !== 'bossrush') {
        if (this.level === 2) {
          this._addFloatingText(this.width / 2, this.height * 0.22, '⚠ NEW DANGER: SNIPER METEORS!', '#38bdf8');
        } else if (this.level === 3) {
          this._addFloatingText(this.width / 2, this.height * 0.22, '⚠ NEW DANGER: SPLITTER METEORS!', '#c084fc');
        } else if (this.level === 4) {
          this._addFloatingText(this.width / 2, this.height * 0.22, '⚠ NEW DANGER: BLACK HOLES!', '#a855f7');
        }
        if (this.level % 5 === 0 && this.level !== this.lastBossLevel && !this.boss) {
          this.lastBossLevel = this.level;
          this._spawnBoss(Math.floor(this.level / 5));
        } else if (this.level % 3 === 0 && this.level !== this.lastStormLevel && !this.boss) {
          this.lastStormLevel = this.level;
          this.stormTimer = 10;
          this.stormFlashTimer = 0.35;
          this._addFloatingText(this.width / 2, this.height * 0.28, '⚠ METEOR STORM! ⚠', '#f97316');
          this._triggerShake(6, 0.3);
        }
      }
    }
    if (this.score >= 500 && this.onAchievement) {
      this.onAchievement('score_500');
    }
    return total;
  }

  _spawnCollectible() {
    const angle = Math.random() * Math.PI * 2;
    const speed = 55 + Math.random() * 45;
    this.collectibles.push({
      x: Math.random() * (this.width - 80) + 40,
      y: Math.random() * (this.height - 140) + 70,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: 9,
      life: 8,
    });
  }

  _spawnBlackHole() {
    this.blackHoles.push({
      x: Math.random() * (this.width - 160) + 80,
      y: Math.random() * (this.height - 200) + 100,
      radius: 24,
      pullRadius: 260,
      life: 8,
      angle: 0,
    });
  }

  _spawnBoss(encounter = 1) {
    const maxHp = 160;
    this.boss = {
      x: this.width / 2,
      y: 96,
      radius: this.isMobile ? 38 : 46,
      hp: maxHp,
      maxHp,
      encounter,
      phaseTimer: 0,
      attackTimer: 1.8,
      telegraphTimer: 0,
      pendingAttack: null,
      barrageCount: 0,
      gapAngle: Math.PI / 2,
      enraged: false,
      vulnerable: false,
      vulnTimer: 0,
      angle: 0,
    };
    this.weakPointOrb = null;
    this._addFloatingText(this.width / 2, this.height * 0.28, '⚠ BOSS: THE DEVOURER ⚠', '#ef4444');
    this._triggerShake(7, 0.35);
    if (this.onBossUpdate) {
      this.onBossUpdate({ hp: maxHp, maxHp });
    }
  }

  _spawnWeakPointOrb() {
    const dir = Math.random() < 0.5 ? 1 : -1;
    this.weakPointOrb = {
      x: Math.random() * (this.width - 140) + 70,
      y: this.height * (0.28 + Math.random() * 0.24),
      vx: dir * (this.isMobile ? 65 : 85),
      radius: 13,
    };
  }

  _damageBoss(amount) {
    if (!this.boss) return;
    this.boss.hp = Math.max(0, this.boss.hp - amount);
    this._addFloatingText(this.boss.x, this.boss.y + this.boss.radius + 14, `-${amount} HP`, '#38bdf8');
    this._spawnParticles(this.boss.x, this.boss.y, '#38bdf8', 14);
    sound.playPowerUp();
    if (this.onBossUpdate) {
      this.onBossUpdate({ hp: this.boss.hp, maxHp: this.boss.maxHp });
    }

    if (this.boss.hp > 0 && !this.boss.enraged && this.boss.hp <= this.boss.maxHp * 0.5) {
      this.boss.enraged = true;
      this._addFloatingText(this.width / 2, this.height * 0.28, '⚠ BOSS ENRAGED! ⚠', '#f43f5e');
      this._triggerShake(7, 0.3);
      sound.playLevelUp();
    }

    if (this.boss.hp <= 0) {
      const bx = this.boss.x;
      const by = this.boss.y;
      this.boss = null;
      this.weakPointOrb = null;
      this.bossesDefeated += 1;
      if (this.onBossUpdate) this.onBossUpdate(null);

      this.hitStopTimer = 0.06;
      this._triggerShake(10, 0.4);
      this._spawnParticles(bx, by, '#ef4444', 28);
      this._spawnParticles(bx, by, '#fbbf24', 20);
      sound.playLevelUp();

      const bonus = this._addScore(300, false);
      this._addFloatingText(this.width / 2, this.height * 0.32, `DEVOURER DEFEATED! +${bonus}`, '#fbbf24');
      this._spawnCollectible();
      this._spawnCollectible();
      if (this.onAchievement) {
        this.onAchievement('boss_slayer');
      }
      if (this.mode === 'bossrush') {
        this.bossRushBreather = 2.5;
        this._spawnPowerUp();
      }
    }
  }

  _fireBossBarrage() {
    if (!this.boss) return;
    const b = this.boss;
    b.barrageCount += 1;
    const count = this.isMobile ? 7 : 9;
    const speed = ((this.isMobile ? 205 : 245) + b.encounter * 14) * (b.enraged ? 1.2 : 1);
    const wide = b.barrageCount % 2 === 0;
    const spreadStep = wide ? 0.28 : 0.19;
    const aimOffset = wide ? 0 : (this.player.x - b.x) * 0.002;

    for (let i = 0; i < count; i++) {
      const spread = (i - (count - 1) / 2) * spreadStep + aimOffset;
      const canSplit = b.encounter >= 5 && i % 3 === 1;
      this.meteors.push({
        x: b.x + Math.sin(spread) * 32,
        y: b.y + b.radius * 0.7,
        m: spread * 2.4,
        vy: speed,
        radius: canSplit ? 5.5 : 3.5,
        color: canSplit ? '#a855f7' : '#f97316',
        type: canSplit ? 'splitter' : 'normal',
        splitY: canSplit ? this.height * (0.45 + Math.random() * 0.2) : 0,
        hasSplit: false,
        missTier: 0,
        trail: [],
      });
    }
  }

  _fireBossSniperLanes() {
    if (!this.boss) return;
    const lanes = this.isMobile ? [this.player.x, this.player.x - 110] : [this.player.x - 130, this.player.x, this.player.x + 130];
    for (const rawX of lanes) {
      const x = Math.max(30, Math.min(this.width - 30, rawX));
      this.warnings.push({ x, timer: 0.75 });
    }
  }

  _fireBossSniperLock() {
    if (!this.boss || !this.boss.lockedTarget) return;
    const b = this.boss;
    const dx = b.lockedTarget.x - b.x;
    const dy = b.lockedTarget.y - b.y;
    const baseAngle = Math.atan2(dy, dx);
    const speed = ((this.isMobile ? 340 : 410) + b.encounter * 20) * (b.enraged ? 1.2 : 1);
    const offsets = this.isMobile ? [0] : [-0.14, 0, 0.14];

    for (const off of offsets) {
      const ang = baseAngle + off;
      this.meteors.push({
        x: b.x + Math.cos(ang) * b.radius,
        y: b.y + Math.sin(ang) * b.radius,
        m: Math.cos(ang) * (speed / 60),
        vy: Math.sin(ang) * speed,
        radius: 4,
        color: '#ef4444',
        type: 'sniper',
        missTier: 0,
        trail: [],
      });
    }
    b.lockedTarget = null;
  }

  _fireBossVoidBurst() {
    if (!this.boss) return;
    const b = this.boss;
    const total = this.isMobile ? 14 : 18;
    const speed = ((this.isMobile ? 175 : 210) + b.encounter * 10) * (b.enraged ? 1.2 : 1);
    const gapWidth = this.isMobile ? 0.8 : 0.65;
    b.gapAngle = (b.gapAngle + 0.9 + Math.random() * 1.2) % (Math.PI * 2);

    this._spawnParticles(b.x, b.y, '#a855f7', 18);
    sound.playLevelUp();

    for (let i = 0; i < total; i++) {
      const ang = (i / total) * Math.PI * 2;
      const diff = Math.abs(Math.atan2(Math.sin(ang - b.gapAngle), Math.cos(ang - b.gapAngle)));
      if (diff < gapWidth / 2) continue;

      this.meteors.push({
        x: b.x + Math.cos(ang) * (b.radius + 6),
        y: b.y + Math.sin(ang) * (b.radius + 6),
        m: Math.cos(ang) * (speed / 60),
        vy: Math.sin(ang) * speed + 95,
        radius: 3.5,
        color: '#c084fc',
        type: 'sniper',
        missTier: 0,
        trail: [],
      });
    }
  }

  _updateBoss(dt) {
    const b = this.boss;
    if (!b) return;

    b.phaseTimer += dt;
    b.angle += dt * 1.8;
    const margin = b.radius + 30;
    const span = Math.max(40, this.width / 2 - margin);
    b.x = this.width / 2 + Math.sin(b.phaseTimer * 0.9) * span;
    if (b.encounter >= 6) {
      const midY = this.height * 0.28;
      const ampY = this.height * 0.16;
      b.y = midY + Math.sin(b.phaseTimer * 1.35) * ampY;
    } else {
      b.y = 96 + Math.sin(b.phaseTimer * 1.8) * 14;
    }

    // Vulnerability phase
    if (b.vulnerable) {
      b.vulnTimer -= dt;
      if (this.weakPointOrb) {
        this.weakPointOrb.x += this.weakPointOrb.vx * dt;
        if (this.weakPointOrb.x < 50 || this.weakPointOrb.x > this.width - 50) {
          this.weakPointOrb.vx *= -1;
        }
        const dx = this.weakPointOrb.x - this.player.x;
        const dy = this.weakPointOrb.y - this.player.y;
        const dist = this.weakPointOrb.radius + this.player.radius;
        if (dx * dx + dy * dy <= dist * dist) {
          this._spawnParticles(this.weakPointOrb.x, this.weakPointOrb.y, '#38bdf8', 16);
          this.weakPointOrb = null;
          this._damageBoss(35);
          if (!this.boss) return;
          // Boss immediately counter-attacks with a targeted sniper lock
          b.vulnerable = false;
          b.pendingAttack = 'sniper';
          b.lockedTarget = { x: this.player.x, y: this.player.y };
          b.telegraphTimer = 0.65;
          b.attackTimer = 1.6;
        }
      }
      if (b.vulnTimer <= 0) {
        b.vulnerable = false;
        this.weakPointOrb = null;
        this._addFloatingText(b.x, b.y + b.radius + 14, 'CORE SEALED!', '#f97316');
      }
    } else {
      // Attack cycle
      if (b.telegraphTimer > 0) {
        b.telegraphTimer -= dt;
        if (b.telegraphTimer <= 0) {
          if (b.pendingAttack === 'barrage') {
            this._fireBossBarrage();
          } else if (b.pendingAttack === 'sniper') {
            this._fireBossSniperLock();
          } else if (b.pendingAttack === 'lanes') {
            this._fireBossSniperLanes();
          } else if (b.pendingAttack === 'voidburst') {
            this._fireBossVoidBurst();
          }
          b.pendingAttack = null;
        }
      } else {
        b.attackTimer -= dt;
        if (b.attackTimer <= 0) {
          const baseCd = Math.max(1.5, 2.3 - (b.encounter - 1) * 0.2) * (b.enraged ? 0.75 : 1);
          const pool = ['barrage'];
          if (b.encounter >= 2) pool.push('sniper');
          if (b.encounter >= 3) pool.push('lanes');
          if (b.encounter >= 4) pool.push('voidburst');

          if (Math.random() < 0.26) {
            b.vulnerable = true;
            b.vulnTimer = 3.5;
            this._spawnWeakPointOrb();
            this._addFloatingText(b.x, b.y + b.radius + 14, 'CORE EXPOSED!', '#38bdf8');
            b.attackTimer = baseCd + 1.2;
          } else {
            const pick = pool[Math.floor(Math.random() * pool.length)];
            b.pendingAttack = pick;
            if (pick === 'sniper') {
              b.lockedTarget = { x: this.player.x, y: this.player.y };
              b.telegraphTimer = 0.75;
              b.attackTimer = baseCd;
            } else if (pick === 'voidburst') {
              b.telegraphTimer = 0.85;
              this._addFloatingText(b.x, b.y + b.radius + 14, 'VOID BURST!', '#c084fc');
              b.attackTimer = baseCd + 0.4;
            } else {
              b.telegraphTimer = 0.65;
              b.attackTimer = baseCd;
            }
          }
        }
      }
    }

    // Player collision with boss body
    const dx = b.x - this.player.x;
    const dy = b.y - this.player.y;
    const hitDist = b.radius + this.player.radius - 4;
    if (dx * dx + dy * dy <= hitDist * hitDist) {
      if (this.player.shield) {
        this.player.shield = false;
        this._addFloatingText(this.player.x, this.player.y - 20, 'SHIELD SAVED!', '#38bdf8');
        this._spawnParticles(this.player.x, this.player.y, '#38bdf8', 16);
        this._triggerShake(5, 0.2);
        sound.playPowerUp();
        this.player.targetY = Math.min(this.height - 40, b.y + b.radius + 50);
      } else {
        this._endRun(false);
      }
    }
  }

  _addFloatingText(x, y, text, color) {
    this.floatingTexts.push({ x, y, text, color, life: 0.8 });
  }

  _spawnParticles(x, y, color, count = 16) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= 120) {
        this.particles.shift();
      }
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 180 + 50;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: Math.random() * 2.5 + 1.5,
        color,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
      });
    }
  }

  _triggerShake(intensity = 6, duration = 0.25) {
    if (!this.shakeEnabled) return;
    this.shakeIntensity = intensity;
    this.shakeTimer = duration;
  }

  _loop(now) {
    if (!this.alive || this.paused) return;

    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;

    if (this.hitStopTimer > 0) {
      this.hitStopTimer -= dt;
      this._render();
      this.rafId = requestAnimationFrame((t) => this._loop(t));
      return;
    }

    this._update(dt);
    this._render();

    if (this.alive && !this.paused) {
      this.rafId = requestAnimationFrame((t) => this._loop(t));
    }
  }

  _endRun(timeUp = false) {
    if (this.runEnded) return;
    this.runEnded = true;
    this.alive = false;
    sound.stopMusic();
    if (timeUp) {
      sound.playLevelUp();
    } else {
      this.hitStopTimer = 0.05;
      this._spawnParticles(this.player.x, this.player.y, '#ef4444', 28);
      this._triggerShake(10, 0.35);
      sound.playGameOver();
    }
    this.onGameOver({
      mode: this.mode,
      score: this.score,
      duration: Math.floor(this.elapsedTime),
      maxLevel: this.level,
      maxCombo: this.maxCombo,
      starsCollected: this.starsCollected,
      bossesDefeated: this.bossesDefeated,
      timeUp,
    });
  }

  _update(dt) {
    // Elapsed time & shake timer
    this.elapsedTime += dt;
    if (this.mode === 'time60' || this.mode === 'time120') {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      if (this.timeRemaining <= 0) {
        this._endRun(true);
        return;
      }
    }
    if (this.elapsedTime >= 60 && this.onAchievement) {
      this.onAchievement('survive_60');
    }
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }
    if (this.stormFlashTimer > 0) {
      this.stormFlashTimer = Math.max(0, this.stormFlashTimer - dt);
    }
    if (this.levelFlashTimer > 0) {
      this.levelFlashTimer = Math.max(0, this.levelFlashTimer - dt);
    }

    // Power-up timers
    if (this.player.slowMoTimer > 0) {
      this.player.slowMoTimer = Math.max(0, this.player.slowMoTimer - dt);
    }
    if (this.player.shrinkTimer > 0) {
      this.player.shrinkTimer = Math.max(0, this.player.shrinkTimer - dt);
      this.player.radius = 9;
    } else {
      this.player.radius = this.player.baseRadius;
    }

    const meteorTimeScale = this.player.slowMoTimer > 0 ? 0.45 : 1;

    // Keyboard movement (WASD / Arrow keys)
    const keySpeed = 420 * dt;
    let kx = 0;
    let ky = 0;
    if (this.keys.has('arrowleft') || this.keys.has('a')) kx -= 1;
    if (this.keys.has('arrowright') || this.keys.has('d')) kx += 1;
    if (this.keys.has('arrowup') || this.keys.has('w')) ky -= 1;
    if (this.keys.has('arrowdown') || this.keys.has('s')) ky += 1;
    if (kx !== 0 || ky !== 0) {
      const len = Math.hypot(kx, ky);
      this.player.targetX = Math.max(this.player.radius, Math.min(this.width - this.player.radius, this.player.targetX + (kx / len) * keySpeed));
      this.player.targetY = Math.max(this.player.radius, Math.min(this.height - this.player.radius, this.player.targetY + (ky / len) * keySpeed));
    }

    // Smooth player movement
    const lerp = 1 - Math.pow(0.001, dt);
    this.player.x += (this.player.targetX - this.player.x) * lerp;
    this.player.y += (this.player.targetY - this.player.y) * lerp;

    this.playerTrail.push({ x: this.player.x, y: this.player.y });
    if (this.playerTrail.length > 10) {
      this.playerTrail.shift();
    }

    // Update stars
    for (const s of this.stars) {
      s.y += s.speed * dt * meteorTimeScale;
      if (s.y > this.height) {
        s.y = 0;
        s.x = Math.random() * this.width;
      }
    }

    // Combo decay timer
    if (this.combo > 1) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 1;
        if (this.onCombo) this.onCombo(1);
      }
    }

    // Spawn collectible stars (faster in Time Attack)
    const starInterval = this.mode === 'time60' || this.mode === 'time120' ? 1.6 : 2.2;
    this.collectibleTimer += dt;
    if (this.collectibleTimer >= starInterval) {
      this.collectibleTimer = 0;
      if (this.collectibles.length < 5) {
        this._spawnCollectible();
      }
    }

    // Update collectibles
    for (let i = this.collectibles.length - 1; i >= 0; i--) {
      const c = this.collectibles[i];
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      if (c.x < c.radius || c.x > this.width - c.radius) c.vx *= -1;
      if (c.y < c.radius + 40 || c.y > this.height - c.radius) c.vy *= -1;
      c.life -= dt;
      if (c.life <= 0) {
        this.collectibles.splice(i, 1);
        continue;
      }
      const dx = c.x - this.player.x;
      const dy = c.y - this.player.y;
      const dist = c.radius + this.player.radius;
      if (dx * dx + dy * dy <= dist * dist) {
        this.starsCollected += 1;
        const gained = this._addScore(5, true);
        this._addFloatingText(c.x, c.y - 10, `+${gained} ★`, '#fbbf24');
        this._spawnParticles(c.x, c.y, '#fbbf24', 12);
        sound.playPowerUp();
        this.collectibles.splice(i, 1);
      }
    }

    // Spawn power-ups every ~9 seconds
    this.powerUpTimer += dt;
    if (this.powerUpTimer >= 9) {
      this.powerUpTimer = 0;
      this._spawnPowerUp();
    }

    // Update sniper warnings
    for (let i = this.warnings.length - 1; i >= 0; i--) {
      const w = this.warnings[i];
      w.timer -= dt * meteorTimeScale;
      if (w.timer <= 0) {
        this.meteors.push({
          x: w.x,
          y: -12,
          m: 0,
          vy: 560 + (this.level - 1) * 40,
          radius: 3.5,
          color: '#38bdf8',
          type: 'sniper',
          nearMissed: false,
          trail: [],
        });
        this.warnings.splice(i, 1);
      }
    }

    // Update power-ups
    for (let i = this.powerUps.length - 1; i >= 0; i--) {
      const p = this.powerUps[i];
      p.y += p.vy * dt;
      if (p.y - p.radius > this.height + 20) {
        this.powerUps.splice(i, 1);
        continue;
      }

      const dx = p.x - this.player.x;
      const dy = p.y - this.player.y;
      const collectDist = p.radius + this.player.radius;
      if (dx * dx + dy * dy <= collectDist * collectDist) {
        sound.playPowerUp();
        if (p.type === 'shield') {
          this.player.shield = true;
          this._addFloatingText(p.x, p.y, 'SHIELD!', '#38bdf8');
        } else if (p.type === 'slowmo') {
          this.player.slowMoTimer = 4;
          this._addFloatingText(p.x, p.y, 'SLOW-MO!', '#eab308');
        } else if (p.type === 'shrink') {
          this.player.shrinkTimer = 5;
          this._addFloatingText(p.x, p.y, 'SHRINK!', '#4ade80');
        }
        this.powerUps.splice(i, 1);
      }
    }

    // Meteor Storm timer
    if (this.stormTimer > 0) {
      this.stormTimer -= dt;
      if (this.stormTimer <= 0) {
        this.stormTimer = 0;
        this.stormFlashTimer = 0.35;
        const bonus = this._addScore(100, false);
        this._addFloatingText(this.width / 2, this.height * 0.28, `STORM SURVIVED +${bonus}!`, '#4ade80');
        sound.playLevelUp();
      }
    }

    // Spawn & update black holes (from level 4+, every ~14s)
    if (this.level >= 4) {
      this.blackHoleTimer += dt;
      if (this.blackHoleTimer >= 14) {
        this.blackHoleTimer = 0;
        if (this.blackHoles.length < 1) {
          this._spawnBlackHole();
        }
      }
    }

    for (let i = this.blackHoles.length - 1; i >= 0; i--) {
      const bh = this.blackHoles[i];
      bh.life -= dt;
      bh.angle += dt * 3;
      if (bh.life <= 0) {
        this.blackHoles.splice(i, 1);
        continue;
      }

      // Strongly pull player toward black hole
      const pdx = bh.x - this.player.x;
      const pdy = bh.y - this.player.y;
      const pDist = Math.hypot(pdx, pdy);
      if (pDist > 5 && pDist < bh.pullRadius) {
        const mobilePullScale = this.isMobile ? 0.75 : 1;
        const pull = (1 - pDist / bh.pullRadius) * 260 * mobilePullScale * dt;
        const px = (pdx / pDist) * pull;
        const py = (pdy / pDist) * pull;
        this.player.x += px;
        this.player.y += py;
        this.player.targetX += px * 0.5;
        this.player.targetY += py * 0.5;
      }

      // Lightweight inward-spiraling ambient particles
      if (Math.random() < dt * 10 && this.particles.length < 120) {
        const ang = Math.random() * Math.PI * 2;
        const dist = bh.radius + 35 + Math.random() * 65;
        const px = bh.x + Math.cos(ang) * dist;
        const py = bh.y + Math.sin(ang) * dist;
        this.particles.push({
          x: px,
          y: py,
          vx: (bh.x - px) * 1.4,
          vy: (bh.y - py) * 1.4,
          radius: 1.4,
          color: '#c084fc',
          life: 0.45,
          maxLife: 0.45,
        });
      }
    }

    // Boss update & Boss Rush breather
    if (this.boss) {
      this._updateBoss(dt);
      if (!this.alive) return;
    } else if (this.mode === 'bossrush') {
      if (this.bossRushBreather > 0) {
        this.bossRushBreather -= dt;
        if (this.bossRushBreather <= 0) {
          this._spawnBoss(this.bossesDefeated + 1);
        }
      }
    }

    // Spawn meteors gradually faster as level increases (paused during boss fight & Boss Rush)
    if (!this.boss && this.mode !== 'bossrush') {
      const mobileSpawnScale = this.isMobile ? 1.45 : 1;
      const baseInterval = Math.max(0.13, 0.25 - (this.level - 1) * 0.01) * mobileSpawnScale;
      const spawnInterval = this.stormTimer > 0 ? baseInterval * 0.7 : baseInterval;
      this.spawnTimer += dt * meteorTimeScale;
      while (this.spawnTimer >= spawnInterval) {
        this.spawnTimer -= spawnInterval;
        this._spawnMeteor();
      }
    }

    // Update meteors & check collisions / near-misses
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.trail.push({ x: m.x, y: m.y });
      if (m.trail.length > 16) {
        m.trail.shift();
      }

      const mDt = dt * meteorTimeScale;
      if (m.type === 'sniper') {
        m.x += m.m * (mDt * 60);
        m.y += m.vy * mDt;
      } else {
        // Original snake-like random walk movement, frame-rate independent
        const frameScale = mDt * 60;
        m.m += (Math.random() - 0.5) * frameScale;
        m.x += m.m * frameScale;
        m.y += m.vy * mDt;
      }

      // Black hole gravitational pull on meteors (and swallow at center)
      let swallowed = false;
      for (const bh of this.blackHoles) {
        const bdx = bh.x - m.x;
        const bdy = bh.y - m.y;
        const bDist = Math.hypot(bdx, bdy);
        if (bDist < bh.radius) {
          this._spawnParticles(m.x, m.y, '#c084fc', 6);
          this.meteors.splice(i, 1);
          swallowed = true;
          break;
        }
        if (bDist < bh.pullRadius) {
          const pull = (1 - bDist / bh.pullRadius) * 360 * mDt;
          m.x += (bdx / bDist) * pull;
          m.y += (bdy / bDist) * pull;
        }
      }
      if (swallowed) continue;

      // Splitter meteor splits halfway down
      if (m.type === 'splitter' && !m.hasSplit && m.y >= m.splitY) {
        m.hasSplit = true;
        this._spawnParticles(m.x, m.y, '#c084fc', 10);
        for (const offset of [-1.8, 0, 1.8]) {
          this.meteors.push({
            x: m.x,
            y: m.y,
            m: offset,
            vy: m.vy * 1.15,
            radius: 3,
            color: '#c084fc',
            type: 'normal',
            nearMissed: false,
            trail: [],
          });
        }
        this.meteors.splice(i, 1);
        continue;
      }

      if (m.y - m.radius > this.height + 20) {
        this.meteors.splice(i, 1);
        continue;
      }

      const dx = m.x - this.player.x;
      const dy = m.y - this.player.y;
      const distSq = dx * dx + dy * dy;
      const hitDist = m.radius + this.player.radius - 2;

      if (distSq <= hitDist * hitDist) {
        if (this.player.shield) {
          this.player.shield = false;
          this.meteors.splice(i, 1);
          this._addFloatingText(this.player.x, this.player.y - 20, 'SHIELD SAVED!', '#38bdf8');
          this._spawnParticles(this.player.x, this.player.y, '#38bdf8', 16);
          this._triggerShake(5, 0.2);
          sound.playPowerUp();
          continue;
        }
        this._endRun(false);
        return;
      }

      // 3-tier near-miss scoring: very near (+50), near (+10), miss (+1)
      const veryNearDist = hitDist + 14;
      const nearDist = hitDist + 32;
      const missDist = hitDist + 56;
      const tier = m.missTier || 0;

      if (tier < 3 && distSq <= veryNearDist * veryNearDist) {
        m.missTier = 3;
        this.nearMissCount += 1;
        const gained = this._addScore(50, true);
        this._addFloatingText(this.player.x, this.player.y - 24, `+${gained} VERY NEAR!`, '#fbbf24');
        sound.playNearMiss();
        if (this.nearMissCount >= 5 && this.onAchievement) {
          this.onAchievement('near_miss_5');
        }
      } else if (tier < 2 && distSq <= nearDist * nearDist) {
        m.missTier = 2;
        this.nearMissCount += 1;
        const gained = this._addScore(10, true);
        this._addFloatingText(this.player.x, this.player.y - 22, `+${gained} NEAR MISS!`, '#38bdf8');
        sound.playNearMiss();
        if (this.nearMissCount >= 5 && this.onAchievement) {
          this.onAchievement('near_miss_5');
        }
      } else if (tier < 1 && distSq <= missDist * missDist) {
        m.missTier = 1;
        this._addScore(1, false);
      }
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }

    // Update floating texts
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y -= 35 * dt;
      ft.life -= dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
      }
    }

    if (this.onHudTick) {
      this.onHudTick({
        mode: this.mode,
        timeRemaining: this.timeRemaining,
        bossNumber: this.boss ? this.boss.encounter : 0,
        combo: this.combo,
        comboTimer: this.comboTimer,
        maxComboTimer: 3,
        shield: this.player.shield,
        slowMoTimer: this.player.slowMoTimer,
        shrinkTimer: this.player.shrinkTimer,
      });
    }
  }

  _render() {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // Clean background (no ghosting streaks)
    ctx.fillStyle = '#05070e';
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.save();
    if (this.shakeTimer > 0) {
      const sx = (Math.random() - 0.5) * this.shakeIntensity * 2;
      const sy = (Math.random() - 0.5) * this.shakeIntensity * 2;
      ctx.translate(sx, sy);
    }

    // Stars
    for (const s of this.stars) {
      ctx.fillStyle = `rgba(255, 255, 255, ${s.alpha})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Black holes
    for (const bh of this.blackHoles) {
      ctx.save();
      ctx.translate(bh.x, bh.y);
      ctx.rotate(bh.angle);
      const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, bh.radius * 2.2);
      grad.addColorStop(0, '#000000');
      grad.addColorStop(0.55, 'rgba(168, 85, 247, 0.55)');
      grad.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, bh.radius * 2.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(192, 132, 252, 0.7)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, bh.radius + 8, 0, Math.PI * 2);
      ctx.stroke();

      ctx.rotate(-bh.angle * 2.2);
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.45)';
      ctx.setLineDash([4, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, bh.radius + 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Boss & Weak-Point Orb
    if (this.boss) {
      const b = this.boss;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);

      const coreColor = b.vulnerable ? '#38bdf8' : b.telegraphTimer > 0 ? '#f97316' : '#ef4444';
      ctx.shadowColor = coreColor;
      ctx.shadowBlur = 22;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = coreColor;
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 6]);
      ctx.stroke();

      ctx.fillStyle = coreColor;
      ctx.beginPath();
      ctx.arc(0, 0, b.radius * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Targeted aim line & reticle during sniper lock telegraph
      if (b.pendingAttack === 'sniper' && b.lockedTarget && b.telegraphTimer > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.75)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.lockedTarget.x, b.lockedTarget.y);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(b.lockedTarget.x, b.lockedTarget.y, 16, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    if (this.weakPointOrb) {
      const o = this.weakPointOrb;
      const pulse = 1 + Math.sin(performance.now() * 0.008) * 0.16;
      ctx.save();
      ctx.fillStyle = '#38bdf8';
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.radius * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // Collectible stars (subtle pulse)
    const starPulse = 1 + Math.sin(performance.now() * 0.006) * 0.14;
    for (const c of this.collectibles) {
      ctx.save();
      ctx.fillStyle = '#fbbf24';
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 12 * starPulse;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.radius * starPulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#05070e';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', c.x, c.y + 0.5);
      ctx.restore();
    }

    // Sniper warning lines
    for (const w of this.warnings) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(w.x, 0);
      ctx.lineTo(w.x, this.height);
      ctx.stroke();
      ctx.restore();
    }

    // Power-ups (vector symbols)
    for (const p of this.powerUps) {
      ctx.save();
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#05070e';
      ctx.fillStyle = '#05070e';
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (p.type === 'shield') {
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - 5);
        ctx.lineTo(p.x + 5, p.y - 3);
        ctx.lineTo(p.x + 4, p.y + 2);
        ctx.lineTo(p.x, p.y + 6);
        ctx.lineTo(p.x - 4, p.y + 2);
        ctx.lineTo(p.x - 5, p.y - 3);
        ctx.closePath();
        ctx.stroke();
      } else if (p.type === 'slowmo') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 5.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - 3);
        ctx.lineTo(p.x, p.y);
        ctx.lineTo(p.x + 2.5, p.y + 1.5);
        ctx.stroke();
      } else if (p.type === 'shrink') {
        ctx.beginPath();
        ctx.moveTo(p.x - 5, p.y - 3);
        ctx.lineTo(p.x - 2, p.y);
        ctx.lineTo(p.x - 5, p.y + 3);
        ctx.moveTo(p.x + 5, p.y - 3);
        ctx.lineTo(p.x + 2, p.y);
        ctx.lineTo(p.x + 5, p.y + 3);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Meteors (thin fading tail + small solid head)
    for (const m of this.meteors) {
      const len = m.trail.length;
      for (let j = 0; j < len; j++) {
        const pt = m.trail[j];
        const ratio = (j + 1) / (len + 1);
        ctx.save();
        ctx.globalAlpha = ratio * 0.65;
        ctx.fillStyle = m.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, m.radius * ratio * 0.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Top-edge danger indicators for incoming off-screen meteors & sniper warnings
    for (const m of this.meteors) {
      if (m.y < 0 && m.x >= 0 && m.x <= this.width) {
        ctx.fillStyle = m.color;
        ctx.beginPath();
        ctx.moveTo(m.x, 12);
        ctx.lineTo(m.x - 4, 4);
        ctx.lineTo(m.x + 4, 4);
        ctx.closePath();
        ctx.fill();
      }
    }
    for (const w of this.warnings) {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(w.x, 14);
      ctx.lineTo(w.x - 5, 4);
      ctx.lineTo(w.x + 5, 4);
      ctx.closePath();
      ctx.fill();
    }

    // Player engine trail
    const skinColor = this.player.skin?.color || '#ef4444';
    const trailLen = this.playerTrail.length;
    for (let i = 0; i < trailLen; i++) {
      const pt = this.playerTrail[i];
      const ratio = (i + 1) / (trailLen + 1);
      ctx.save();
      ctx.globalAlpha = ratio * 0.35;
      ctx.fillStyle = skinColor;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, this.player.radius * ratio * 0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Player
    ctx.save();
    const skinShape = this.player.skin?.shape || 'circle';
    const r = this.player.radius;
    ctx.shadowColor = skinColor;
    ctx.shadowBlur = 18;
    ctx.fillStyle = skinColor;
    ctx.beginPath();
    if (skinShape === 'triangle') {
      ctx.moveTo(this.player.x, this.player.y - r);
      ctx.lineTo(this.player.x + r, this.player.y + r);
      ctx.lineTo(this.player.x - r, this.player.y + r);
      ctx.closePath();
    } else if (skinShape === 'diamond') {
      ctx.moveTo(this.player.x, this.player.y - r);
      ctx.lineTo(this.player.x + r, this.player.y);
      ctx.lineTo(this.player.x, this.player.y + r);
      ctx.lineTo(this.player.x - r, this.player.y);
      ctx.closePath();
    } else {
      ctx.arc(this.player.x, this.player.y, r, 0, Math.PI * 2);
    }
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 2;
    ctx.stroke();

    if (this.player.shield) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(this.player.x, this.player.y, this.player.radius + 6, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (this.levelFlashTimer > 0) {
      const progress = 1 - this.levelFlashTimer / 0.6;
      ctx.globalAlpha = 1 - progress;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(this.player.x, this.player.y, this.player.radius + 10 + progress * 45, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Particles
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Floating texts
    for (const ft of this.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.life / 0.8);
      ctx.fillStyle = ft.color;
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore();

    // Subtle Meteor Storm edge vignette & start/end flash
    if (this.stormTimer > 0 || this.stormFlashTimer > 0) {
      const alpha = this.stormFlashTimer > 0 ? 0.22 * (this.stormFlashTimer / 0.35) : 0.12;
      const vig = ctx.createRadialGradient(
        this.width / 2,
        this.height / 2,
        Math.min(this.width, this.height) * 0.35,
        this.width / 2,
        this.height / 2,
        Math.max(this.width, this.height) * 0.72
      );
      vig.addColorStop(0, 'rgba(239, 68, 68, 0)');
      vig.addColorStop(1, `rgba(239, 68, 68, ${alpha})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    // Active Meteor Storm banner
    if (this.stormTimer > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(249, 115, 22, 0.9)';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`⚠ METEOR STORM (${Math.ceil(this.stormTimer)}s)`, this.width / 2, 34);
      ctx.restore();
    }
  }
}
