/**
 * Neon Breakout - Modern Synthwave Edition
 * Custom Web Audio API procedural sound engine, particles, combo mechanics, and 256 levels.
 */

// --- CONSTANTS & CONFIG ---
const LOGICAL_WIDTH = 600;
const LOGICAL_HEIGHT = 800;
const PADDLE_DEFAULT_WIDTH = 100;
const PADDLE_HEIGHT = 16;
const BALL_DEFAULT_RADIUS = 7;
const BALL_DEFAULT_SPEED = 5;
const MAX_BALL_SPEED = 12;
const MIN_BALL_SPEED = 3.5;
const POWERUP_SPEED = 2.2;
const BRICK_COLS = 10;
const BRICK_ROWS_MAX = 10;
const BRICK_HEIGHT = 20;
const BRICK_PADDING = 4;
const TOP_MARGIN = 110;

// Brick Types Info
const BRICK_TYPES = {
  NORMAL: 1,      // 1 hit, neon solid
  DOUBLE: 2,      // 2 hits, metallic sheen
  EXPLOSIVE: 3,   // 1 hit, triggers surrounding explosion
  UNBREAKABLE: 4  // Solid, only destroyed by laser or fireball
};

const BRICK_COLORS = {
  1: '#ff007f', // Normal: Magenta
  2: '#00f3ff', // Double: Cyan
  3: '#ffdd1b', // Explosive: Yellow
  4: '#39ff14', // Unbreakable: Lime Green
  'exploding': '#ffffff'
};

// Power-up Types
const POWERUPS = {
  MULTIBALL: 'multiball', // Splits ball into 3
  LASER: 'laser',         // Laser shooting paddle
  SHIELD: 'shield',       // Floor barrier
  EXPAND: 'expand',       // Bigger paddle
  SHRINK: 'shrink',       // Smaller paddle
  SLOW: 'slow',           // Slows balls down
  FAST: 'fast',           // Speeds balls up
  FIREBALL: 'fireball'    // Piercing fireball
};

const POWERUP_SETTINGS = {
  multiball: { color: '#00f3ff', text: 'MULTIBALL', char: '🌟', duration: 0 },
  laser: { color: '#ff3333', text: 'LASER', char: '🔫', duration: 10000 },
  shield: { color: '#39ff14', text: 'SHIELD', char: '🛡️', duration: 0 },
  expand: { color: '#ff007f', text: 'EXPAND', char: '📏', duration: 8000 },
  shrink: { color: '#ffdd1b', text: 'SHRINK', char: '🤏', duration: 8000 },
  slow: { color: '#00f3ff', text: 'SLOW', char: '❄️', duration: 6000 },
  fast: { color: '#ff3333', text: 'TURBO', char: '⚡', duration: 6000 },
  fireball: { color: '#ffaa00', text: 'FIREBALL', char: '🔥', duration: 8000 }
};

// --- GAME STATE ---
let state = {
  mode: 'menu', // menu, playing, paused, gameover, win
  level: 1,
  score: 0,
  highScores: [],
  lives: 3,
  combo: 0,
  maxCombo: 0,
  maxLevelUnlocked: 1,
  stars: [],
  
  // Game Entities
  paddle: null,
  balls: [],
  bricks: [],
  powerups: [],
  particles: [],
  lasers: [],
  floatingTexts: [],
  
  // Controls & Screen
  scaleX: 1,
  scaleY: 1,
  touchStartX: 0,
  isPointerDown: false,
  keys: {},
  canvasRect: null,
  
  // Visual effects modifiers
  screenShake: 0,
  paddleFlash: 0,
  shieldActive: false,
  activePowerups: {}, // type -> endTime
  
  // Settings (Persisted)
  settings: {
    sfx: true,
    music: true,
    particles: true,
    trail: true,
    screenshake: true
  }
};

// Canvas references
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

// --- PROCEDURAL SOUND SYSTEM (Web Audio API) ---
let audioCtx = null;

function initAudio() {
  if (audioCtx) return;
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
}

function playSynthSound(name, modifier = 1) {
  if (!state.settings.sfx) return;
  initAudio();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }

  const now = audioCtx.currentTime;

  try {
    switch (name) {
      case 'bounce': {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(150 * modifier, now);
        osc.frequency.exponentialRampToValueAtTime(100 * modifier, now + 0.1);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.1);
        break;
      }
      case 'paddle': {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(160, now + 0.15);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.15);
        break;
      }
      case 'brick': {
        // Pitch rises with combo index modifier (combo value)
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'triangle';
        const startFreq = 261.63 * Math.pow(1.0594, modifier - 1); // semitones based on combo
        osc.frequency.setValueAtTime(startFreq, now);
        osc.frequency.exponentialRampToValueAtTime(startFreq * 1.5, now + 0.1);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.1);
        break;
      }
      case 'metal': {
        // Metallic clash using FM ring modulation (two oscillators)
        const carrier = audioCtx.createOscillator();
        const modulator = audioCtx.createOscillator();
        const modGain = audioCtx.createGain();
        const mainGain = audioCtx.createGain();

        carrier.type = 'sine';
        carrier.frequency.setValueAtTime(400, now);
        
        modulator.type = 'sine';
        modulator.frequency.setValueAtTime(620, now);
        
        modGain.gain.setValueAtTime(300, now);
        
        mainGain.gain.setValueAtTime(0.1, now);
        mainGain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

        modulator.connect(modGain);
        modGain.connect(carrier.frequency);
        carrier.connect(mainGain);
        mainGain.connect(audioCtx.destination);

        carrier.start(now);
        modulator.start(now);
        carrier.stop(now + 0.35);
        modulator.stop(now + 0.35);
        break;
      }
      case 'explode': {
        // White noise explosion
        const bufferSize = audioCtx.sampleRate * 0.35;
        const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = Math.random() * 2 - 1;
        }

        const noise = audioCtx.createBufferSource();
        noise.buffer = buffer;

        const filter = audioCtx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(400, now);
        filter.frequency.exponentialRampToValueAtTime(80, now + 0.35);

        const gain = audioCtx.createGain();
        gain.gain.setValueAtTime(0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(audioCtx.destination);

        noise.start(now);
        noise.stop(now + 0.35);
        break;
      }
      case 'laser': {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(600, now);
        osc.frequency.exponentialRampToValueAtTime(80, now + 0.12);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.12);
        break;
      }
      case 'powerup_fall': {
        // Slow arpeggio down
        const notes = [440, 392, 349, 293];
        notes.forEach((freq, index) => {
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + index * 0.08);
          gain.gain.setValueAtTime(0.1, now + index * 0.08);
          gain.gain.exponentialRampToValueAtTime(0.001, now + index * 0.08 + 0.07);
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.start(now + index * 0.08);
          osc.stop(now + index * 0.08 + 0.07);
        });
        break;
      }
      case 'powerup_get': {
        // Joyful sci-fi arpeggio up
        const notes = [261.63, 329.63, 392.00, 523.25];
        notes.forEach((freq, index) => {
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now + index * 0.06);
          gain.gain.setValueAtTime(0.12, now + index * 0.06);
          gain.gain.exponentialRampToValueAtTime(0.001, now + index * 0.06 + 0.1);
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.start(now + index * 0.06);
          osc.stop(now + index * 0.06 + 0.1);
        });
        break;
      }
      case 'win': {
        const melody = [523.25, 659.25, 783.99, 1046.50, 783.99, 1046.50];
        const times = [0, 0.1, 0.2, 0.3, 0.4, 0.5];
        melody.forEach((freq, index) => {
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + times[index]);
          gain.gain.setValueAtTime(0.15, now + times[index]);
          gain.gain.exponentialRampToValueAtTime(0.001, now + times[index] + 0.15);
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.start(now + times[index]);
          osc.stop(now + times[index] + 0.15);
        });
        break;
      }
      case 'lose': {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.linearRampToValueAtTime(55, now + 0.6);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.6);
        break;
      }
    }
  } catch (e) {
    console.warn("Audio synthesis error:", e);
  }
}

