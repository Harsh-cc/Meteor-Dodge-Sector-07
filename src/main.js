import './style.css';
import { MeteorGame } from './game.js';
import {
  getLeaderboard,
  saveScore,
  renderLeaderboard,
  isGlobalConfigured,
  fetchGlobalLeaderboard,
  submitGlobalScore,
} from './leaderboard.js';
import { unlockAchievement, renderAchievements, getUnlockedAchievements } from './achievements.js';
import { getSelectedSkinId, getSkinById, renderSkinSelector } from './skins.js';
import { loadStats, getRankProgress, recordRunStats, renderStatsPanel } from './stats.js';
import { getRegisteredPilot, registerPilot, signOutPilot } from './auth.js';
import { loadSettings, saveSettings } from './settings.js';
import { sound } from './audio.js';

const canvas = document.getElementById('game-canvas');
const hud = document.getElementById('hud');
const scoreEl = document.getElementById('score-value');
const hudBestEl = document.getElementById('hud-best-value');
const levelEl = document.getElementById('level-value');
const hudTimerPillEl = document.getElementById('hud-timer-pill');
const hudTimerValEl = document.getElementById('hud-timer-value');
const comboEl = document.getElementById('combo-value');
const comboBarEl = document.getElementById('combo-bar');
const puShieldEl = document.getElementById('pu-shield');
const puSlowmoEl = document.getElementById('pu-slowmo');
const puSlowmoTimeEl = document.getElementById('pu-slowmo-time');
const puShrinkEl = document.getElementById('pu-shrink');
const puShrinkTimeEl = document.getElementById('pu-shrink-time');
const pauseBtn = document.getElementById('pause-btn');
const muteBtn = document.getElementById('mute-btn');
const tutorialBannerEl = document.getElementById('tutorial-banner');
const bossHudEl = document.getElementById('boss-hud');
const bossNameTextEl = document.getElementById('boss-name-text');
const bossHpTextEl = document.getElementById('boss-hp-text');
const bossHpBarEl = document.getElementById('boss-hp-bar');

const startScreen = document.getElementById('start-screen');
const shipPreviewCanvas = document.getElementById('ship-preview');
const menuBestEl = document.getElementById('menu-best-score');
const previewSkinNameEl = document.getElementById('preview-skin-name');
const menuRankLabelEl = document.getElementById('menu-rank-label');
const menuXpBarEl = document.getElementById('menu-xp-bar');
const statsPanelEl = document.getElementById('stats-panel');
const playerNameInput = document.getElementById('player-name');
const pilotAuthBoxEl = document.getElementById('pilot-auth-box');
const registerPilotBtn = document.getElementById('register-pilot-btn');
const pilotSignedBoxEl = document.getElementById('pilot-signed-box');
const signedUsernameEl = document.getElementById('signed-username');
const signoutPilotBtn = document.getElementById('signout-pilot-btn');
const authErrorEl = document.getElementById('auth-error');
const startBtn = document.getElementById('start-btn');
const menuSettingsBtn = document.getElementById('menu-settings-btn');
const startLeaderboardEl = document.getElementById('start-leaderboard');
const startAchievementsEl = document.getElementById('start-achievements');
const skinSelectorEl = document.getElementById('skin-selector');
const achToastEl = document.getElementById('ach-toast');

const pauseScreen = document.getElementById('pause-screen');
const pauseTagEl = document.getElementById('pause-tag');
const pauseTitleEl = document.getElementById('pause-title');
const resumeBtn = document.getElementById('resume-btn');
const pauseRestartBtn = document.getElementById('pause-restart-btn');
const pauseMenuBtn = document.getElementById('pause-menu-btn');
const settingMusicEl = document.getElementById('setting-music');
const settingMusicVolEl = document.getElementById('setting-music-vol');
const settingSfxEl = document.getElementById('setting-sfx');
const settingSfxVolEl = document.getElementById('setting-sfx-vol');
const settingShakeEl = document.getElementById('setting-shake');

const gameoverScreen = document.getElementById('gameover-screen');
const gameoverTagEl = document.getElementById('gameover-tag');
const gameoverTitleEl = document.getElementById('gameover-title');
const xpEarnedLineEl = document.getElementById('xp-earned-line');
const finalScoreEl = document.getElementById('final-score');
const gameoverBestEl = document.getElementById('gameover-best');
const statDurationEl = document.getElementById('stat-duration');
const statLevelEl = document.getElementById('stat-level');
const statComboEl = document.getElementById('stat-combo');
const newRecordEl = document.getElementById('new-record');
const gameoverLeaderboardEl = document.getElementById('gameover-leaderboard');
const restartBtn = document.getElementById('restart-btn');
const gameoverMenuBtn = document.getElementById('gameover-menu-btn');

