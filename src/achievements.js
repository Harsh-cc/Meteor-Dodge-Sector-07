const ACHIEVEMENTS_KEY = 'meteor_dodge_achievements_v1';

export const ACHIEVEMENT_DEFS = [
  { id: 'level_3', title: 'Rising Pilot', desc: 'Reach Level 3' },
  { id: 'level_5', title: 'Ace Survivor', desc: 'Reach Level 5' },
  { id: 'score_500', title: 'Meteor Dodger', desc: 'Score 500+ points' },
  { id: 'near_miss_5', title: 'Close Call', desc: 'Get 5 near-misses in one run' },
  { id: 'survive_60', title: 'Veteran', desc: 'Survive 60 seconds in one run' },
  { id: 'boss_slayer', title: 'Devourer Slayer', desc: 'Defeat The Devourer' },
];

export function getUnlockedAchievements() {
  try {
    const raw = localStorage.getItem(ACHIEVEMENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function unlockAchievement(id) {
  const unlocked = getUnlockedAchievements();
  if (unlocked.includes(id)) return null;

  unlocked.push(id);
  try {
    localStorage.setItem(ACHIEVEMENTS_KEY, JSON.stringify(unlocked));
  } catch {
    // Ignore storage quota errors
  }

  return ACHIEVEMENT_DEFS.find((a) => a.id === id) || null;
}

export function renderAchievements(containerEl) {
  if (!containerEl) return;
  const unlocked = getUnlockedAchievements();
  containerEl.innerHTML = '';

  ACHIEVEMENT_DEFS.forEach((def) => {
    const badge = document.createElement('div');
    const isUnlocked = unlocked.includes(def.id);
    badge.className = `ach-badge ${isUnlocked ? 'unlocked' : 'locked'}`;
    badge.title = def.desc;
    badge.innerHTML = isUnlocked
      ? `<i class="fa-solid fa-medal"></i> ${def.title}`
      : `<i class="fa-solid fa-lock"></i> ${def.title}`;
    containerEl.appendChild(badge);
  });
}