// --- BGM MUSIC PLAYER ---
const MUSIC_TRACKS = [
  'music/One_Life_Remaining.mp3',
  'music/Velocity_Limit_Breach.mp3',
  'music/Final_Boss_Protocol.mp3'
];

const TRACK_NAMES = {
  'music/One_Life_Remaining.mp3': 'One Life Remaining',
  'music/Velocity_Limit_Breach.mp3': 'Velocity Limit Breach',
  'music/Final_Boss_Protocol.mp3': 'Final Boss Protocol'
};

let bgm = null;
let bgmPlaying = false;
let currentTrackIndex = 0;

function initMusic() {
  if (bgm) return;
  bgm = new Audio(MUSIC_TRACKS[currentTrackIndex]);
  bgm.volume = 0.35;
  
  // Go to next track when ended
  bgm.addEventListener('ended', playNextTrack);
}

function playMusic() {
  if (!state.settings.music) return;
  
  // If track was already playing, just resume
  if (bgm && bgmPlaying) return;
  
  initMusic();
  bgm.play().then(() => {
    bgmPlaying = true;
    updateMusicButtonUI();
    
    // Show a floating song notification on the screen
    if (state.paddle && state.mode === 'playing') {
      spawnFloatingText(
        LOGICAL_WIDTH / 2, 
        LOGICAL_HEIGHT - 160, 
        `ON AIR: ${TRACK_NAMES[MUSIC_TRACKS[currentTrackIndex]]}`, 
        '#00f3ff'
      );
    }
  }).catch(err => {
    console.warn("BGM play failed:", err);
  });
}

function playNextTrack() {
  if (bgm) {
    bgm.pause();
    bgm.removeEventListener('ended', playNextTrack);
    bgm = null;
  }
  currentTrackIndex = (currentTrackIndex + 1) % MUSIC_TRACKS.length;
  bgmPlaying = false;
  playMusic();
}

function pauseMusic() {
  if (bgm) {
    bgm.pause();
    bgmPlaying = false;
    updateMusicButtonUI();
  }
}

function toggleMusic() {
  state.settings.music = !state.settings.music;
  localStorage.setItem('break_bang_settings', JSON.stringify(state.settings));
  
  if (state.settings.music) {
    if (state.mode === 'playing') playMusic();
  } else {
    pauseMusic();
  }
  updateMusicButtonUI();
}

function updateMusicButtonUI() {
  const onIcon = document.getElementById('music-on-icon');
  const offIcon = document.getElementById('music-off-icon');
  if (!onIcon || !offIcon) return;
  
  if (state.settings.music) {
    onIcon.classList.remove('hidden');
    offIcon.classList.add('hidden');
  } else {
    onIcon.classList.add('hidden');
    offIcon.classList.remove('hidden');
  }
}

// --- SEEDED RANDOM GENERATOR ---
function seededRandom(seed) {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

// --- PROCEDURAL LEVEL LAYOUTS (256 LEVELS) ---
function generateLevel(levelIndex) {
  const bricks = [];
  const seed = levelIndex * 153.25; // Deterministic level layout seed
  
  // Grid bounds & dimensions
  const borderMargin = 20;
  const areaWidth = LOGICAL_WIDTH - borderMargin * 2;
  const colWidth = areaWidth / BRICK_COLS;
  
  // Scale complexity with levels
  const rows = Math.min(4 + Math.floor(levelIndex / 25), BRICK_ROWS_MAX);
  
  // Different patterns based on level modulo
  const patternType = levelIndex % 6; 
  
  // Metal brick probability increases with level index
  const metallicChance = Math.min(0.08 + (levelIndex / 200), 0.35);
  const explosiveChance = 0.08;
  const unbreakableChance = Math.min(0.03 + (levelIndex / 300), 0.12);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < BRICK_COLS; c++) {
      // Determine if a brick exists here based on pattern
      let exists = true;
      const seedVal = seededRandom(seed + r * BRICK_COLS + c);

      switch (patternType) {
        case 1: // Columns / Alternate Stripes
          exists = (c % 2 === 0);
          break;
        case 2: // Pyramid / Triangles
          exists = (c >= r && c < BRICK_COLS - r);
          break;
        case 3: // Sine wave heights
          const waveHeight = Math.round((Math.sin(c * 0.8) + 1.1) * 2.5);
          exists = (r <= waveHeight);
          break;
        case 4: // concentric circles/frames
          exists = (r === 0 || r === rows - 1 || c === 0 || c === BRICK_COLS - 1 || (r === 2 && c >= 2 && c <= BRICK_COLS - 3));
          break;
        case 5: // Checkerboard layout
          exists = ((r + c) % 2 === 0);
          break;
        default: // 0: Standard Grid with some gaps
          exists = seedVal > 0.08;
          break;
      }

      if (exists) {
        // Establish Brick Type
        let type = BRICK_TYPES.NORMAL;
        let hits = 1;
        
        const typeChoice = seededRandom(seed + 99 + r * 17 + c);
        
        if (typeChoice < unbreakableChance && levelIndex >= 15) {
          type = BRICK_TYPES.UNBREAKABLE;
          hits = 999; // Practically indestructible (only by lasers or fireball)
        } else if (typeChoice < unbreakableChance + explosiveChance && levelIndex >= 6) {
          type = BRICK_TYPES.EXPLOSIVE;
          hits = 1;
        } else if (typeChoice < unbreakableChance + explosiveChance + metallicChance && levelIndex >= 3) {
          type = BRICK_TYPES.DOUBLE;
          hits = 2;
        }

        const bx = borderMargin + c * colWidth + BRICK_PADDING;
        const by = TOP_MARGIN + r * (BRICK_HEIGHT + BRICK_PADDING);
        
        bricks.push({
          x: bx,
          y: by,
          w: colWidth - BRICK_PADDING * 2,
          h: BRICK_HEIGHT,
          type: type,
          hits: hits,
          maxHits: hits,
          points: type === BRICK_TYPES.UNBREAKABLE ? 250 : hits * 100,
          opacity: 1.0,
          exploding: false
        });
      }
    }
  }

  // Ensure there's at least some normal bricks (level failsafe)
  if (bricks.length === 0) {
    bricks.push({
      x: LOGICAL_WIDTH / 2 - colWidth / 2,
      y: TOP_MARGIN + 50,
      w: colWidth - BRICK_PADDING * 2,
      h: BRICK_HEIGHT,
      type: BRICK_TYPES.NORMAL,
      hits: 1,
      maxHits: 1,
      points: 100,
      opacity: 1.0,
      exploding: false
    });
  }

  return bricks;
}

// --- ENTITY CREATORS & RESETS ---
function createPaddle() {
  return {
    x: LOGICAL_WIDTH / 2 - PADDLE_DEFAULT_WIDTH / 2,
    y: LOGICAL_HEIGHT - 90,
    w: PADDLE_DEFAULT_WIDTH,
    h: PADDLE_HEIGHT,
    targetW: PADDLE_DEFAULT_WIDTH,
    speed: 7.5,
    laserCooldown: 0,
    flashTime: 0
  };
}

function createBall(x, y, vx = 0, vy = 0, isSticky = false) {
  // Speed is slightly boosted based on overall level difficulty
  const baseSpeed = BALL_DEFAULT_SPEED + Math.min(state.level * 0.05, 2.5);
  
  if (vx === 0 && vy === 0) {
    // Generate upward random angle
    const angle = -Math.PI / 3 + Math.random() * Math.PI / 1.5 - Math.PI / 2; // -60 to -120 degrees
    vx = Math.cos(angle) * baseSpeed;
    vy = Math.sin(angle) * baseSpeed;
  }
  
  return {
    x: x,
    y: y,
    vx: vx,
    vy: vy,
    r: BALL_DEFAULT_RADIUS,
    speedMultiplier: 1.0,
    trail: [],
    sticky: isSticky
  };
}