const settings = loadSettings();
let currentBest = 0;
let selectedMode = 'endless';
let lbScope = 'local';

async function refreshStartLeaderboard() {
  if (lbScope === 'local') {
    renderLeaderboard(startLeaderboardEl, getLeaderboard());
    return;
  }
  if (!isGlobalConfigured()) {
    startLeaderboardEl.innerHTML = '<li class="empty">Add Supabase keys in .env to enable Global</li>';
    return;
  }
  startLeaderboardEl.innerHTML = '<li class="empty">Loading global scores...</li>';
  const globalEntries = await fetchGlobalLeaderboard(10);
  if (!globalEntries) {
    startLeaderboardEl.innerHTML = '<li class="empty">Could not load global scores</li>';
    return;
  }
  renderLeaderboard(startLeaderboardEl, globalEntries);
}

function updateProgressionUI(stats) {
  const prog = getRankProgress(stats);
  menuRankLabelEl.textContent = `Rank ${prog.rank} • ${prog.title}`;
  menuXpBarEl.style.width = `${prog.pct}%`;
  renderStatsPanel(statsPanelEl, stats, getUnlockedAchievements().length);
}

function drawShipPreview(skin) {
  const ctx = shipPreviewCanvas.getContext('2d');
  const w = shipPreviewCanvas.width;
  const h = shipPreviewCanvas.height;
  ctx.clearRect(0, 0, w, h);

  ctx.save();
  ctx.shadowColor = skin.color;
  ctx.shadowBlur = 18;
  ctx.fillStyle = skin.color;
  const cx = w / 2;
  const cy = h / 2;
  const r = 18;

  ctx.beginPath();
  if (skin.shape === 'triangle') {
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r, cy + r);
    ctx.lineTo(cx - r, cy + r);
    ctx.closePath();
  } else if (skin.shape === 'diamond') {
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r, cy);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r, cy);
    ctx.closePath();
  } else {
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  previewSkinNameEl.textContent = skin.name;
}

function applySettingsToAll() {
  sound.setMusicEnabled(settings.musicEnabled);
  sound.setMusicVolume(settings.musicVolume);
  sound.setSfxVolume(settings.sfxVolume);
  sound.muted = !settings.sfxEnabled;

  settingMusicEl.checked = settings.musicEnabled;
  settingMusicVolEl.value = Math.round(settings.musicVolume * 100);
  settingSfxEl.checked = settings.sfxEnabled;
  settingSfxVolEl.value = Math.round(settings.sfxVolume * 100);
  settingShakeEl.checked = settings.shakeEnabled;
  muteBtn.innerHTML = sound.muted
    ? '<i class="fa-solid fa-volume-xmark"></i>'
    : '<i class="fa-solid fa-volume-high"></i>';

  game.setShakeEnabled(settings.shakeEnabled);
  saveSettings(settings);
}

let toastTimeout = null;
function showAchievementToast(def) {
  if (!def) return;
  achToastEl.innerHTML = `<i class="fa-solid fa-award"></i> Achievement Unlocked: ${def.title}`;
  achToastEl.classList.remove('hidden');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    achToastEl.classList.add('hidden');
  }, 3000);
}

