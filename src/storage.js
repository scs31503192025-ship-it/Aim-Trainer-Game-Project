const DEV_MODE = false; // Set to true to reveal the test controls panel
const SETTINGS_KEY = "aimTrainer_settings";
const HISTORY_KEY = "aimTrainer_history";
const LEADERBOARD_KEY = "aimTrainer_leaderboard";
const RECORDS_KEY = "aimTrainer_personalBests";

// ==========================================
// 1. WEB AUDIO SYNTHESIZER (AudioFX)
// ==========================================
const AudioFX = (() => {
  let ctx = null;

  function getContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function isSoundEnabled() {
    const toggle = document.getElementById("sound-toggle");
    if (toggle) return toggle.checked;
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return true;
      const parsed = JSON.parse(raw);
      return parsed.soundEnabled !== false;
    } catch {
      return true;
    }
  }

  function playTone({
    freq = 440,
    endFreq = null,
    duration = 0.08,
    type = "sine",
    gainPeak = 0.15,
  }) {
    if (!isSoundEnabled()) return;
    const audioCtx = getContext();
    if (!audioCtx) return;

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, endFreq),
        now + duration,
      );
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    playHit() {
      playTone({
        freq: 620,
        endFreq: 940,
        duration: 0.07,
        type: "triangle",
        gainPeak: 0.16,
      });
    },
    playMiss() {
      playTone({
        freq: 210,
        endFreq: 110,
        duration: 0.12,
        type: "sawtooth",
        gainPeak: 0.1,
      });
    },
    playPersonalBest() {
      playTone({
        freq: 523.25,
        duration: 0.1,
        type: "triangle",
        gainPeak: 0.16,
      });
      setTimeout(
        () =>
          playTone({
            freq: 659.25,
            duration: 0.1,
            type: "triangle",
            gainPeak: 0.16,
          }),
        90,
      );
      setTimeout(
        () =>
          playTone({
            freq: 783.99,
            duration: 0.18,
            type: "triangle",
            gainPeak: 0.18,
          }),
        180,
      );
    },
  };
})();

// ==========================================
// 2. VISUAL FEEDBACK HELPERS
// ==========================================
function triggerMissFlash() {
  const flashTarget = document.getElementById("gameArea") || document.body;
  flashTarget.classList.remove("miss-flash");
  void flashTarget.offsetWidth;
  flashTarget.classList.add("miss-flash");

  setTimeout(() => {
    flashTarget.classList.remove("miss-flash");
  }, 250);
}

function triggerHitPop() {
  const targetEl = document.getElementById("target");
  if (!targetEl) return;
  targetEl.classList.remove("hit-pop");
  void targetEl.offsetWidth;
  targetEl.classList.add("hit-pop");
}