function spawnPowerup(x, y) {
  // Balanced drops: 12% drop rate
  if (Math.random() > 0.12) return;
  
  const types = Object.values(POWERUPS);
  // Pick random type
  const type = types[Math.floor(Math.random() * types.length)];
  
  state.powerups.push({
    x: x,
    y: y,
    w: 18,
    h: 18,
    type: type,
    vy: POWERUP_SPEED
  });
  
  playSynthSound('powerup_fall');
}

function spawnParticles(x, y, color, count = 12) {
  if (!state.settings.particles) return;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1.5 + Math.random() * 3.5;
    state.particles.push({
      x: x,
      y: y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      color: color,
      size: 2 + Math.random() * 4,
      life: 1.0,
      decay: 0.02 + Math.random() * 0.03
    });
  }
}

function spawnFloatingText(x, y, text, color) {
  state.floatingTexts.push({
    x: x,
    y: y,
    text: text,
    color: color,
    vy: -1.2,
    life: 1.0,
    decay: 0.02
  });
}

// Reset Ball onto Paddle
function resetBallOnPaddle() {
  state.balls = [createBall(0, 0, 0, 0, true)];
  state.combo = 0;
  updateHUD();
  document.getElementById('launch-hint').classList.remove('hidden');
}

// --- STATE MANAGEMENT ---
function initGame() {
  loadProgress();
  
  // Setup background stars
  state.stars = [];
  for (let i = 0; i < 45; i++) {
    state.stars.push({
      x: Math.random() * LOGICAL_WIDTH,
      y: Math.random() * LOGICAL_HEIGHT,
      size: 0.5 + Math.random() * 1.5,
      speed: 0.15 + Math.random() * 0.4
    });
  }

  // Setup inputs
  setupControls();
  
  // Resize handler
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();
  
  // Populate UI Menus and pagination buttons
  renderLevelGrid(1);
  loadHighScoresUI();
  updateSettingsUI();
  
  // Bind menus buttons
  document.getElementById('btn-play').addEventListener('click', () => {
    initAudio();
    startGame(state.maxLevelUnlocked);
  });
  
  document.getElementById('btn-level-select').addEventListener('click', () => {
    showScreen('level-select-screen');
  });
  
  document.getElementById('btn-highscores').addEventListener('click', () => {
    showScreen('highscores-screen');
  });

  document.getElementById('btn-settings').addEventListener('click', () => {
    showScreen('settings-screen');
  });
  
  document.getElementById('btn-back-levels').addEventListener('click', () => showScreen('main-menu'));
  document.getElementById('btn-back-scores').addEventListener('click', () => showScreen('main-menu'));
  document.getElementById('btn-back-settings').addEventListener('click', () => showScreen('main-menu'));
  
  document.getElementById('btn-resume').addEventListener('click', resumeGame);
  document.getElementById('btn-restart-paused').addEventListener('click', () => {
    startGame(state.level);
  });
  document.getElementById('btn-quit').addEventListener('click', () => {
    state.mode = 'menu';
    showScreen('main-menu');
  });
  
  document.getElementById('btn-pause-game').addEventListener('click', pauseGame);
  
  document.getElementById('btn-retry').addEventListener('click', () => {
    startGame(state.level);
  });
  
  document.getElementById('btn-level-next').addEventListener('click', () => {
    startGame(state.level + 1);
  });
  
  document.getElementById('btn-menu-gameover').addEventListener('click', () => {
    state.mode = 'menu';
    showScreen('main-menu');
  });
  
  document.getElementById('btn-save-score').addEventListener('click', submitHighScore);
  document.getElementById('btn-reset-scores').addEventListener('click', resetHighScores);

  // Bind gameplay controls (music toggle)
  document.getElementById('btn-music-toggle').addEventListener('click', toggleMusic);
  updateMusicButtonUI();

  // Mobile arrow controls detection & binding
  const isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  if (isTouchDevice) {
    document.getElementById('mobile-controls').classList.remove('hidden');
    
    const btnLeft = document.getElementById('btn-control-left');
    const btnRight = document.getElementById('btn-control-right');
    
    btnLeft.addEventListener('touchstart', (e) => {
      e.preventDefault();
      state.keys['ArrowLeft'] = true;
    });
    btnLeft.addEventListener('touchend', (e) => {
      e.preventDefault();
      state.keys['ArrowLeft'] = false;
    });
    btnRight.addEventListener('touchstart', (e) => {
      e.preventDefault();
      state.keys['ArrowRight'] = true;
    });
    btnRight.addEventListener('touchend', (e) => {
      e.preventDefault();
      state.keys['ArrowRight'] = false;
    });
    
    // Mouse fallbacks for testing on simulator
    btnLeft.addEventListener('mousedown', () => { state.keys['ArrowLeft'] = true; });
    btnLeft.addEventListener('mouseup', () => { state.keys['ArrowLeft'] = false; });
    btnLeft.addEventListener('mouseleave', () => { state.keys['ArrowLeft'] = false; });
    btnRight.addEventListener('mousedown', () => { state.keys['ArrowRight'] = true; });
    btnRight.addEventListener('mouseup', () => { state.keys['ArrowRight'] = false; });
    btnRight.addEventListener('mouseleave', () => { state.keys['ArrowRight'] = false; });
  }

  // Settings inputs
  setupSettingsHandlers();
  
  // Kick off the Loop
  requestAnimationFrame(gameLoop);
}

function startGame(selectedLevel) {
  initAudio();
  state.level = Math.max(1, Math.min(256, selectedLevel));
  state.score = (selectedLevel === 1) ? 0 : state.score; // Keep score if transitioning, reset if back to lvl 1
  state.lives = 3;
  state.combo = 0;
  state.maxCombo = 0;
  state.balls = [];
  state.powerups = [];
  state.particles = [];
  state.lasers = [];
  state.floatingTexts = [];
  state.activePowerups = {};
  state.shieldActive = false;
  state.paddleFlash = 0;
  
  state.paddle = createPaddle();
  state.bricks = generateLevel(state.level);
  
  resetBallOnPaddle();
  
  state.mode = 'playing';
  showScreen(null);
  updateHUD();
  
  // Show gameplay controls and play music
  document.getElementById('gameplay-controls').classList.remove('hidden');
  playMusic();
  
  playSynthSound('win'); // Play startup tone
}

function pauseGame() {
  if (state.mode !== 'playing') return;
  state.mode = 'paused';
  showScreen('pause-screen');
  document.getElementById('gameplay-controls').classList.add('hidden');
  pauseMusic();
}

function resumeGame() {
  if (state.mode !== 'paused') return;
  state.mode = 'playing';
  showScreen(null);
  document.getElementById('gameplay-controls').classList.remove('hidden');
  playMusic();
}