const game = new MeteorGame(canvas, {
  onScore: (score) => {
    scoreEl.textContent = score;
  },
  onLevel: (level) => {
    levelEl.textContent = level;
  },
  onCombo: (combo) => {
    comboEl.textContent = `x${combo}`;
  },
  onHudTick: ({ mode, timeRemaining, bossNumber, combo, comboTimer, maxComboTimer, shield, slowMoTimer, shrinkTimer }) => {
    const pct = combo > 1 ? Math.max(0, Math.min(100, (comboTimer / maxComboTimer) * 100)) : 0;
    comboBarEl.style.width = `${pct}%`;

    const isTimed = mode === 'time60' || mode === 'time120';
    hudTimerPillEl.classList.toggle('hidden', !isTimed);
    if (isTimed) {
      hudTimerValEl.textContent = `${Math.ceil(timeRemaining)}s`;
    }
    if (mode === 'bossrush' && bossNumber > 0) {
      bossNameTextEl.innerHTML = `<i class="fa-solid fa-skull"></i> THE DEVOURER #${bossNumber}`;
    } else {
      bossNameTextEl.innerHTML = `<i class="fa-solid fa-skull"></i> THE DEVOURER`;
    }

    puShieldEl.classList.toggle('hidden', !shield);
    puSlowmoEl.classList.toggle('hidden', slowMoTimer <= 0);
    if (slowMoTimer > 0) puSlowmoTimeEl.textContent = `${Math.ceil(slowMoTimer)}s`;

    puShrinkEl.classList.toggle('hidden', shrinkTimer <= 0);
    if (shrinkTimer > 0) puShrinkTimeEl.textContent = `${Math.ceil(shrinkTimer)}s`;
  },
  onBossUpdate: (boss) => {
    if (!boss) {
      bossHudEl.classList.add('hidden');
      return;
    }
    bossHudEl.classList.remove('hidden');
    bossHpTextEl.textContent = `${boss.hp} / ${boss.maxHp}`;
    bossHpBarEl.style.width = `${Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100))}%`;
  },
  onAchievement: (id) => {
    const unlocked = unlockAchievement(id);
    if (unlocked) {
      showAchievementToast(unlocked);
      renderAchievements(startAchievementsEl);
    }
  },
  onGameOver: ({ mode, score, duration, maxLevel, maxCombo, starsCollected, bossesDefeated, timeUp }) => {
    hud.classList.add('hidden');
    bossHudEl.classList.add('hidden');

    if (timeUp) {
      gameoverTagEl.textContent = 'MISSION COMPLETE';
      gameoverTagEl.classList.remove('danger');
      gameoverTitleEl.textContent = 'TIME UP!';
      gameoverTitleEl.style.color = '#38bdf8';
    } else {
      gameoverTagEl.textContent = 'MISSION FAILED';
      gameoverTagEl.classList.add('danger');
      gameoverTitleEl.textContent = 'GAME OVER';
      gameoverTitleEl.style.color = '';
    }

    finalScoreEl.textContent = score;
    statDurationEl.textContent = `${duration}s`;
    statLevelEl.textContent = maxLevel;
    statComboEl.textContent = `x${maxCombo}`;

    const { stats, xpEarned, rankedUp } = recordRunStats({
      mode,
      score,
      duration,
      starsCollected,
      bossesDefeated,
    });
    xpEarnedLineEl.textContent = rankedUp ? `+${xpEarned} XP • RANK UP!` : `+${xpEarned} XP`;
    updateProgressionUI(stats);

    const pilot = getRegisteredPilot();
    const activeName = pilot ? pilot.username : playerNameInput.value || 'Pilot';
    const { entries, isNewRecord } = saveScore(activeName, score);
    currentBest = entries.length > 0 ? entries[0].score : 0;
    menuBestEl.textContent = currentBest;
    hudBestEl.textContent = currentBest;
    gameoverBestEl.textContent = currentBest;

    newRecordEl.classList.toggle('hidden', !isNewRecord);
    renderLeaderboard(gameoverLeaderboardEl, entries);
    submitGlobalScore(activeName, score, mode, pilot?.playerId || null).then(() => refreshStartLeaderboard());
    renderSkinSelector(skinSelectorEl, currentBest, (skin) => {
      game.setSkin(skin);
      drawShipPreview(skin);
    }, stats);
    gameoverScreen.classList.remove('hidden');
  },
});

// Initial render
const initialEntries = getLeaderboard();
currentBest = initialEntries.length > 0 ? initialEntries[0].score : 0;
const initialStats = loadStats(currentBest);
menuBestEl.textContent = currentBest;
hudBestEl.textContent = currentBest;
renderLeaderboard(startLeaderboardEl, initialEntries);
renderAchievements(startAchievementsEl);
updateProgressionUI(initialStats);

const initialSkin = getSkinById(getSelectedSkinId());
game.setSkin(initialSkin);
drawShipPreview(initialSkin);
renderSkinSelector(skinSelectorEl, currentBest, (skin) => {
  game.setSkin(skin);
  drawShipPreview(skin);
}, initialStats);

// Mode selector
document.querySelectorAll('.mode-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.mode-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    selectedMode = btn.dataset.mode;
  });
});

