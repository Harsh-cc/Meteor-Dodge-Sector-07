const PILOT_KEY = 'meteor_dodge_pilot_v1';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || '';
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

function isSupabaseReady() {
  return Boolean(SUPABASE_URL && SUPABASE_KEY && !SUPABASE_URL.includes('your-project-id'));
}

export function getRegisteredPilot() {
  try {
    const raw = localStorage.getItem(PILOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.username ? parsed : null;
  } catch {
    return null;
  }
}

export function signOutPilot() {
  try {
    localStorage.removeItem(PILOT_KEY);
  } catch {
    // Ignore storage errors
  }
}

export async function registerPilot(rawUsername) {
  const username = (rawUsername || '').trim().replace(/\s+/g, '_').slice(0, 16);
  if (username.length < 3) {
    return { ok: false, error: 'Username must be at least 3 characters.' };
  }

  const playerId = crypto.randomUUID ? crypto.randomUUID() : `p_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  if (isSupabaseReady()) {
    try {
      const checkRes = await fetch(
        `${SUPABASE_URL}/rest/v1/pilots?select=username&username=eq.${encodeURIComponent(username)}&limit=1`,
        {
          headers: {
            apikey: SUPABASE_KEY,
            Authorization: `Bearer ${SUPABASE_KEY}`,
          },
        }
      );
      if (checkRes.ok) {
        const existing = await checkRes.json();
        if (Array.isArray(existing) && existing.length > 0) {
          return { ok: false, error: 'Username is already taken. Try another.' };
        }
      }

      const insertRes = await fetch(`${SUPABASE_URL}/rest/v1/pilots`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({ username, player_id: playerId }),
      });

      if (!insertRes.ok) {
        const errBody = await insertRes.json().catch(() => ({}));
        return {
          ok: false,
          error: errBody.message || `Error ${insertRes.status}: Could not register username.`,
        };
      }
    } catch {
      return { ok: false, error: 'Network error while registering.' };
    }
  }

  const pilot = { username, playerId };
  try {
    localStorage.setItem(PILOT_KEY, JSON.stringify(pilot));
  } catch {
    // Ignore storage errors
  }
  return { ok: true, pilot };
}
