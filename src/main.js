import './style.css';
import { MeteorGame } from './game.js';
import { getLeaderboard, saveScore, renderLeaderboard } from './leaderboard.js';
import { unlockAchievement, renderAchievements } from './achievements.js';
import { getSelectedSkinId, getSkinById, renderSkinSelector } from './skins.js';
import { sound } from './audio.js';

const canvas = document.getElementById('game-canvas');
const hud = document.getElementById('hud');
const scoreEl = document.getElementById('score-value');
const levelEl = document.getElementById('level-value');
const comboEl = document.getElementById('combo-value');
const muteBtn = document.getElementById('mute-btn');

const startScreen = document.getElementById('start-screen');
const playerNameInput = document.getElementById('player-name');
const startBtn = document.getElementById('start-btn');
const startLeaderboardEl = document.getElementById('start-leaderboard');
const startAchievementsEl = document.getElementById('start-achievements');
const skinSelectorEl = document.getElementById('skin-selector');
const achToastEl = document.getElementById('ach-toast');

const gameoverScreen = document.getElementById('gameover-screen');
const finalScoreEl = document.getElementById('final-score');
const newRecordEl = document.getElementById('new-record');
const gameoverLeaderboardEl = document.getElementById('gameover-leaderboard');
const restartBtn = document.getElementById('restart-btn');

// Initial leaderboard & achievements render
const initialEntries = getLeaderboard();
renderLeaderboard(startLeaderboardEl, initialEntries);
renderAchievements(startAchievementsEl);

let toastTimeout = null;
function showAchievementToast(def) {
  if (!def) return;
  achToastEl.textContent = `🏅 Achievement Unlocked: ${def.title}`;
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
  onAchievement: (id) => {
    const unlocked = unlockAchievement(id);
    if (unlocked) {
      showAchievementToast(unlocked);
      renderAchievements(startAchievementsEl);
    }
  },
  onGameOver: (finalScore) => {
    hud.classList.add('hidden');
    finalScoreEl.textContent = `Score: ${finalScore}`;

    const { entries, isNewRecord } = saveScore(playerNameInput.value, finalScore);
    newRecordEl.classList.toggle('hidden', !isNewRecord);
    renderLeaderboard(gameoverLeaderboardEl, entries);
    const bestScore = entries.length > 0 ? entries[0].score : 0;
    renderSkinSelector(skinSelectorEl, bestScore, (skin) => game.setSkin(skin));
    gameoverScreen.classList.remove('hidden');
  },
});

const initialBest = initialEntries.length > 0 ? initialEntries[0].score : 0;
game.setSkin(getSkinById(getSelectedSkinId()));
renderSkinSelector(skinSelectorEl, initialBest, (skin) => game.setSkin(skin));

function launchGame() {
  startScreen.classList.add('hidden');
  gameoverScreen.classList.add('hidden');
  hud.classList.remove('hidden');
  game.start();
}

startBtn.addEventListener('click', launchGame);
restartBtn.addEventListener('click', launchGame);

muteBtn.addEventListener('click', () => {
  const muted = sound.toggleMute();
  muteBtn.textContent = muted ? '🔇' : '🔊';
});