// Leaderboard scope toggle (Local / Global)
document.querySelectorAll('.lb-scope-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.lb-scope-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    lbScope = btn.dataset.scope;
    refreshStartLeaderboard();
  });
});

function syncPilotUI() {
  const pilot = getRegisteredPilot();
  if (pilot) {
    pilotAuthBoxEl.classList.add('hidden');
    pilotSignedBoxEl.classList.remove('hidden');
    signedUsernameEl.textContent = `@${pilot.username}`;
  } else {
    pilotAuthBoxEl.classList.remove('hidden');
    pilotSignedBoxEl.classList.add('hidden');
  }
}

syncPilotUI();

registerPilotBtn.addEventListener('click', async () => {
  authErrorEl.classList.add('hidden');
  authErrorEl.classList.remove('success');
  registerPilotBtn.disabled = true;
  const res = await registerPilot(playerNameInput.value);
  registerPilotBtn.disabled = false;
  if (!res.ok) {
    authErrorEl.textContent = res.error;
    authErrorEl.classList.remove('hidden');
    return;
  }
  syncPilotUI();
  authErrorEl.textContent = 'Pilot registered successfully!';
  authErrorEl.classList.add('success');
  authErrorEl.classList.remove('hidden');
  setTimeout(() => {
    authErrorEl.classList.add('hidden');
    authErrorEl.classList.remove('success');
  }, 3000);
});

signoutPilotBtn.addEventListener('click', () => {
  signOutPilot();
  syncPilotUI();
});

applySettingsToAll();

// Tabs on Start Screen
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.add('hidden'));
    btn.classList.add('active');
    document.getElementById(`tab-${btn.dataset.tab}`).classList.remove('hidden');
  });
});

let tutorialTimeout = null;
function launchGame() {
  startScreen.classList.add('hidden');
  gameoverScreen.classList.add('hidden');
  pauseScreen.classList.add('hidden');
  hudBestEl.textContent = currentBest;
  hud.classList.remove('hidden');
  game.start({ mode: selectedMode });

  try {
    if (!localStorage.getItem('meteor_dodge_tutorial_seen')) {
      localStorage.setItem('meteor_dodge_tutorial_seen', '1');
      tutorialBannerEl.classList.remove('hidden');
      clearTimeout(tutorialTimeout);
      tutorialTimeout = setTimeout(() => {
        tutorialBannerEl.classList.add('hidden');
      }, 5000);
    }
  } catch {
    // Ignore when localStorage is unavailable (e.g. sandboxed iframe)
  }
}

function goToMainMenu() {
  game.returnToMenu();
  hud.classList.add('hidden');
  bossHudEl.classList.add('hidden');
  pauseScreen.classList.add('hidden');
  gameoverScreen.classList.add('hidden');
  startScreen.classList.remove('hidden');
}

function openSettingsFromMenu() {
  pauseTagEl.textContent = 'SYSTEM CONFIG';
  pauseTitleEl.textContent = 'SETTINGS';
  resumeBtn.textContent = 'BACK';
  pauseRestartBtn.classList.add('hidden');
  pauseMenuBtn.classList.add('hidden');
  pauseScreen.classList.remove('hidden');
}

function togglePause() {
  if (!game.alive) return;
  if (game.paused) {
    pauseScreen.classList.add('hidden');
    game.resume();
  } else {
    pauseTagEl.textContent = 'SYSTEM PAUSED';
    pauseTitleEl.textContent = 'PAUSED';
    resumeBtn.textContent = 'RESUME';
    pauseRestartBtn.classList.remove('hidden');
    pauseMenuBtn.classList.remove('hidden');
    game.pause();
    pauseScreen.classList.remove('hidden');
  }
}

startBtn.addEventListener('click', launchGame);
restartBtn.addEventListener('click', launchGame);
menuSettingsBtn.addEventListener('click', openSettingsFromMenu);
pauseBtn.addEventListener('click', togglePause);
pauseRestartBtn.addEventListener('click', launchGame);
pauseMenuBtn.addEventListener('click', goToMainMenu);
gameoverMenuBtn.addEventListener('click', goToMainMenu);

resumeBtn.addEventListener('click', () => {
  if (game.alive) {
    togglePause();
  } else {
    pauseScreen.classList.add('hidden');
  }
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
    if (game.alive) {
      togglePause();
    } else if (!pauseScreen.classList.contains('hidden')) {
      pauseScreen.classList.add('hidden');
    }
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.alive && !game.paused) {
    togglePause();
  }
});

