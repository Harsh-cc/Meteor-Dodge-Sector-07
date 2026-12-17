const STORAGE_KEY = 'meteor_dodge_leaderboard_v1';
const MAX_ENTRIES = 5;

export function getLeaderboard() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveScore(name, score) {
  const cleanName = (name || 'Pilot').trim().slice(0, 16) || 'Pilot';
  const entries = getLeaderboard();
  const previousBest = entries.length > 0 ? entries[0].score : 0;

  entries.push({
    name: cleanName,
    score,
    date: new Date().toISOString(),
  });

  entries.sort((a, b) => b.score - a.score);
  const top = entries.slice(0, MAX_ENTRIES);

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(top));
  } catch {
    // Ignore storage quota errors
  }

  return {
    entries: top,
    isNewRecord: score > previousBest && score > 0,
  };
}

export function renderLeaderboard(listEl, entries) {
  listEl.innerHTML = '';
  if (!entries.length) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'No scores yet. Be the first!';
    listEl.appendChild(li);
    return;
  }

  entries.forEach((entry, index) => {
    const li = document.createElement('li');
    const rank = document.createElement('span');
    rank.className = 'lb-rank';
    rank.textContent = `#${index + 1}`;

    const name = document.createElement('span');
    name.className = 'lb-name';
    name.textContent = entry.name;

    const score = document.createElement('span');
    score.className = 'lb-score';
    score.textContent = entry.score;

    li.append(rank, name, score);
    listEl.appendChild(li);
  });
}