function gameOver(isWin = false) {
  state.mode = isWin ? 'win' : 'gameover';
  document.getElementById('gameplay-controls').classList.add('hidden');
  document.getElementById('mobile-controls').classList.add('hidden');
  document.getElementById('launch-hint').classList.add('hidden');
  pauseMusic();
  
  // Record save checks
  const isHighScore = checkHighScoreEligibility(state.score);
  
  // UI setup
  document.getElementById('gameover-title').innerText = isWin ? "VITTORIA!" : "GAME OVER";
  document.getElementById('gameover-title').className = isWin ? "neon-glow-cyan" : "neon-glow-magenta";
  document.getElementById('gameover-subtitle').innerText = isWin 
    ? `Hai trionfato al Livello ${state.level}!` 
    : `Hai ceduto al Livello ${state.level}`;
  
  document.getElementById('final-score').innerText = state.score.toLocaleString();
  document.getElementById('final-level').innerText = state.level;
  
  if (isHighScore) {
    document.getElementById('highscore-input-container').classList.remove('hidden');
    document.getElementById('player-initials').value = "";
    setTimeout(() => document.getElementById('player-initials').focus(), 300);
  } else {
    document.getElementById('highscore-input-container').classList.add('hidden');
  }

  // Next level button
  const nextBtn = document.getElementById('btn-level-next');
  if (isWin && state.level < 256) {
    nextBtn.classList.remove('hidden');
    // Save progress
    if (state.level === state.maxLevelUnlocked) {
      state.maxLevelUnlocked = Math.min(256, state.level + 1);
      saveProgress();
      renderLevelGrid(Math.ceil(state.maxLevelUnlocked / 32));
    }
  } else {
    nextBtn.classList.add('hidden');
  }
  
  showScreen('gameover-screen');
  playSynthSound(isWin ? 'win' : 'lose');
}

function showScreen(screenId) {
  const overlays = document.querySelectorAll('.screen-overlay');
  overlays.forEach(overlay => {
    if (overlay.id === screenId) {
      overlay.classList.add('active');
      overlay.classList.remove('hidden');
    } else {
      overlay.classList.remove('active');
      overlay.classList.add('hidden');
    }
  });

  // Clean up BGM and controls if we navigate back to main menu
  if (screenId === 'main-menu') {
    pauseMusic();
    document.getElementById('gameplay-controls').classList.add('hidden');
    document.getElementById('mobile-controls').classList.add('hidden');
  }
}

// --- AUTO SCALING & DPI ADJUSTMENT ---
function resizeCanvas() {
  const container = document.getElementById('game-container');
  const rect = container.getBoundingClientRect();
  state.canvasRect = rect;

  // Physical size
  const dpr = window.devicePixelRatio || 1;
  canvas.width = rect.width * dpr;
  canvas.height = rect.height * dpr;
  
  // Logic scale multipliers
  state.scaleX = canvas.width / LOGICAL_WIDTH;
  state.scaleY = canvas.height / LOGICAL_HEIGHT;
  
  // Apply visual scale
  ctx.resetTransform();
  ctx.scale(state.scaleX, state.scaleY);
}

// --- SAVES & RECORDS ---
function saveProgress() {
  localStorage.setItem('break_bang_unlocked', state.maxLevelUnlocked);
}

function loadProgress() {
  const unlocked = localStorage.getItem('break_bang_unlocked');
  if (unlocked) {
    state.maxLevelUnlocked = Math.min(256, parseInt(unlocked, 10));
  }
}

function checkHighScoreEligibility(score) {
  if (score <= 0) return false;
  const list = getLocalHighScores();
  if (list.length < 5) return true;
  return score > list[list.length - 1].score;
}

function getLocalHighScores() {
  const scores = localStorage.getItem('break_bang_highscores');
  if (scores) {
    try {
      return JSON.parse(scores).sort((a, b) => b.score - a.score);
    } catch(e) { return []; }
  }
  // Default values to seed high score
  return [
    { name: "NEO", score: 50000, level: 50 },
    { name: "WOX", score: 35000, level: 30 },
    { name: "TRN", score: 20000, level: 15 }
  ];
}

function submitHighScore() {
  const initialsInput = document.getElementById('player-initials');
  let name = initialsInput.value.trim().toUpperCase();
  if (!name) name = "AAA";
  
  const scores = getLocalHighScores();
  scores.push({
    name: name.substring(0, 3),
    score: state.score,
    level: state.level
  });
  
  scores.sort((a, b) => b.score - a.score);
  localStorage.setItem('break_bang_highscores', JSON.stringify(scores.slice(0, 8)));
  
  document.getElementById('highscore-input-container').classList.add('hidden');
  loadHighScoresUI();
  showScreen('highscores-screen');
}

function resetHighScores() {
  if (confirm("Sei sicuro di voler azzerare tutti i record salvati?")) {
    localStorage.removeItem('break_bang_highscores');
    loadHighScoresUI();
  }
}

// --- INPUT HANDLERS ---
function setupControls() {
  // Keyboard keys
  window.addEventListener('keydown', (e) => {
    state.keys[e.code] = true;
    if (e.code === 'Space') {
      e.preventDefault();
      handleActionTrigger();
    }
    if (e.code === 'Escape') {
      if (state.mode === 'playing') pauseGame();
      else if (state.mode === 'paused') resumeGame();
    }
  });

  window.addEventListener('keyup', (e) => {
    state.keys[e.code] = false;
  });

  // Desktop Mouse Movement (Direct follow cursor X)
  canvas.addEventListener('mousemove', (e) => {
    if (state.mode !== 'playing') return;
    
    // Ignore if touch interface triggered it
    if ('ontouchstart' in window && e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) return;
    
    const rect = canvas.getBoundingClientRect();
    const clientX = e.clientX - rect.left;
    const logicalX = (clientX / rect.width) * LOGICAL_WIDTH;
    
    // Center the paddle on the cursor
    state.paddle.x = logicalX - state.paddle.w / 2;
    state.paddle.x = Math.max(0, Math.min(LOGICAL_WIDTH - state.paddle.w, state.paddle.x));
  });

  // Desktop Mouse Click (Launch ball / shoot lasers)
  canvas.addEventListener('mousedown', (e) => {
    if (state.mode !== 'playing') return;
    if ('ontouchstart' in window && e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) return;
    handleActionTrigger();
  });

  // Mobile Touch Movement (Relative drag)
  canvas.addEventListener('touchstart', (e) => {
    if (state.mode !== 'playing') return;
    state.isPointerDown = true;
    state.touchStartX = e.touches[0].clientX;
    handleActionTrigger();
  }, { passive: true });

  canvas.addEventListener('touchmove', (e) => {
    if (state.mode !== 'playing' || !state.isPointerDown) return;
    const clientX = e.touches[0].clientX;
    
    const deltaX = clientX - state.touchStartX;
    state.touchStartX = clientX;
    
    const container = document.getElementById('game-container');
    const widthRatio = LOGICAL_WIDTH / container.clientWidth;
    
    state.paddle.x += deltaX * widthRatio;
    state.paddle.x = Math.max(0, Math.min(LOGICAL_WIDTH - state.paddle.w, state.paddle.x));
  }, { passive: true });

  window.addEventListener('touchend', () => {
    state.isPointerDown = false;
  });
}

function handleActionTrigger() {
  // Launch sticky balls
  let ballLaunched = false;
  state.balls.forEach(ball => {
    if (ball.sticky) {
      ball.sticky = false;
      // Recalculate launch angle based on paddle position/randomness
      const baseSpeed = BALL_DEFAULT_SPEED + Math.min(state.level * 0.05, 2.5);
      const angle = -Math.PI / 3 - Math.random() * Math.PI / 3; // roughly upward
      ball.vx = Math.cos(angle) * baseSpeed;
      ball.vy = Math.sin(angle) * baseSpeed;
      ballLaunched = true;
    }
  });

  if (ballLaunched) {
    document.getElementById('launch-hint').classList.add('hidden');
    playSynthSound('paddle');
  }

  // Shoot lasers if power-up is active
  if (state.activePowerups[POWERUPS.LASER] && Date.now() < state.activePowerups[POWERUPS.LASER]) {
    if (state.paddle.laserCooldown <= 0) {
      // Fire 2 lasers from the edges of the paddle
      state.lasers.push({ x: state.paddle.x + 5, y: state.paddle.y, vy: -7 });
      state.lasers.push({ x: state.paddle.x + state.paddle.w - 5, y: state.paddle.y, vy: -7 });
      state.paddle.laserCooldown = 15; // frames cooldown
      playSynthSound('laser');
    }
  }
}