settingMusicEl.addEventListener('change', (e) => {
  settings.musicEnabled = e.target.checked;
  function syncPilotUI() {
  const pilot = getRegisteredPilot();
  if (pilot) {
    pilotAuthBoxEl.classList.add('hidden');
    pilotSignedBoxEl.classList.remove('hidden');
    signedUsernameEl.textContent = `@${pilot.username}`;
  } else {
    pilotAuthBoxEl.classList.remove('hidden');
    pilotSignedBoxEl.classList.add('hidden');
  }
}

syncPilotUI();

registerPilotBtn.addEventListener('click', async () => {
  authErrorEl.classList.add('hidden');
  authErrorEl.classList.remove('success');
  registerPilotBtn.disabled = true;
  const res = await registerPilot(playerNameInput.value);
  registerPilotBtn.disabled = false;
  if (!res.ok) {
    authErrorEl.textContent = res.error;
    authErrorEl.classList.remove('hidden');
    return;
  }
  syncPilotUI();
  authErrorEl.textContent = 'Pilot registered successfully!';
  authErrorEl.classList.add('success');
  authErrorEl.classList.remove('hidden');
  setTimeout(() => {
    authErrorEl.classList.add('hidden');
    authErrorEl.classList.remove('success');
  }, 3000);
});

signoutPilotBtn.addEventListener('click', () => {
  signOutPilot();
  syncPilotUI();
});

applySettingsToAll();
  if (settings.musicEnabled && game.alive && !game.paused) {
    sound.startMusic();
  }
});

settingMusicVolEl.addEventListener('input', (e) => {
  settings.musicVolume = Number(e.target.value) / 100;
  function syncPilotUI() {
  const pilot = getRegisteredPilot();
  if (pilot) {
    pilotAuthBoxEl.classList.add('hidden');
    pilotSignedBoxEl.classList.remove('hidden');
    signedUsernameEl.textContent = `@${pilot.username}`;
  } else {
    pilotAuthBoxEl.classList.remove('hidden');
    pilotSignedBoxEl.classList.add('hidden');
  }
}

syncPilotUI();

registerPilotBtn.addEventListener('click', async () => {
  authErrorEl.classList.add('hidden');
  authErrorEl.classList.remove('success');
  registerPilotBtn.disabled = true;
  const res = await registerPilot(playerNameInput.value);
  registerPilotBtn.disabled = false;
  if (!res.ok) {
    authErrorEl.textContent = res.error;
    authErrorEl.classList.remove('hidden');
    return;
  }
  syncPilotUI();
  authErrorEl.textContent = 'Pilot registered successfully!';
  authErrorEl.classList.add('success');
  authErrorEl.classList.remove('hidden');
  setTimeout(() => {
    authErrorEl.classList.add('hidden');
    authErrorEl.classList.remove('success');
  }, 3000);
});

signoutPilotBtn.addEventListener('click', () => {
  signOutPilot();
  syncPilotUI();
});

applySettingsToAll();
});

settingSfxEl.addEventListener('change', (e) => {
  settings.sfxEnabled = e.target.checked;
  function syncPilotUI() {
  const pilot = getRegisteredPilot();
  if (pilot) {
    pilotAuthBoxEl.classList.add('hidden');
    pilotSignedBoxEl.classList.remove('hidden');
    signedUsernameEl.textContent = `@${pilot.username}`;
  } else {
    pilotAuthBoxEl.classList.remove('hidden');
    pilotSignedBoxEl.classList.add('hidden');
  }
}

syncPilotUI();

registerPilotBtn.addEventListener('click', async () => {
  authErrorEl.classList.add('hidden');
  authErrorEl.classList.remove('success');
  registerPilotBtn.disabled = true;
  const res = await registerPilot(playerNameInput.value);
  registerPilotBtn.disabled = false;
  if (!res.ok) {
    authErrorEl.textContent = res.error;
    authErrorEl.classList.remove('hidden');
    return;
  }
  syncPilotUI();
  authErrorEl.textContent = 'Pilot registered successfully!';
  authErrorEl.classList.add('success');
  authErrorEl.classList.remove('hidden');
  setTimeout(() => {
    authErrorEl.classList.add('hidden');
    authErrorEl.classList.remove('success');
  }, 3000);
});

signoutPilotBtn.addEventListener('click', () => {
  signOutPilot();
  syncPilotUI();
});

applySettingsToAll();
});

