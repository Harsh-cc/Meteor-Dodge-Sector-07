const SKIN_KEY = 'meteor_dodge_skin_v1';

export const SKINS = [
  { id: 'classic', name: 'Classic Red', color: '#ef4444', shape: 'circle', unlockScore: 0 },
  { id: 'cyan', name: 'Neon Cyan', color: '#38bdf8', shape: 'circle', unlockScore: 150 },
  { id: 'gold', name: 'Solar Gold', color: '#fbbf24', shape: 'diamond', unlockScore: 300 },
  { id: 'ship', name: 'Starship', color: '#a855f7', shape: 'triangle', unlockScore: 500 },
  { id: 'emerald', name: 'Plasma Emerald', color: '#10b981', shape: 'diamond', unlockScore: 800, unlockRank: 3 },
  { id: 'voidnova', name: 'Void Nova', color: '#f43f5e', shape: 'triangle', unlockBosses: 3, unlockRank: 5 },
];

export function getSelectedSkinId() {
  try {
    return localStorage.getItem(SKIN_KEY) || 'classic';
  } catch {
    return 'classic';
  }
}

export function setSelectedSkinId(id) {
  try {
    localStorage.setItem(SKIN_KEY, id);
  } catch {
    // Ignore storage errors
  }
}

export function getSkinById(id) {
  return SKINS.find((s) => s.id === id) || SKINS[0];
}

export function isSkinUnlocked(skin, bestScore, stats = { rank: 1, bossesDefeated: 0 }) {
  if (skin.unlockScore !== undefined && bestScore >= skin.unlockScore) return true;
  if (skin.unlockRank !== undefined && (stats.rank || 1) >= skin.unlockRank) return true;
  if (skin.unlockBosses !== undefined && (stats.bossesDefeated || 0) >= skin.unlockBosses) return true;
  return false;
}

export function renderSkinSelector(containerEl, bestScore, onSelect, stats = { rank: 1, bossesDefeated: 0 }) {
  if (!containerEl) return;
  const selectedId = getSelectedSkinId();
  containerEl.innerHTML = '';

  SKINS.forEach((skin) => {
    const unlocked = isSkinUnlocked(skin, bestScore, stats);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `skin-btn ${skin.id === selectedId ? 'active' : ''} ${unlocked ? '' : 'locked'}`;
    btn.disabled = !unlocked;
    const reqText = skin.unlockBosses
      ? `Rank ${skin.unlockRank} or ${skin.unlockBosses} Bosses`
      : skin.unlockRank
        ? `Rank ${skin.unlockRank} or ${skin.unlockScore} pts`
        : `Unlock at ${skin.unlockScore} pts`;
    btn.title = unlocked ? skin.name : reqText;

    const dot = document.createElement('span');
    dot.className = 'skin-dot';
    dot.style.background = skin.color;

    const label = document.createElement('span');
    if (unlocked) {
      label.textContent = skin.name;
    } else {
      const shortReq = skin.unlockRank ? `R${skin.unlockRank}` : `${skin.unlockScore}`;
      label.innerHTML = `<i class="fa-solid fa-lock"></i> ${shortReq}`;
    }

    btn.append(dot, label);
    if (unlocked) {
      btn.addEventListener('click', () => {
        setSelectedSkinId(skin.id);
        onSelect(skin);
        renderSkinSelector(containerEl, bestScore, onSelect, stats);
      });
    }
    containerEl.appendChild(btn);
  });
}
