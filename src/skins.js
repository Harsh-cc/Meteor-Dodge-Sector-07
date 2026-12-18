const SKIN_KEY = 'meteor_dodge_skin_v1';

export const SKINS = [
  { id: 'classic', name: 'Classic Red', color: '#ef4444', shape: 'circle', unlockScore: 0 },
  { id: 'cyan', name: 'Neon Cyan', color: '#38bdf8', shape: 'circle', unlockScore: 150 },
  { id: 'gold', name: 'Solar Gold', color: '#fbbf24', shape: 'diamond', unlockScore: 300 },
  { id: 'ship', name: 'Starship', color: '#a855f7', shape: 'triangle', unlockScore: 500 },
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

export function renderSkinSelector(containerEl, bestScore, onSelect) {
  if (!containerEl) return;
  const selectedId = getSelectedSkinId();
  containerEl.innerHTML = '';

  SKINS.forEach((skin) => {
    const unlocked = bestScore >= skin.unlockScore;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `skin-btn ${skin.id === selectedId ? 'active' : ''} ${unlocked ? '' : 'locked'}`;
    btn.disabled = !unlocked;
    btn.title = unlocked ? skin.name : `Unlock at ${skin.unlockScore} pts`;

    const dot = document.createElement('span');
    dot.className = 'skin-dot';
    dot.style.background = skin.color;

    const label = document.createElement('span');
    if (unlocked) {
      label.textContent = skin.name;
    } else {
      label.innerHTML = `<i class="fa-solid fa-lock"></i> ${skin.unlockScore}`;
    }

    btn.append(dot, label);
    if (unlocked) {
      btn.addEventListener('click', () => {
        setSelectedSkinId(skin.id);
        onSelect(skin);
        renderSkinSelector(containerEl, bestScore, onSelect);
      });
    }
    containerEl.appendChild(btn);
  });
}