// --- UI GENERATORS ---
let currentLevelsPage = 1;

function renderLevelGrid(page) {
  currentLevelsPage = page;
  const grid = document.getElementById('levels-grid');
  grid.innerHTML = "";
  
  const startLvl = (page - 1) * 32 + 1;
  const endLvl = Math.min(startLvl + 31, 256);
  
  document.getElementById('page-indicator').innerText = `PAGINA ${page} / 8`;
  
  for (let i = startLvl; i <= endLvl; i++) {
    const item = document.createElement('div');
    item.classList.add('level-item');
    item.innerText = i;
    
    if (i < state.maxLevelUnlocked) {
      item.classList.add('completed');
      item.addEventListener('click', () => startGame(i));
    } else if (i === state.maxLevelUnlocked) {
      item.classList.add('unlocked');
      item.addEventListener('click', () => startGame(i));
    } else {
      item.classList.add('locked');
    }
    
    grid.appendChild(item);
  }

  // Bind pagination button controls once
  const prevBtn = document.getElementById('btn-prev-page');
  const nextBtn = document.getElementById('btn-next-page');
  
  // Remove existing listeners by clone to avoid duplication
  const prevClone = prevBtn.cloneNode(true);
  const nextClone = nextBtn.cloneNode(true);
  prevBtn.parentNode.replaceChild(prevClone, prevBtn);
  nextBtn.parentNode.replaceChild(nextClone, nextBtn);
  
  prevClone.addEventListener('click', () => {
    if (currentLevelsPage > 1) renderLevelGrid(currentLevelsPage - 1);
  });
  nextClone.addEventListener('click', () => {
    if (currentLevelsPage < 8) renderLevelGrid(currentLevelsPage + 1);
  });
}

function loadHighScoresUI() {
  const container = document.getElementById('highscores-list');
  container.innerHTML = "";
  const list = getLocalHighScores();
  
  list.forEach((entry, index) => {
    const row = document.createElement('div');
    row.classList.add('score-row');
    
    // Styling rank
    let rankColor = 'neon-txt-yellow';
    if (index === 0) rankColor = 'neon-txt-yellow';
    else if (index === 1) rankColor = 'neon-txt-cyan';
    else if (index === 2) rankColor = 'neon-txt-magenta';
    else rankColor = '';

    row.innerHTML = `
      <span class="score-rank ${rankColor}">#${index + 1}</span>
      <span class="score-name">${entry.name}</span>
      <span class="score-points neon-txt-yellow">${entry.score.toLocaleString()}</span>
    `;
    container.appendChild(row);
  });
}

function updateSettingsUI() {
  document.getElementById('toggle-sfx').checked = state.settings.sfx;
  document.getElementById('toggle-particles').checked = state.settings.particles;
  document.getElementById('toggle-trail').checked = state.settings.trail;
  document.getElementById('toggle-screenshake').checked = state.settings.screenshake;
}

function setupSettingsHandlers() {
  const saveSettings = () => {
    localStorage.setItem('break_bang_settings', JSON.stringify(state.settings));
  };
  
  // Load settings initially
  const loaded = localStorage.getItem('break_bang_settings');
  if (loaded) {
    try {
      state.settings = { ...state.settings, ...JSON.parse(loaded) };
      updateSettingsUI();
    } catch(e) {}
  }
  
  document.getElementById('toggle-sfx').addEventListener('change', (e) => {
    state.settings.sfx = e.target.checked;
    saveSettings();
    playSynthSound('bounce');
  });
  document.getElementById('toggle-particles').addEventListener('change', (e) => {
    state.settings.particles = e.target.checked;
    saveSettings();
  });
  document.getElementById('toggle-trail').addEventListener('change', (e) => {
    state.settings.trail = e.target.checked;
    saveSettings();
  });
  document.getElementById('toggle-screenshake').addEventListener('change', (e) => {
    state.settings.screenshake = e.target.checked;
    saveSettings();
  });
}

function updateHUD() {
  document.getElementById('hud-score').innerText = String(state.score).padStart(5, '0');
  document.getElementById('hud-level').innerText = state.level;
  
  // Render health heart SVG list
  const livesContainer = document.getElementById('hud-lives');
  livesContainer.innerHTML = "";
  for (let i = 0; i < 3; i++) {
    const isLost = i >= state.lives;
    const heartSvg = `
      <svg class="heart-icon ${isLost ? 'lost' : ''}" viewBox="0 0 24 24">
        <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
      </svg>
    `;
    livesContainer.insertAdjacentHTML('beforeend', heartSvg);
  }

  // Update active powerups pill overlays
  const powerupBar = document.getElementById('powerup-bar');
  powerupBar.innerHTML = "";
  let hasActivePills = false;
  
  const now = Date.now();
  for (const [type, endTime] of Object.entries(state.activePowerups)) {
    if (endTime > now) {
      hasActivePills = true;
      const settings = POWERUP_SETTINGS[type];
      const remainingTime = endTime - now;
      const percent = (remainingTime / settings.duration) * 100;
      
      const pill = document.createElement('div');
      pill.classList.add('powerup-pill');
      pill.style.color = settings.color;
      pill.innerHTML = `
        <span>${settings.char} ${settings.text}</span>
        <div class="powerup-progress">
          <div class="powerup-progress-fill" style="width: ${percent}%"></div>
        </div>
      `;
      powerupBar.appendChild(pill);
    }
  }

  // Active permanent elements (Shield doesn't have a timer, it gets destroyed on hit)
  if (state.shieldActive) {
    hasActivePills = true;
    const settings = POWERUP_SETTINGS[POWERUPS.SHIELD];
    const pill = document.createElement('div');
    pill.classList.add('powerup-pill');
    pill.style.color = settings.color;
    pill.innerHTML = `<span>${settings.char} ${settings.text}</span>`;
    powerupBar.appendChild(pill);
  }

  if (hasActivePills) {
    powerupBar.classList.remove('hidden');
  } else {
    powerupBar.classList.add('hidden');
  }
}

// Trigger screen shake
function triggerScreenShake(intensity) {
  if (!state.settings.screenshake) return;
  state.screenShake = Math.max(state.screenShake, intensity);
}