// ==========================================
// 3. SETTINGS PERSISTENCE
// ==========================================
function saveSettings() {
  const usernameEl = document.getElementById("username");
  const modeEl = document.getElementById("gameMode");
  const diffEl = document.getElementById("difficulty");
  const soundEl = document.getElementById("sound-toggle");

  const settings = {
    username: usernameEl ? usernameEl.value.trim() : "",
    mode: modeEl ? modeEl.value : "takeout",
    difficulty: diffEl ? diffEl.value : "normal",
    soundEnabled: soundEl ? soundEl.checked : true,
  };
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

function loadSettings() {
  const raw = localStorage.getItem(SETTINGS_KEY);
  if (!raw) return;

  try {
    const settings = JSON.parse(raw);
    if (settings.username && document.getElementById("username")) {
      document.getElementById("username").value = settings.username;
    }
    if (settings.mode && document.getElementById("gameMode")) {
      document.getElementById("gameMode").value = settings.mode;
    }
    if (settings.difficulty && document.getElementById("difficulty")) {
      document.getElementById("difficulty").value = settings.difficulty;
    }
    if (
      typeof settings.soundEnabled === "boolean" &&
      document.getElementById("sound-toggle")
    ) {
      document.getElementById("sound-toggle").checked = settings.soundEnabled;
    }
  } catch {
    // Ignore malformed storage
  }
}

// ==========================================
// 4. STORAGE HELPERS & RECORD CREATION
// ==========================================
function readArray(key) {
  const raw = localStorage.getItem(key);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeArray(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
}

function readRecords() {
  const raw = localStorage.getItem(RECORDS_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed
      : {};
  } catch {
    return {};
  }
}

function writeRecords(records) {
  localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
}

function createSessionRecord({
  username,
  mode,
  difficulty,
  hits = 0,
  misses = 0,
  completionTime = 0,
  durationSec = null,
  accuracy = null,
  avgTimePerTarget = null,
}) {
  const safeHits = Math.max(0, Number(hits) || 0);
  const safeMisses = Math.max(0, Number(misses) || 0);
  const totalShots = safeHits + safeMisses;
  const timeSec = Math.max(0, Number(completionTime ?? durationSec ?? 0) || 0);

  const computedAccuracy =
    accuracy !== null && accuracy !== undefined
      ? Number(Number(accuracy).toFixed(1))
      : totalShots > 0
        ? Number(((safeHits / totalShots) * 100).toFixed(1))
        : 0;

  const computedAvgTime =
    avgTimePerTarget !== null && avgTimePerTarget !== undefined
      ? Number(Number(avgTimePerTarget).toFixed(3))
      : safeHits > 0
        ? Number((timeSec / safeHits).toFixed(3))
        : 0;

  const currentSettings = JSON.parse(
    localStorage.getItem(SETTINGS_KEY) || "{}",
  );
  const cleanUsername =
    (username && String(username).trim()) ||
    document.getElementById("username")?.value.trim() ||
    currentSettings.username ||
    "Player 1";

  const score = Math.round(safeHits * 100 * (computedAccuracy / 100));

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    username: cleanUsername,
    mode: mode || document.getElementById("gameMode")?.value || "takeout",
    difficulty:
      difficulty || document.getElementById("difficulty")?.value || "normal",
    hits: safeHits,
    misses: safeMisses,
    accuracy: computedAccuracy,
    score,
    completionTime: Number(timeSec.toFixed(2)),
    avgTimePerTarget: computedAvgTime,
    timestamp: Date.now(),
  };
}

function isBetterRecord(candidate, currentBest) {
  if (!currentBest) return true;
  if (candidate.score !== currentBest.score) {
    return candidate.score > currentBest.score;
  }
  return candidate.accuracy > currentBest.accuracy;
}

function updatePersonalBest(record) {
  const records = readRecords();
  const key = `${record.mode}_${record.difficulty}`;
  const existing = records[key] || null;
  const isNewBest = isBetterRecord(record, existing);

  if (isNewBest) {
    records[key] = { ...record };
    writeRecords(records);
  }

  return { isNewBest, best: records[key] };
}

function sortLeaderboard(entries) {
  return [...entries].sort((a, b) => {
    if ((b.score ?? 0) !== (a.score ?? 0))
      return (b.score ?? 0) - (a.score ?? 0);
    if ((b.hits ?? 0) !== (a.hits ?? 0)) return (b.hits ?? 0) - (a.hits ?? 0);
    return (b.accuracy ?? 0) - (a.accuracy ?? 0);
  });
}

// ==========================================
// 5. RECORDING & RENDERING STATS
// ==========================================
function recordSession(session) {
  const history = readArray(HISTORY_KEY);
  history.unshift(session);
  const trimmedHistory = history.slice(0, 20);
  writeArray(HISTORY_KEY, trimmedHistory);

  const { isNewBest } = updatePersonalBest(session);

  const leaderboard = readArray(LEADERBOARD_KEY);
  const previousTopScore =
    leaderboard.length > 0 ? (leaderboard[0].score ?? 0) : 0;

  leaderboard.push(session);
  const topLeaderboard = sortLeaderboard(leaderboard).slice(0, 15);
  writeArray(LEADERBOARD_KEY, topLeaderboard);

  if ((isNewBest || session.score > previousTopScore) && session.score > 0) {
    AudioFX.playPersonalBest();
  }

  renderAllStats(session, trimmedHistory, topLeaderboard, isNewBest);
}

function renderAllStats(
  latestSession,
  history = readArray(HISTORY_KEY),
  leaderboard = readArray(LEADERBOARD_KEY),
  isNewBest = false,
) {
  const summaryEl = document.getElementById("results-summary");
  const bestEl = document.getElementById("personal-best-box");
  const lbEl = document.getElementById("leaderboard-list");
  const historyEl = document.getElementById("session-history-list");

  const modeFilter =
    document.getElementById("leaderboard-mode-filter")?.value || "all";
  const diffFilter =
    document.getElementById("leaderboard-diff-filter")?.value || "all";

  if (latestSession && summaryEl) {
    const badge = isNewBest
      ? `<span class="badge-new">🏆 NEW PERSONAL BEST!</span>`
      : "";
    summaryEl.innerHTML = `
      ${badge}
      <p><strong>Player:</strong> ${latestSession.username} (${latestSession.mode.toUpperCase()} / ${latestSession.difficulty.toUpperCase()})</p>
      <p><strong>Score:</strong> ${latestSession.score} pts | <strong>Accuracy:</strong> ${latestSession.accuracy}%</p>
      <p><strong>Hits:</strong> ${latestSession.hits} | <strong>Misses:</strong> ${latestSession.misses}</p>
      <p><strong>Time:</strong> ${latestSession.completionTime}s | <strong>Avg / Target:</strong> ${latestSession.avgTimePerTarget}s</p>
    `;
  }

  if (bestEl) {
    const records = readRecords();
    const recordList = Object.values(records);
    bestEl.innerHTML = recordList.length
      ? recordList
          .map(
            (r) =>
              `<div class="stat-row">⭐ <strong>${r.mode.toUpperCase()} (${r.difficulty})</strong>: ${r.score} pts — ${r.hits} hits (${r.accuracy}% acc)</div>`,
          )
          .join("")
      : `<div class="stat-row">No personal bests recorded yet.</div>`;
  }

  if (lbEl) {
    const filteredLb = leaderboard.filter((entry) => {
      const matchMode = modeFilter === "all" || entry.mode === modeFilter;
      const matchDiff = diffFilter === "all" || entry.difficulty === diffFilter;
      return matchMode && matchDiff;
    });

    lbEl.innerHTML = filteredLb.length
      ? filteredLb
          .slice(0, 10)
          .map(
            (entry, idx) =>
              `<div class="stat-row">#${idx + 1} <strong>${entry.username}</strong> — ${entry.score} pts (${entry.accuracy}% acc, ${entry.mode}/${entry.difficulty})</div>`,
          )
          .join("")
      : `<div class="stat-row">No scores match this filter yet.</div>`;
  }

  if (historyEl) {
    historyEl.innerHTML = history.length
      ? history
          .map(
            (item) =>
              `<div class="stat-row">${item.username}: <strong>${item.score ?? 0} pts</strong> | ${item.hits}H / ${item.misses}M (${item.accuracy ?? 0}%) | ${item.mode} (${item.difficulty})</div>`,
          )
          .join("")
      : `<div class="stat-row">No session history yet.</div>`;
  }
}

// ==========================================
// 6. INITIALIZATION & DEV CONTROLS
// ==========================================
window.addEventListener("DOMContentLoaded", () => {
  loadSettings();
  renderAllStats(null);

  const devSection = document.getElementById("dev-controls");
  if (devSection) devSection.hidden = !DEV_MODE;

  document
    .getElementById("sound-toggle")
    ?.addEventListener("change", saveSettings);
  document
    .getElementById("leaderboard-mode-filter")
    ?.addEventListener("change", () => renderAllStats(null));
  document
    .getElementById("leaderboard-diff-filter")
    ?.addEventListener("change", () => renderAllStats(null));

  document.getElementById("test-hit-btn")?.addEventListener("click", () => {
    AudioFX.playHit();
    triggerHitPop();
  });

  document.getElementById("test-miss-btn")?.addEventListener("click", () => {
    AudioFX.playMiss();
    triggerMissFlash();
  });

  document.getElementById("sim-session-btn")?.addEventListener("click", () => {
    const username =
      document.getElementById("username")?.value.trim() || "Player 1";
    const mode = document.getElementById("gameMode")?.value || "takeout";
    const difficulty = document.getElementById("difficulty")?.value || "normal";

    const sample = createSessionRecord({
      username,
      mode,
      difficulty,
      hits: Math.floor(Math.random() * 20) + 10,
      misses: Math.floor(Math.random() * 6),
      durationSec: 15,
    });
    recordSession(sample);
  });

  document.getElementById("clear-data-btn")?.addEventListener("click", () => {
    localStorage.removeItem(SETTINGS_KEY);
    localStorage.removeItem(HISTORY_KEY);
    localStorage.removeItem(LEADERBOARD_KEY);
    localStorage.removeItem(RECORDS_KEY);

    const usernameInput = document.getElementById("username");
    const modeSelect = document.getElementById("gameMode");
    const difficultySelect = document.getElementById("difficulty");

    if (usernameInput) usernameInput.value = "";
    if (modeSelect) modeSelect.selectedIndex = 0;
    if (difficultySelect) difficultySelect.selectedIndex = 0;

    renderAllStats(null, [], []);
    const summaryEl = document.getElementById("results-summary");
    if (summaryEl) summaryEl.textContent = "No session recorded yet.";
  });
});
