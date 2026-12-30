// Breakout: paddle, ball, bricks. Clear every brick to win.
"use strict";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const W = canvas.width;
const H = canvas.height;

// ---- settings ----
const PADDLE_W_FULL = 110;
// the paddle shrinks in steps: one step every 10 bricks broken
const PADDLE_STEP_BRICKS = 10;
const PADDLE_SIZES = [1.0, 0.9, 0.8, 0.7, 0.6];
const PADDLE_H = 14;
const PADDLE_Y = H - 40;
const PADDLE_SPEED = 560;      // px per second, keyboard
const BALL_R = 8;
// starting ball speed in px per second, by difficulty
const DIFFICULTIES = [
  { name: "Easy", speed: 280, color: "#4cd97b" },
  { name: "Medium", speed: 340, color: "#ffd93d" },
  { name: "Hard", speed: 400, color: "#ff5a5f" },
];
let difficulty = Number(localStorage.getItem("breakout.difficulty") ?? 1);
if (!(difficulty >= 0 && difficulty < DIFFICULTIES.length)) difficulty = 1;
const baseSpeed = () => DIFFICULTIES[difficulty].speed;
const SPEED_STEP = 1.15;       // each speed-up makes the ball 15% faster
const SPEED_GRADUAL = 1.01;    // and every brick adds 1% more
const SPEED_MAX = 2.2;         // never more than 2.2x the start speed
const LIVES = 3;

const ROW_COLORS = ["#ff5a5f", "#ff9f43", "#ffd93d", "#4cd97b", "#4da3ff"];
const COLS = 10;
const BRICK_H = 22;
const BRICK_GAP = 6;
const BRICK_TOP = 70;
const BRICK_SIDE = 20;
const BRICK_W = (W - BRICK_SIDE * 2 - BRICK_GAP * (COLS - 1)) / COLS;

// ---- state ----
const paddle = { x: (W - PADDLE_W_FULL) / 2, w: PADDLE_W_FULL };
const ball = { x: 0, y: 0, vx: 0, vy: 0, stuck: true };
let bricks = [];
let score = 0;
let lives = LIVES;
let state = "ready";           // ready | playing | won | lost
let paused = false;
let speedMul = 1;             // grows as you play, kept across lives
let hits = 0;                 // bricks broken this game
let hitOrange = false;
let hitRed = false;
const keys = { left: false, right: false };

function buildBricks() {
  bricks = [];
  ROW_COLORS.forEach((color, row) => {
    for (let col = 0; col < COLS; col++) {
      bricks.push({
        x: BRICK_SIDE + col * (BRICK_W + BRICK_GAP),
        y: BRICK_TOP + row * (BRICK_H + BRICK_GAP),
        color,
        row,
        points: (ROW_COLORS.length - row) * 10,
        alive: true,
      });
    }
  });
}

function resetBall() {
  trail.length = 0;
  ball.stuck = true;
  ball.vx = 0;
  ball.vy = 0;
}

let launchedThisGame = false;

function newGame() {
  launchedThisGame = false;
  buildBricks();
  score = 0;
  lives = LIVES;
  paused = false;
  speedMul = 1;
  hits = 0;
  hitOrange = false;
  hitRed = false;
  paddle.w = PADDLE_W_FULL;
  paddle.x = (W - paddle.w) / 2;
  resetBall();
  state = "ready";
}

function setSpeed(mul) {
  speedMul = Math.min(SPEED_MAX, mul);
  if (ball.stuck) return;
  const speed = baseSpeed() * speedMul;
  const cur = Math.hypot(ball.vx, ball.vy);
  ball.vx *= speed / cur;
  ball.vy *= speed / cur;
}

function togglePause() {
  if (state !== "playing" && state !== "ready") return;
  paused = !paused;
  keys.left = keys.right = false;
}

function launch() {
  if (state === "won" || state === "lost") { newGame(); return; }
  if (paused || !ball.stuck) return;
  const angle = (-Math.PI / 2) + (Math.random() * 0.6 - 0.3);
  ball.vx = Math.cos(angle) * baseSpeed() * speedMul;
  ball.vy = Math.sin(angle) * baseSpeed() * speedMul;
  ball.stuck = false;
  launchedThisGame = true;
  state = "playing";
}

