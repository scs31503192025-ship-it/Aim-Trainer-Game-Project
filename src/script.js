const target = document.getElementById("target");
const gameArea = document.getElementById("gameArea");
const countdownEl = document.getElementById("countdown");

let hits = 0;
let targetSize = 45;
let misses = 0;
let gameRunning = false;

const startingMinutes = 2;
let time = startingMinutes * 60;
let timeInterval = null;
let agilityInterval = null;
let roundStartTime = 0;

function formatTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function updateStatsHUD() {
  const hitsEl = document.getElementById("hits");
  const missesEl = document.getElementById("misses");
  const accEl = document.getElementById("accuracy");

  if (hitsEl) hitsEl.textContent = hits;
  if (missesEl) missesEl.textContent = misses;

  if (accEl) {
    const total = hits + misses;
    const acc = total > 0 ? ((hits / total) * 100).toFixed(1) : "100.0";
    accEl.textContent = `${acc}%`;
  }
}

function updateCount() {
  if (!gameRunning) return;

  time--;
  countdownEl.textContent = formatTime(time);

  if (time <= 10) {
    countdownEl.classList.add("low-time");
  }

  if (time <= 0) {
    endGame("Time's up!");
  }
}

// START GAME
function startGame() {
  const username = document.getElementById("username").value.trim();
  const difficulty = document.getElementById("difficulty").value;
  const mode = document.getElementById("gameMode").value;

  if (username === "") {
    alert("Please enter your username!");
    return;
  }

  // Persist user preferences via storage.js
  if (typeof saveSettings === "function") {
    saveSettings();
  }

  document.getElementById("welcomeScreen").hidden = true;
  document.getElementById("gameScreen").hidden = false;

  document.getElementById("playerName").textContent = username;

  document.getElementById("currentDifficulty").textContent =
    difficulty.toUpperCase();

  document.getElementById("currentMode").textContent =
    mode === "takeout" ? "Take-Out Mode" : "Agility Mode";

  hits = 0;
  misses = 0;
  updateStatsHUD();

  clearInterval(timeInterval);
  clearInterval(agilityInterval);

  time = startingMinutes * 60;
  countdownEl.classList.remove("low-time");
  countdownEl.textContent = formatTime(time);

  gameRunning = true;
  roundStartTime = Date.now();
  timeInterval = setInterval(updateCount, 1000);

  // DIFFICULTY LEVELS
  let agilitySpeed = 1200;
  if (difficulty === "easy") {
    targetSize = 60;
    agilitySpeed = 1400;
  } else if (difficulty === "normal") {
    targetSize = 45;
    agilitySpeed = 1000;
  } else {
    targetSize = 25;
    agilitySpeed = 700;
  }

  target.style.width = targetSize + "px";
  target.style.height = targetSize + "px";

  moveTarget();

  // Agility Mode automatically repositions the target if not clicked in time
  if (mode === "agility") {
    agilityInterval = setInterval(() => {
      if (gameRunning) moveTarget();
    }, agilitySpeed);
  }
}

// GENERATE RANDOM TARGET POSITIONS
function moveTarget() {
  if (!gameRunning) return;

  const maxX = gameArea.clientWidth - target.offsetWidth;
  const maxY = gameArea.clientHeight - target.offsetHeight;

  const x = Math.random() * maxX;
  const y = Math.random() * maxY;

  target.style.left = x + "px";
  target.style.top = y + "px";
}

// CLICK TARGET
target.addEventListener("click", function (e) {
  e.stopPropagation(); // Prevent triggering gameArea miss listener
  if (!gameRunning) return;

  hits++;
  updateStatsHUD();

  if (typeof AudioFX !== "undefined") AudioFX.playHit();
  if (typeof triggerHitPop === "function") triggerHitPop();

  // Reset agility auto-move timer on hit so the next target gets a full window
  const mode = document.getElementById("gameMode").value;
  if (mode === "agility") {
    clearInterval(agilityInterval);
    const difficulty = document.getElementById("difficulty").value;
    const agilitySpeed =
      difficulty === "easy" ? 1400 : difficulty === "normal" ? 1000 : 700;
    agilityInterval = setInterval(() => {
      if (gameRunning) moveTarget();
    }, agilitySpeed);
  }

  moveTarget();
});

// CLICK BACKGROUND (MISS)
gameArea.addEventListener("click", function () {
  if (!gameRunning) return;

  misses++;
  updateStatsHUD();

  if (typeof AudioFX !== "undefined") AudioFX.playMiss();
  if (typeof triggerMissFlash === "function") triggerMissFlash();
});

// STOP GAME & SAVE RESULT
function endGame(reason = "Game stopped!") {
  if (!gameRunning) return;

  gameRunning = false;
  clearInterval(timeInterval);
  clearInterval(agilityInterval);

  const elapsedSeconds = Math.max(0.1, (Date.now() - roundStartTime) / 1000);
  const username =
    document.getElementById("username").value.trim() || "Player 1";
  const mode = document.getElementById("gameMode").value;
  const difficulty = document.getElementById("difficulty").value;

  document.getElementById("gameScreen").hidden = true;
  document.getElementById("welcomeScreen").hidden = false;

  const endTitleEl = document.getElementById("results-title");
  if (endTitleEl) endTitleEl.textContent = `Session Results (${reason})`;

  // Record session into storage.js
  if (
    typeof createSessionRecord === "function" &&
    typeof recordSession === "function"
  ) {
    const record = createSessionRecord({
      username,
      mode,
      difficulty,
      hits,
      misses,
      completionTime: elapsedSeconds,
    });
    recordSession(record);
  }
}