settingSfxVolEl.addEventListener('input', (e) => {
  settings.sfxVolume = Number(e.target.value) / 100;
  function syncPilotUI() {
  const pilot = getRegisteredPilot();
  if (pilot) {
    pilotAuthBoxEl.classList.add('hidden');
    pilotSignedBoxEl.classList.remove('hidden');
    signedUsernameEl.textContent = `@${pilot.username}`;
  } else {
    pilotAuthBoxEl.classList.remove('hidden');
    pilotSignedBoxEl.classList.add('hidden');
  }
}

syncPilotUI();

registerPilotBtn.addEventListener('click', async () => {
  authErrorEl.classList.add('hidden');
  authErrorEl.classList.remove('success');
  registerPilotBtn.disabled = true;
  const res = await registerPilot(playerNameInput.value);
  registerPilotBtn.disabled = false;
  if (!res.ok) {
    authErrorEl.textContent = res.error;
    authErrorEl.classList.remove('hidden');
    return;
  }
  syncPilotUI();
  authErrorEl.textContent = 'Pilot registered successfully!';
  authErrorEl.classList.add('success');
  authErrorEl.classList.remove('hidden');
  setTimeout(() => {
    authErrorEl.classList.add('hidden');
    authErrorEl.classList.remove('success');
  }, 3000);
});

signoutPilotBtn.addEventListener('click', () => {
  signOutPilot();
  syncPilotUI();
});

applySettingsToAll();
});

settingShakeEl.addEventListener('change', (e) => {
  settings.shakeEnabled = e.target.checked;
  function syncPilotUI() {
  const pilot = getRegisteredPilot();
  if (pilot) {
    pilotAuthBoxEl.classList.add('hidden');
    pilotSignedBoxEl.classList.remove('hidden');
    signedUsernameEl.textContent = `@${pilot.username}`;
  } else {
    pilotAuthBoxEl.classList.remove('hidden');
    pilotSignedBoxEl.classList.add('hidden');
  }
}

syncPilotUI();

registerPilotBtn.addEventListener('click', async () => {
  authErrorEl.classList.add('hidden');
  authErrorEl.classList.remove('success');
  registerPilotBtn.disabled = true;
  const res = await registerPilot(playerNameInput.value);
  registerPilotBtn.disabled = false;
  if (!res.ok) {
    authErrorEl.textContent = res.error;
    authErrorEl.classList.remove('hidden');
    return;
  }
  syncPilotUI();
  authErrorEl.textContent = 'Pilot registered successfully!';
  authErrorEl.classList.add('success');
  authErrorEl.classList.remove('hidden');
  setTimeout(() => {
    authErrorEl.classList.add('hidden');
    authErrorEl.classList.remove('success');
  }, 3000);
});

signoutPilotBtn.addEventListener('click', () => {
  signOutPilot();
  syncPilotUI();
});

applySettingsToAll();
});

muteBtn.addEventListener('click', () => {
  settings.sfxEnabled = !settings.sfxEnabled;
  function syncPilotUI() {
  const pilot = getRegisteredPilot();
  if (pilot) {
    pilotAuthBoxEl.classList.add('hidden');
    pilotSignedBoxEl.classList.remove('hidden');
    signedUsernameEl.textContent = `@${pilot.username}`;
  } else {
    pilotAuthBoxEl.classList.remove('hidden');
    pilotSignedBoxEl.classList.add('hidden');
  }
}

syncPilotUI();

registerPilotBtn.addEventListener('click', async () => {
  authErrorEl.classList.add('hidden');
  authErrorEl.classList.remove('success');
  registerPilotBtn.disabled = true;
  const res = await registerPilot(playerNameInput.value);
  registerPilotBtn.disabled = false;
  if (!res.ok) {
    authErrorEl.textContent = res.error;
    authErrorEl.classList.remove('hidden');
    return;
  }
  syncPilotUI();
  authErrorEl.textContent = 'Pilot registered successfully!';
  authErrorEl.classList.add('success');
  authErrorEl.classList.remove('hidden');
  setTimeout(() => {
    authErrorEl.classList.add('hidden');
    authErrorEl.classList.remove('success');
  }, 3000);
});

signoutPilotBtn.addEventListener('click', () => {
  signOutPilot();
  syncPilotUI();
});

applySettingsToAll();
});