// ---- input ----
canvas.addEventListener("mousemove", (e) => {
  if (paused) return;
  const r = canvas.getBoundingClientRect();
  const mx = (e.clientX - r.left) * (W / r.width);
  paddle.x = mx - paddle.w / 2;
});
function setDifficulty(i) {
  if (launchedThisGame || paused) return;
  difficulty = i;
  localStorage.setItem("breakout.difficulty", String(i));
}

// difficulty buttons live in the page, outside the canvas, so the mouse shows over them
const diffButtons = DIFFICULTIES.map((d, i) => {
  const btn = document.createElement("button");
  btn.textContent = (i + 1) + "  " + d.name;
  btn.style.setProperty("--c", d.color);
  btn.addEventListener("click", () => { setDifficulty(i); btn.blur(); });
  document.getElementById("difficulty").appendChild(btn);
  return btn;
});
const newGameBtn = document.createElement("button");
newGameBtn.textContent = "New game";
newGameBtn.className = "newgame";
newGameBtn.addEventListener("click", () => { newGame(); newGameBtn.blur(); });
document.getElementById("difficulty").appendChild(newGameBtn);

function updateDiffButtons() {
  const locked = launchedThisGame || paused;
  diffButtons.forEach((btn, i) => {
    btn.classList.toggle("on", i === difficulty);
    btn.disabled = locked;
  });
}

canvas.addEventListener("click", launch);

// losing focus (clicking another window) would swallow key releases: clear them and pause
window.addEventListener("blur", () => {
  keys.left = keys.right = false;
  if (state === "playing" && !paused) paused = true;
});
window.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft") keys.left = true;
  else if (e.key === "ArrowRight") keys.right = true;
  else if (e.key === " ") { launch(); e.preventDefault(); }
  else if (e.key === "n" || e.key === "N") newGame();
  else if (e.key === "1" || e.key === "2" || e.key === "3") setDifficulty(Number(e.key) - 1);
  else if (e.key === "p" || e.key === "P" || e.key === "Escape") togglePause();
});
window.addEventListener("keyup", (e) => {
  if (e.key === "ArrowLeft") keys.left = false;
  else if (e.key === "ArrowRight") keys.right = false;
});

// ---- update ----
function update(dt) {
  if (paused) return;
  if (keys.left) paddle.x -= PADDLE_SPEED * dt;
  if (keys.right) paddle.x += PADDLE_SPEED * dt;
  paddle.x = Math.max(0, Math.min(W - paddle.w, paddle.x));

  if (ball.stuck) {
    ball.x = paddle.x + paddle.w / 2;
    ball.y = PADDLE_Y - BALL_R - 1;
    return;
  }
  if (state !== "playing") return;

  const prevY = ball.y;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  trail.push({ x: ball.x, y: ball.y });
  if (trail.length > TRAIL_LEN) trail.shift();

  // walls
  if (ball.x < BALL_R) { ball.x = BALL_R; ball.vx = Math.abs(ball.vx); }
  if (ball.x > W - BALL_R) { ball.x = W - BALL_R; ball.vx = -Math.abs(ball.vx); }
  if (ball.y < BALL_R) {
    ball.y = BALL_R;
    ball.vy = Math.abs(ball.vy);
  }

  // paddle
  const overPaddle = ball.x >= paddle.x - BALL_R && ball.x <= paddle.x + paddle.w + BALL_R;
  const touching = ball.y + BALL_R >= PADDLE_Y && ball.y - BALL_R <= PADDLE_Y + PADDLE_H;
  const cameFromAbove = prevY + BALL_R <= PADDLE_Y + 1;
  if (ball.vy > 0 && overPaddle && touching) {
    // the angle depends only on where the ball is on the paddle, like the original;
    // a side hit counts as the very edge
    const hit = (ball.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2); // -1..1
    const angle = Math.max(-1, Math.min(1, hit)) * (Math.PI / 3);      // up to 60°
    const speed = Math.hypot(ball.vx, ball.vy);
    ball.vx = Math.sin(angle) * speed;
    ball.vy = -Math.cos(angle) * speed;
    if (cameFromAbove) ball.y = PADDLE_Y - BALL_R;                     // no jump on a side hit
  }

  // bricks: one hit per frame
  for (const b of bricks) {
    if (!b.alive) continue;
    const nx = Math.max(b.x, Math.min(ball.x, b.x + BRICK_W));
    const ny = Math.max(b.y, Math.min(ball.y, b.y + BRICK_H));
    const dx = ball.x - nx;
    const dy = ball.y - ny;
    if (dx * dx + dy * dy > BALL_R * BALL_R) continue;

    b.alive = false;
    spawnBurst(b);
    score += b.points;
    hits += 1;
    // speed-ups, as in the original: after 4 and 12 hits, and the first orange and red brick
    let mul = speedMul * SPEED_GRADUAL;
    if (hits === 4 || hits === 12) mul *= SPEED_STEP;
    if (b.row === 1 && !hitOrange) { hitOrange = true; mul *= SPEED_STEP; }
    if (b.row === 0 && !hitRed) { hitRed = true; mul *= SPEED_STEP; }
    setSpeed(mul);
    // paddle size steps down at fixed points
    const step = Math.min(PADDLE_SIZES.length - 1, Math.floor(hits / PADDLE_STEP_BRICKS));
    const width = PADDLE_W_FULL * PADDLE_SIZES[step];
    if (width !== paddle.w) {
      const centre = paddle.x + paddle.w / 2;
      paddle.w = width;
      paddle.x = centre - paddle.w / 2;
    }
    // bounce on the axis with the smaller overlap
    const overlapX = BALL_R - Math.abs(dx);
    const overlapY = BALL_R - Math.abs(dy);
    if (dx !== 0 && (dy === 0 || overlapX < overlapY)) ball.vx = -ball.vx;
    else ball.vy = -ball.vy;
    break;
  }

  if (bricks.every((b) => !b.alive)) { state = "won"; return; }

  // missed the ball
  if (ball.y - BALL_R > H) {
    lives -= 1;
    if (lives <= 0) state = "lost";
    else { resetBall(); state = "ready"; }
  }
}

