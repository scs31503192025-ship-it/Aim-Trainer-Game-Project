const target = document.getElementById("target");
const gameArea = document.getElementById("gameArea");

let hits = 0;
let targetSize = 45;
let gameRunning = false;

// START GAME
function startGame() {

    const username = document.getElementById("username").value.trim();
    const difficulty = document.getElementById("difficulty").value;
    const mode = document.getElementById("gameMode").value;

    if (username === "") {
        alert("Please enter your username!");
        return;
    }

    document.getElementById("welcomeScreen").hidden = true;
    document.getElementById("gameScreen").hidden = false;

    document.getElementById("playerName").textContent = username;

    document.getElementById("currentDifficulty").textContent =
        difficulty.toUpperCase();

    document.getElementById("currentMode").textContent =
        mode === "takeout" ? "Take-Out Mode" : "Agility Mode";

    hits = 0;
    document.getElementById("hits").textContent = hits;

    gameRunning = true;

    // DIFFICULTY LEVELS
    if (difficulty === "easy") {
        targetSize = 60;
    } 
    else if (difficulty === "normal") {
        targetSize = 45;
    } 
    else {
        targetSize = 25;
    }

    target.style.width = targetSize + "px";
    target.style.height = targetSize + "px";

    moveTarget();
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
target.addEventListener("click", function() {

    if (!gameRunning) return;

    hits++;

    document.getElementById("hits").textContent = hits;

    moveTarget();

});

// STOP GAME
function endGame() {

    gameRunning = false;

    document.getElementById("gameScreen").hidden = true;
    document.getElementById("welcomeScreen").hidden = false;

    alert("Game stopped! Total targets hit: " + hits);

}