// --- COLLISION PHYSICS & UPDATES ---
function updatePhysics() {
  if (state.mode !== 'playing') return;

  const now = Date.now();

  // 1. Move Paddle via keyboard keys (Fallback for PC desktop)
  if (state.keys['ArrowLeft'] || state.keys['KeyA']) {
    state.paddle.x -= state.paddle.speed;
  }
  if (state.keys['ArrowRight'] || state.keys['KeyD']) {
    state.paddle.x += state.paddle.speed;
  }
  // Clamp paddle to viewport
  state.paddle.x = Math.max(0, Math.min(LOGICAL_WIDTH - state.paddle.w, state.paddle.x));

  // Laser cooldown count
  if (state.paddle.laserCooldown > 0) state.paddle.laserCooldown--;
  if (state.paddle.flashTime > 0) state.paddle.flashTime--;

  // Paddle size interpolation
  let targetWidth = PADDLE_DEFAULT_WIDTH;
  if (state.activePowerups[POWERUPS.EXPAND] && state.activePowerups[POWERUPS.EXPAND] > now) {
    targetWidth = PADDLE_DEFAULT_WIDTH * 1.5;
  } else if (state.activePowerups[POWERUPS.SHRINK] && state.activePowerups[POWERUPS.SHRINK] > now) {
    targetWidth = PADDLE_DEFAULT_WIDTH * 0.6;
  }
  
  if (state.paddle.w !== targetWidth) {
    const diff = targetWidth - state.paddle.w;
    state.paddle.w += diff * 0.1; // Smooth lerping
    // Adjust x to expand from center
    state.paddle.x -= (diff * 0.1) / 2;
    state.paddle.x = Math.max(0, Math.min(LOGICAL_WIDTH - state.paddle.w, state.paddle.x));
  }

  // 2. Update Lasers
  for (let i = state.lasers.length - 1; i >= 0; i--) {
    const laser = state.lasers[i];
    laser.y += laser.vy;
    
    // Boundary collision
    if (laser.y < 0) {
      state.lasers.splice(i, 1);
      continue;
    }
    
    // Laser vs Bricks
    let laserHit = false;
    for (let j = 0; j < state.bricks.length; j++) {
      const b = state.bricks[j];
      if (b.exploding) continue;
      
      if (laser.x >= b.x && laser.x <= b.x + b.w && laser.y >= b.y && laser.y <= b.y + b.h) {
        laserHit = true;
        damageBrick(j, true); // Lasers can damage/destroy anything including unbreakable
        break;
      }
    }
    
    if (laserHit) {
      state.lasers.splice(i, 1);
    }
  }

  // 3. Move & Update Bricks (Supports explosion animation)
  for (let i = state.bricks.length - 1; i >= 0; i--) {
    const b = state.bricks[i];
    if (b.exploding) {
      b.opacity -= 0.08;
      if (b.opacity <= 0) {
        state.bricks.splice(i, 1);
      }
    }
  }

  // 4. Update and move Balls
  let lostBalls = 0;
  
  for (let i = state.balls.length - 1; i >= 0; i--) {
    const ball = state.balls[i];
    
    if (ball.sticky) {
      // Pin to paddle center
      ball.x = state.paddle.x + state.paddle.w / 2;
      ball.y = state.paddle.y - ball.r;
      continue;
    }

    // Apply speed modifiers
    let currentSpeedMultiplier = 1.0;
    if (state.activePowerups[POWERUPS.SLOW] && state.activePowerups[POWERUPS.SLOW] > now) {
      currentSpeedMultiplier = 0.65;
    } else if (state.activePowerups[POWERUPS.FAST] && state.activePowerups[POWERUPS.FAST] > now) {
      currentSpeedMultiplier = 1.4;
    }

    // Capture speed
    let vx = ball.vx * currentSpeedMultiplier;
    let vy = ball.vy * currentSpeedMultiplier;

    // Movement step
    ball.x += vx;
    ball.y += vy;

    // Ball trail update
    if (state.settings.trail) {
      ball.trail.push({ x: ball.x, y: ball.y });
      if (ball.trail.length > 10) ball.trail.shift();
    } else {
      ball.trail = [];
    }

    // Wall bounce: Left & Right
    if (ball.x - ball.r <= 0) {
      ball.x = ball.r;
      ball.vx = -ball.vx;
      playSynthSound('bounce', 1.05);
    } else if (ball.x + ball.r >= LOGICAL_WIDTH) {
      ball.x = LOGICAL_WIDTH - ball.r;
      ball.vx = -ball.vx;
      playSynthSound('bounce', 1.05);
    }

    // Wall bounce: Top
    if (ball.y - ball.r <= 0) {
      ball.y = ball.r;
      ball.vy = -ball.vy;
      playSynthSound('bounce', 0.95);
    }

    // Wall hit: Bottom (Lose life or hit shield)
    if (ball.y + ball.r >= LOGICAL_HEIGHT) {
      if (state.shieldActive) {
        state.shieldActive = false; // consume shield
        ball.vy = -Math.abs(ball.vy);
        ball.y = LOGICAL_HEIGHT - ball.r - 10;
        updateHUD();
        triggerScreenShake(8);
        playSynthSound('explode');
        spawnFloatingText(ball.x, LOGICAL_HEIGHT - 20, "SCUDO ATTIVATO", '#39ff14');
      } else {
        // Destroy ball
        state.balls.splice(i, 1);
        lostBalls++;
        continue;
      }
    }

    // Ball vs Paddle Collision
    if (ball.vy > 0 && 
        ball.y + ball.r >= state.paddle.y && 
        ball.y - ball.r <= state.paddle.y + state.paddle.h &&
        ball.x + ball.r >= state.paddle.x && 
        ball.x - ball.r <= state.paddle.x + state.paddle.w) {
      
      // Calculate hits position relative to center of the paddle (influences reflect angle)
      const hitSpot = (ball.x - (state.paddle.x + state.paddle.w / 2)) / (state.paddle.w / 2);
      
      // Max reflection angle (60 degrees)
      const angle = hitSpot * (Math.PI / 3) - Math.PI / 2;
      
      const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
      
      ball.vx = Math.cos(angle) * speed;
      ball.vy = Math.sin(angle) * speed;
      
      // Keep ball outside of paddle to avoid multi-collides
      ball.y = state.paddle.y - ball.r;
      
      // Reset combo multipliers on paddle touch
      if (state.combo > state.maxCombo) state.maxCombo = state.combo;
      state.combo = 0;
      updateHUD();
      document.getElementById('hud-combo').classList.add('hidden');
      
      // Visual & Sound Feedback
      state.paddleFlash = 5; // flash paddle white for 5 frames
      playSynthSound('paddle');
      triggerScreenShake(2);
    }

    // Ball vs Bricks Collisions
    const isFireball = state.activePowerups[POWERUPS.FIREBALL] && state.activePowerups[POWERUPS.FIREBALL] > now;

    for (let j = 0; j < state.bricks.length; j++) {
      const b = state.bricks[j];
      if (b.exploding) continue;

      // Simple Circle to Rect AABB check
      const closestX = Math.max(b.x, Math.min(ball.x, b.x + b.w));
      const closestY = Math.max(b.y, Math.min(ball.y, b.y + b.h));
      
      const distX = ball.x - closestX;
      const distY = ball.y - closestY;
      const distance = Math.sqrt(distX * distX + distY * distY);

      if (distance < ball.r) {
        // Collided! Damage brick
        const wasDestroyed = damageBrick(j, isFireball);

        if (!isFireball || b.type === BRICK_TYPES.UNBREAKABLE) {
          // Determine side of collision for bounce physics
          const prevX = ball.x - vx;
          const prevY = ball.y - vy;

          if (prevX + ball.r <= b.x) { // Left hit
            ball.vx = -Math.abs(ball.vx);
            ball.x = b.x - ball.r;
          } else if (prevX - ball.r >= b.x + b.w) { // Right hit
            ball.vx = Math.abs(ball.vx);
            ball.x = b.x + b.w + ball.r;
          }

          if (prevY + ball.r <= b.y) { // Top hit
            ball.vy = -Math.abs(ball.vy);
            ball.y = b.y - ball.r;
          } else if (prevY - ball.r >= b.y + b.h) { // Bottom hit
            ball.vy = Math.abs(ball.vy);
            ball.y = b.y + b.h + ball.r;
          }
        }
        
        break; // Process one brick collision per ball frame
      }
    }
  }

  // Handle all balls lost
  if (state.balls.length === 0) {
    state.lives--;
    updateHUD();
    triggerScreenShake(15);
    playSynthSound('lose');
    
    if (state.lives > 0) {
      resetBallOnPaddle();
    } else {
      gameOver(false);
    }
  }

  // 5. Update Powerups
  for (let i = state.powerups.length - 1; i >= 0; i--) {
    const p = state.powerups[i];
    p.y += p.vy;

    // Out of screen
    if (p.y > LOGICAL_HEIGHT) {
      state.powerups.splice(i, 1);
      continue;
    }

    // Power-up vs Paddle
    if (p.y + p.h >= state.paddle.y && 
        p.y <= state.paddle.y + state.paddle.h &&
        p.x + p.w >= state.paddle.x && 
        p.x <= state.paddle.x + state.paddle.w) {
      
      // Collect powerup!
      activatePowerup(p.type);
      state.powerups.splice(i, 1);
      playSynthSound('powerup_get');
    }
  }

  // Check Win condition (All breakable bricks cleared)
  const breakableBricksLeft = state.bricks.filter(b => b.type !== BRICK_TYPES.UNBREAKABLE && !b.exploding).length;
  if (breakableBricksLeft === 0 && state.bricks.length > 0) {
    gameOver(true);
  }

  // 6. Update Particles
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.05; // gravity
    p.life -= p.decay;
    if (p.life <= 0) {
      state.particles.splice(i, 1);
    }
  }

  // 7. Update Floating texts
  for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
    const ft = state.floatingTexts[i];
    ft.y += ft.vy;
    ft.life -= ft.decay;
    if (ft.life <= 0) {
      state.floatingTexts.splice(i, 1);
    }
  }

  // Screen shake decay
  if (state.screenShake > 0) {
    state.screenShake *= 0.9;
    if (state.screenShake < 0.2) state.screenShake = 0;
  }
}