// ---- effects ----
const particles = [];
const trail = [];
const TRAIL_LEN = 12;

function spawnBurst(b) {
  const cx = b.x + BRICK_W / 2;
  const cy = b.y + BRICK_H / 2;
  for (let i = 0; i < 16; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 60 + Math.random() * 220;
    particles.push({
      x: cx + (Math.random() - 0.5) * BRICK_W * 0.8,
      y: cy + (Math.random() - 0.5) * BRICK_H * 0.6,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
      life: 0.5 + Math.random() * 0.4, age: 0,
      size: 2 + Math.random() * 3, color: b.color,
    });
  }
}

function updateEffects(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.age += dt;
    if (p.age >= p.life) { particles.splice(i, 1); continue; }
    p.vy += 500 * dt;            // a little gravity
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
}

// ---- draw ----
function shade(hex, f) {         // f > 0 lightens, f < 0 darkens
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) =>
    Math.round(f >= 0 ? c + (255 - c) * f : c * (1 + f)));
  return "rgb(" + ch.join(",") + ")";
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

const bg = ctx.createLinearGradient(0, 0, 0, H);
bg.addColorStop(0, "#151b2b");
bg.addColorStop(1, "#06080d");

const stars = Array.from({ length: 90 }, () => ({
  x: Math.random() * W,
  y: Math.random() * H,
  z: 0.3 + Math.random() * 0.7,          // depth: nearer stars are bigger, brighter, faster
  tw: Math.random() * Math.PI * 2,
}));
let bgTime = 0;

function updateBackground(dt) {
  bgTime += dt;
  for (const st of stars) {
    st.y += 12 * st.z * dt;
    if (st.y > H) { st.y = 0; st.x = Math.random() * W; }
  }
}

