const STATS_KEY = 'meteor_dodge_stats_v1';

const DEFAULT_STATS = {
  totalRuns: 0,
  totalTime: 0,
  highScore: 0,
  bestEndlessTime: 0,
  totalStars: 0,
  bossesDefeated: 0,
  bestBossRush: 0,
  xp: 0,
  rank: 1,
};

export function xpForNextRank(rank) {
  return 100 + (rank - 1) * 75;
}

export function getRankTitle(rank) {
  if (rank >= 12) return 'Legend';
  if (rank >= 8) return 'Commander';
  if (rank >= 5) return 'Ace';
  if (rank >= 3) return 'Pilot';
  return 'Cadet';
}

export function loadStats(fallbackHighScore = 0) {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) {
      return { ...DEFAULT_STATS, highScore: fallbackHighScore };
    }
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_STATS,
      ...parsed,
      highScore: Math.max(parsed.highScore || 0, fallbackHighScore),
    };
  } catch {
    return { ...DEFAULT_STATS, highScore: fallbackHighScore };
  }
}

export function saveStats(stats) {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota errors
  }
}

export function getRankProgress(stats) {
  let remaining = stats.xp || 0;
  let r = 1;
  while (remaining >= xpForNextRank(r)) {
    remaining -= xpForNextRank(r);
    r += 1;
  }
  const needed = xpForNextRank(r);
  return {
    rank: r,
    title: getRankTitle(r),
    currentXp: remaining,
    neededXp: needed,
    pct: Math.max(0, Math.min(100, (remaining / needed) * 100)),
  };
}

export function recordRunStats({ mode, score, duration, starsCollected, bossesDefeated }) {
  const stats = loadStats();
  const prevRank = stats.rank;

  const xpEarned = Math.floor(score * 0.25) + duration + bossesDefeated * 50;
  stats.totalRuns += 1;
  stats.totalTime += duration;
  stats.highScore = Math.max(stats.highScore, score);
  if (mode === 'endless') {
    stats.bestEndlessTime = Math.max(stats.bestEndlessTime, duration);
  }
  stats.totalStars += starsCollected;
  stats.bossesDefeated += bossesDefeated;
  if (mode === 'bossrush') {
    stats.bestBossRush = Math.max(stats.bestBossRush, bossesDefeated);
  }
  stats.xp += xpEarned;

  const progress = getRankProgress(stats);
  stats.rank = progress.rank;
  saveStats(stats);

  return {
    stats,
    xpEarned,
    rankedUp: stats.rank > prevRank,
    progress,
  };
}

export function renderStatsPanel(containerEl, stats, achievementsCount) {
  if (!containerEl) return;
  const rows = [
    ['Total Runs', stats.totalRuns],
    ['Total Time', `${stats.totalTime}s`],
    ['Highest Score', stats.highScore],
    ['Best Endless', `${stats.bestEndlessTime}s`],
    ['Stars Collected', stats.totalStars],
    ['Bosses Defeated', stats.bossesDefeated],
    ['Best Boss Rush', `${stats.bestBossRush} Waves`],
    ['Achievements', `${achievementsCount} / 6`],
  ];

  containerEl.innerHTML = rows
    .map(
      ([label, val]) =>
        `<div class="stat-row-item"><span>${label}</span><strong>${val}</strong></div>`
    )
    .join('');
}