function damageBrick(index, bypassArmour = false) {
  const b = state.bricks[index];
  
  if (b.type === BRICK_TYPES.UNBREAKABLE && !bypassArmour) {
    playSynthSound('metal');
    triggerScreenShake(3);
    spawnParticles(b.x + b.w / 2, b.y + b.h / 2, BRICK_COLORS[BRICK_TYPES.UNBREAKABLE], 5);
    return false;
  }

  // Normal / Metallic damage
  if (bypassArmour) {
    b.hits = 0;
  } else {
    b.hits--;
  }

  // Visual shock effects
  triggerScreenShake(4);

  if (b.hits <= 0) {
    // Brick destroyed!
    b.exploding = true;
    b.opacity = 1.0;
    
    // Combo multiplier logic
    state.combo++;
    const hitPoints = b.points * state.combo;
    state.score += hitPoints;
    
    // Display combo GUI
    if (state.combo > 1) {
      const comboHud = document.getElementById('hud-combo');
      comboHud.innerText = `COMBO x${state.combo}`;
      comboHud.classList.remove('hidden');
      
      // Floating glowing points text
      spawnFloatingText(
        b.x + b.w / 2, 
        b.y, 
        `+${hitPoints.toLocaleString()} (x${state.combo})`, 
        BRICK_COLORS[b.type]
      );
    } else {
      spawnFloatingText(b.x + b.w / 2, b.y, `+${hitPoints}`, '#ffffff');
    }
    
    updateHUD();

    // Explode or drop powerup
    if (b.type === BRICK_TYPES.EXPLOSIVE) {
      triggerExplosiveBrick(b.x + b.w / 2, b.y + b.h / 2);
      playSynthSound('explode');
      spawnParticles(b.x + b.w / 2, b.y + b.h / 2, '#ffdd1b', 24);
    } else {
      playSynthSound('brick', state.combo);
      spawnParticles(b.x + b.w / 2, b.y + b.h / 2, BRICK_COLORS[b.type], 12);
      spawnPowerup(b.x + b.w / 2, b.y + b.h);
    }
    return true;
  } else {
    // Damaged but alive
    playSynthSound('bounce', 1.2);
    spawnParticles(b.x + b.w / 2, b.y + b.h / 2, BRICK_COLORS[b.type], 6);
    return false;
  }
}

// Chain explosive damage to near bricks
function triggerExplosiveBrick(centerX, centerY) {
  const range = 65; // pixels explosion radius
  triggerScreenShake(12);

  for (let i = 0; i < state.bricks.length; i++) {
    const b = state.bricks[i];
    if (b.exploding) continue;

    // Check distance
    const bx = b.x + b.w / 2;
    const by = b.y + b.h / 2;
    const dx = bx - centerX;
    const dy = by - centerY;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist < range) {
      // Trigger damage immediately
      damageBrick(i, true); // bypass armour completely during explosions
    }
  }
}

function activatePowerup(type) {
  const now = Date.now();
  const settings = POWERUP_SETTINGS[type];

  // Spawn visual feedback text
  spawnFloatingText(state.paddle.x + state.paddle.w/2, state.paddle.y - 20, settings.text, settings.color);

  switch (type) {
    case POWERUPS.MULTIBALL:
      // Split every active ball into 3 balls at slight angles
      const newBalls = [];
      state.balls.forEach(ball => {
        const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
        const baseAngle = Math.atan2(ball.vy, ball.vx);
        
        // Add 2 extra balls at +- 15 degrees
        newBalls.push(createBall(ball.x, ball.y, Math.cos(baseAngle - 0.25) * speed, Math.sin(baseAngle - 0.25) * speed));
        newBalls.push(createBall(ball.x, ball.y, Math.cos(baseAngle + 0.25) * speed, Math.sin(baseAngle + 0.25) * speed));
      });
      state.balls.push(...newBalls);
      break;

    case POWERUPS.SHIELD:
      state.shieldActive = true;
      break;

    default:
      // Time-limited powerups
      state.activePowerups[type] = now + settings.duration;
      break;
  }

  updateHUD();
}