function glow(x, y, r, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function drawBackground() {
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  glow(W * (0.3 + 0.12 * Math.sin(bgTime * 0.07)), H * 0.35, 360, "rgba(90,60,200,0.16)");
  glow(W * (0.75 + 0.10 * Math.cos(bgTime * 0.05)), H * 0.7, 320, "rgba(30,140,200,0.12)");
  for (const st of stars) {
    const a = (0.25 + 0.45 * st.z) * (0.75 + 0.25 * Math.sin(bgTime * 2 + st.tw));
    ctx.fillStyle = "rgba(220,230,255," + a.toFixed(3) + ")";
    const size = 0.8 + 1.4 * st.z;
    ctx.fillRect(st.x, st.y, size, size);
  }
}

function drawBrick(b) {
  const g = ctx.createLinearGradient(0, b.y, 0, b.y + BRICK_H);
  g.addColorStop(0, shade(b.color, 0.35));
  g.addColorStop(0.5, b.color);
  g.addColorStop(1, shade(b.color, -0.35));
  ctx.shadowColor = b.color;
  ctx.shadowBlur = 10;
  ctx.fillStyle = g;
  roundRect(b.x, b.y, BRICK_W, BRICK_H, 4);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "rgba(255,255,255,0.35)";     // top highlight
  roundRect(b.x + 3, b.y + 2, BRICK_W - 6, 3, 2);
}

function drawPaddle() {
  const g = ctx.createLinearGradient(0, PADDLE_Y, 0, PADDLE_Y + PADDLE_H);
  g.addColorStop(0, "#c9f3ff");
  g.addColorStop(1, "#3aa8d8");
  ctx.shadowColor = "#5fd3ff";
  ctx.shadowBlur = 18;
  ctx.fillStyle = g;
  roundRect(paddle.x, PADDLE_Y, paddle.w, PADDLE_H, 7);
  ctx.shadowBlur = 0;
}

function drawBall() {
  for (let i = 0; i < trail.length; i++) {
    const t = (i + 1) / trail.length;
    ctx.fillStyle = "rgba(180,225,255," + (t * 0.35).toFixed(3) + ")";
    ctx.beginPath();
    ctx.arc(trail[i].x, trail[i].y, BALL_R * (0.4 + 0.6 * t), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowColor = "#ffffff";
  ctx.shadowBlur = 16;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
}

function drawParticles() {
  for (const p of particles) {
    ctx.globalAlpha = 1 - p.age / p.life;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawHud() {
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.fillRect(0, 0, W, 52);
  ctx.fillStyle = "#e8ecf2";
  ctx.font = "bold 22px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("SCORE  " + score, 20, 34);
  ctx.textAlign = "center";
  ctx.fillStyle = DIFFICULTIES[difficulty].color;
  ctx.font = "bold 16px system-ui, sans-serif";
  ctx.fillText(DIFFICULTIES[difficulty].name.toUpperCase(), W / 2, 32);
  ctx.fillStyle = "#e8ecf2";
  ctx.font = "bold 22px system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("LIVES", W - 20 - LIVES * 22, 34);
  for (let i = 0; i < LIVES; i++) {
    ctx.beginPath();
    ctx.arc(W - 20 - (LIVES - 1 - i) * 22 - 8, 27, 7, 0, Math.PI * 2);
    ctx.fillStyle = i < lives ? "#ffffff" : "rgba(255,255,255,0.15)";
    ctx.fill();
  }
}

function drawOverlayText(title, color, sub) {
  ctx.textAlign = "center";
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 20;
  ctx.font = "bold 52px system-ui, sans-serif";
  ctx.fillText(title, W / 2, H / 2 - 6);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#e8ecf2";
  ctx.font = "22px system-ui, sans-serif";
  ctx.fillText(sub, W / 2, H / 2 + 36);
}

function draw() {
  drawBackground();
  for (const b of bricks) if (b.alive) drawBrick(b);
  drawParticles();
  drawPaddle();
  drawBall();
  drawHud();

  if (paused) {
    ctx.fillStyle = "rgba(6,8,13,0.6)";
    ctx.fillRect(0, 0, W, H);
    drawOverlayText("Paused", "#e8ecf2", "Press P to resume");
  } else if (state === "ready") {
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(232,236,242,0.85)";
    ctx.font = "22px system-ui, sans-serif";
    ctx.fillText("Click or press Space to launch", W / 2, H / 2 + 60);
  } else if (state === "won" || state === "lost") {
    ctx.fillStyle = "rgba(6,8,13,0.75)";
    ctx.fillRect(0, 0, W, H);
    drawOverlayText(state === "won" ? "You win!" : "Game over",
                    state === "won" ? "#4cd97b" : "#ff5a5f",
                    "Score " + score + " · Click or Space to play again");
  }
}

// ---- loop ----
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000); // clamp so a stalled tab can't tunnel the ball
  last = now;
  update(dt);
  if (!paused) { updateEffects(dt); updateBackground(dt); }
  draw();
  updateDiffButtons();
  requestAnimationFrame(frame);
}

newGame();
requestAnimationFrame(frame);