// --- CANVAS RENDERING ---
function drawGame() {
  // Clear with dark synth gradient background
  ctx.fillStyle = '#06060c';
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // Background Grid Lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.015)';
  ctx.lineWidth = 1;
  for (let x = 0; x < LOGICAL_WIDTH; x += 30) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, LOGICAL_HEIGHT);
    ctx.stroke();
  }
  for (let y = 0; y < LOGICAL_HEIGHT; y += 30) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(LOGICAL_WIDTH, y);
    ctx.stroke();
  }

  // Draw background stars
  if (state.stars) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    state.stars.forEach(s => {
      ctx.fillRect(s.x, s.y, s.size, s.size);
    });
  }

  // Draw Floor Shield line if active
  if (state.shieldActive) {
    ctx.save();
    ctx.strokeStyle = '#39ff14';
    ctx.lineWidth = 6;
    ctx.shadowBlur = 15;
    ctx.shadowColor = '#39ff14';
    ctx.beginPath();
    ctx.moveTo(0, LOGICAL_HEIGHT - 6);
    ctx.lineTo(LOGICAL_WIDTH, LOGICAL_HEIGHT - 6);
    ctx.stroke();
    ctx.restore();
  }

  // Apply screen shake translation
  if (state.screenShake > 0) {
    const shakeOffsetVal = Math.sin(Date.now() * 0.8) * state.screenShake;
    ctx.translate(shakeOffsetVal * 0.6, shakeOffsetVal * 0.8);
  }

  // Draw Particles
  state.particles.forEach(p => {
    ctx.save();
    ctx.globalAlpha = p.life;
    ctx.fillStyle = p.color;
    ctx.shadowBlur = 10;
    ctx.shadowColor = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    ctx.restore();
  });

  // Predefined rich neon glossy gradients
  const BRICK_GRADIENTS = {
    1: ['#ff80bf', '#ff007f', '#99004d'], // shiny top, core magenta, shadow bottom
    2: ['#b3f7ff', '#00f3ff', '#007ca0'], // Cyan double-hit
    3: ['#fff2a3', '#ffdd1b', '#998100'], // Yellow explosive
    4: ['#a2ff8a', '#39ff14', '#1f9e05']  // Lime green unbreakable
  };

  // Draw Bricks
  state.bricks.forEach(b => {
    ctx.save();
    ctx.globalAlpha = b.opacity;

    // Glowing style
    ctx.shadowBlur = 10;
    ctx.shadowColor = BRICK_COLORS[b.type];

    // Metallic brick borders
    if (b.type === BRICK_TYPES.DOUBLE) {
      let colors = b.hits === 2 ? BRICK_GRADIENTS[2] : ['#9be7ff', '#00a3bb', '#00586e'];
      let grad = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
      grad.addColorStop(0, colors[0]);
      grad.addColorStop(0.3, colors[1]);
      grad.addColorStop(1, colors[2]);
      ctx.fillStyle = grad;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
    } 
    // Explosive brick styling
    else if (b.type === BRICK_TYPES.EXPLOSIVE) {
      let colors = BRICK_GRADIENTS[3];
      let grad = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
      grad.addColorStop(0, colors[0]);
      grad.addColorStop(0.3, colors[1]);
      grad.addColorStop(1, colors[2]);
      ctx.fillStyle = grad;
      ctx.fillRect(b.x, b.y, b.w, b.h);

      // Draw warning symbol/inner diamond
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.moveTo(b.x + b.w / 2, b.y + 3);
      ctx.lineTo(b.x + b.w - 8, b.y + b.h / 2);
      ctx.lineTo(b.x + b.w / 2, b.y + b.h - 3);
      ctx.lineTo(b.x + 8, b.y + b.h / 2);
      ctx.closePath();
      ctx.fill();
    } 
    // Unbreakable brick styling
    else if (b.type === BRICK_TYPES.UNBREAKABLE) {
      let colors = BRICK_GRADIENTS[4];
      let grad = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
      grad.addColorStop(0, colors[0]);
      grad.addColorStop(0.3, colors[1]);
      grad.addColorStop(1, colors[2]);
      ctx.fillStyle = grad;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      
      // Draw iron rivets / inner structural lines
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x + 2, b.y + 2, b.w - 4, b.h - 4);
    } 
    // Normal neon block
    else {
      let colors = BRICK_GRADIENTS[1];
      let grad = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
      grad.addColorStop(0, colors[0]);
      grad.addColorStop(0.3, colors[1]);
      grad.addColorStop(1, colors[2]);
      ctx.fillStyle = grad;
      ctx.fillRect(b.x, b.y, b.w, b.h);

      // thin neon border
      ctx.strokeStyle = colors[1];
      ctx.lineWidth = 1;
      ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
    }

    ctx.restore();
  });

  // Draw Lasers
  state.lasers.forEach(laser => {
    ctx.save();
    ctx.fillStyle = '#ff3333';
    ctx.shadowBlur = 12;
    ctx.shadowColor = '#ff3333';
    ctx.fillRect(laser.x - 2, laser.y - 12, 4, 12);
    ctx.restore();
  });

  // Draw Powerups
  state.powerups.forEach(p => {
    ctx.save();
    const settings = POWERUP_SETTINGS[p.type];
    
    // Draw neon floating orb/pill
    ctx.shadowBlur = 12;
    ctx.shadowColor = settings.color;
    ctx.fillStyle = settings.color;
    
    ctx.beginPath();
    ctx.arc(p.x + p.w / 2, p.y + p.h / 2, p.w / 2, 0, Math.PI * 2);
    ctx.fill();
    
    // Draw character inside
    ctx.fillStyle = '#000000';
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(settings.char, p.x + p.w / 2, p.y + p.h / 2 + 1);
    ctx.restore();
  });

  // Draw Paddle
  ctx.save();
  const isLaser = state.activePowerups[POWERUPS.LASER] && Date.now() < state.activePowerups[POWERUPS.LASER];
  let glowColor = '#00f3ff';
  
  if (state.paddleFlash > 0) {
    glowColor = '#ffffff';
  } else if (isLaser) {
    glowColor = '#ff3333';
  }

  // 1. Draw outer neon glow capsule
  ctx.shadowBlur = 20;
  ctx.shadowColor = glowColor;
  ctx.fillStyle = glowColor;
  drawRoundedRect(ctx, state.paddle.x, state.paddle.y, state.paddle.w, state.paddle.h, 8);
  ctx.fill();
  
  // 2. Draw inner white light tube
  ctx.fillStyle = '#ffffff';
  drawRoundedRect(ctx, state.paddle.x + 3, state.paddle.y + 3, state.paddle.w - 6, state.paddle.h / 2.5, 4);
  ctx.fill();
  
  // Draw laser turrets on edges of the paddle if active
  if (isLaser) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(state.paddle.x + 2, state.paddle.y - 6, 6, 6);
    ctx.fillRect(state.paddle.x + state.paddle.w - 8, state.paddle.y - 6, 6, 6);
  }
  ctx.restore();

  // Draw Balls
  state.balls.forEach(ball => {
    ctx.save();
    
    const isFireball = state.activePowerups[POWERUPS.FIREBALL] && Date.now() < state.activePowerups[POWERUPS.FIREBALL];
    const ballColor = isFireball ? '#ff5500' : '#ffffff';
    
    ctx.shadowBlur = isFireball ? 20 : 10;
    ctx.shadowColor = isFireball ? '#ff5500' : varColor('--cyan');
    
    // Draw fading trail lines
    if (state.settings.trail && ball.trail.length > 1) {
      ctx.lineWidth = ball.r * 0.8;
      ctx.lineCap = 'round';
      
      for (let j = 1; j < ball.trail.length; j++) {
        ctx.beginPath();
        ctx.strokeStyle = isFireball ? '#ff5500' : varColor('--cyan');
        ctx.globalAlpha = (j / ball.trail.length) * 0.45;
        ctx.moveTo(ball.trail[j - 1].x, ball.trail[j - 1].y);
        ctx.lineTo(ball.trail[j].x, ball.trail[j].y);
        ctx.stroke();
      }
    }
    
    // Draw ball body
    ctx.globalAlpha = 1.0;
    ctx.fillStyle = ballColor;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Draw Floating points text
  state.floatingTexts.forEach(ft => {
    ctx.save();
    ctx.globalAlpha = ft.life;
    ctx.fillStyle = ft.color;
    ctx.font = 'bold 12px Orbitron';
    ctx.shadowBlur = 8;
    ctx.shadowColor = ft.color;
    ctx.textAlign = 'center';
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  });
}

// Draw rounded rectangle helper
function drawRoundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

// Utility to resolve CSS variables in Canvas
function varColor(name) {
  return name === '--cyan' ? '#00f3ff' : '#ff007f';
}

// --- MAIN ENGINE LOOP ---
function updateStars() {
  if (state.stars) {
    state.stars.forEach(s => {
      s.y += s.speed;
      if (s.y > LOGICAL_HEIGHT) {
        s.y = 0;
        s.x = Math.random() * LOGICAL_WIDTH;
      }
    });
  }
}

function gameLoop() {
  updateStars();
  if (state.mode === 'playing') {
    updatePhysics();
    drawGame();
    
    // Check if dynamic power-ups expired (requires HUD refresh)
    const now = Date.now();
    let powerupsUpdated = false;
    for (const [type, endTime] of Object.entries(state.activePowerups)) {
      if (endTime <= now) {
        delete state.activePowerups[type];
        powerupsUpdated = true;
      }
    }
    if (powerupsUpdated) {
      updateHUD();
    }
  }

  // Continue rendering in background to keep particle animations smooth during pause/game-over screens
  if (state.mode === 'paused' || state.mode === 'gameover' || state.mode === 'win') {
    // Tick particles and text animations only, draw static backdrop
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx; p.y += p.vy; p.vy += 0.03; p.life -= p.decay;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = state.floatingTexts[i];
      ft.y += ft.vy; ft.life -= ft.decay;
      if (ft.life <= 0) state.floatingTexts.splice(i, 1);
    }
    drawGame();
  }

  requestAnimationFrame(gameLoop);
}

// Launch application on DOM Load
window.addEventListener('DOMContentLoaded', initGame);
