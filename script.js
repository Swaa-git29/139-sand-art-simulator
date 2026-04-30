let audioCtx;
function getAudioCtx() { if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)(); return audioCtx; }
function playTone(freq, type='sine', dur=0.3, vol=0.1) {
  const c = getAudioCtx(), o = c.createOscillator(), g = c.createGain();
  o.connect(g); g.connect(c.destination); o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
  o.start(); o.stop(c.currentTime + dur);
}
let lastPourSound = 0;
function playPourSound() {
  const now = Date.now();
  if (now - lastPourSound < 50) return;
  lastPourSound = now;
  const c = getAudioCtx();
  const buf = c.createBuffer(1, c.sampleRate * 0.1, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (c.sampleRate * 0.05));
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2000;
  const g = c.createGain(); g.gain.value = 0.05 + Math.random() * 0.05;
  src.connect(f); f.connect(g); g.connect(c.destination);
  src.start(); src.stop(c.currentTime + 0.1);
}

window.addEventListener('load', () => setTimeout(() => document.getElementById('loader').classList.add('hidden'), 1500));
const cur=document.getElementById('cursor'), trail=document.getElementById('cursor-trail');
document.addEventListener('mousemove', e => { cur.style.left=e.clientX-6+'px'; cur.style.top=e.clientY-6+'px'; trail.style.left=e.clientX-15+'px'; trail.style.top=e.clientY-15+'px'; });

let audioOn = false;
const bgAudio = document.getElementById('bg-audio'), audioToggle = document.getElementById('audio-toggle');
audioToggle.addEventListener('click', () => {
  audioOn = !audioOn;
  if (audioOn) { bgAudio.volume=0.3; bgAudio.play().catch(()=>{}); audioToggle.classList.remove('muted'); audioToggle.textContent='🎵'; }
  else { bgAudio.pause(); audioToggle.classList.add('muted'); audioToggle.textContent='🔇'; }
});

const colors = [
  { hex: '#D4A574', name: 'Sand' }, { hex: '#8B4513', name: 'Sienna' },
  { hex: '#FF6B35', name: 'Orange' }, { hex: '#4A90D9', name: 'Blue' },
  { hex: '#2ECC71', name: 'Green' }, { hex: '#9B59B6', name: 'Purple' },
  { hex: '#F1C40F', name: 'Yellow' }, { hex: '#E74C3C', name: 'Red' }
];

let activeColor = 0;
const palette = document.getElementById('color-palette');
colors.forEach((c, i) => {
  const btn = document.createElement('button');
  btn.className = `color-btn ${i === 0 ? 'active' : ''}`;
  btn.style.backgroundColor = c.hex;
  btn.title = c.name;
  btn.addEventListener('click', () => {
    document.querySelectorAll('.color-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    activeColor = i;
    playTone(400 + i * 50, 'triangle', 0.1, 0.1);
  });
  palette.appendChild(btn);
});

// Cellular Automata Sand Physics
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d', { willReadFrequently: true });
const W = 150, H = 300; // Resolution of simulation
canvas.width = W; canvas.height = H;

// Convert hex to rgb
const rgbColors = colors.map(c => {
  const m = c.hex.match(/\w\w/g).map(x => parseInt(x, 16));
  return { r: m[0], g: m[1], b: m[2], hex: c.hex };
});

let grid = new Int32Array(W * H).fill(-1); // -1 = empty, 0-7 = color index
let nextGrid = new Int32Array(W * H).fill(-1);

let isPouring = false;
let pourX = W / 2;
let gravityX = 0;
let particleCount = 0;

canvas.addEventListener('mousedown', e => { isPouring = true; updatePourPos(e); });
canvas.addEventListener('mousemove', e => { if (isPouring) updatePourPos(e); });
window.addEventListener('mouseup', () => isPouring = false);
canvas.addEventListener('touchstart', e => { isPouring = true; updatePourPos(e.touches[0]); });
canvas.addEventListener('touchmove', e => { if (isPouring) updatePourPos(e.touches[0]); });
window.addEventListener('touchend', () => isPouring = false);

function updatePourPos(e) {
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX || e.pageX) - rect.left;
  pourX = Math.floor((x / rect.width) * W);
}

function pour() {
  if (!isPouring) return;
  const radius = 3;
  let poured = false;
  for (let dx = -radius; dx <= radius; dx++) {
    for (let dy = 0; dy < 3; dy++) {
      if (Math.random() < 0.3) {
        const x = pourX + dx;
        const y = dy;
        if (x >= 0 && x < W && y >= 0 && y < H && grid[y * W + x] === -1) {
          grid[y * W + x] = activeColor;
          particleCount++;
          poured = true;
        }
      }
    }
  }
  if (poured) playPourSound();
}

function step() {
  nextGrid.set(grid);
  let changed = false;
  
  // Decide iteration direction based on gravity to avoid visual tearing
  const dxOrder = gravityX > 0 ? -1 : 1;
  const startX = dxOrder === 1 ? 0 : W - 1;
  const endX = dxOrder === 1 ? W : -1;

  for (let y = H - 2; y >= 0; y--) {
    for (let x = startX; x !== endX; x += dxOrder) {
      const idx = y * W + x;
      const v = grid[idx];
      if (v === -1) continue;
      
      const below = (y + 1) * W + x;
      const r = Math.random();
      
      // Gravity vector bias
      const dir1 = r < 0.5 ? 1 : -1;
      const dir2 = -dir1;
      
      const prefDx = gravityX < -0.2 ? -1 : (gravityX > 0.2 ? 1 : dir1);
      const altDx = gravityX < -0.2 ? 1 : (gravityX > 0.2 ? -1 : dir2);

      const bl = (y + 1) * W + x + prefDx;
      const br = (y + 1) * W + x + altDx;
      const l = y * W + x + prefDx;
      const r_side = y * W + x + altDx;

      if (grid[below] === -1) {
        nextGrid[idx] = -1; nextGrid[below] = v; changed = true;
      } else if (x + prefDx >= 0 && x + prefDx < W && grid[bl] === -1) {
        nextGrid[idx] = -1; nextGrid[bl] = v; changed = true;
      } else if (x + altDx >= 0 && x + altDx < W && grid[br] === -1) {
        nextGrid[idx] = -1; nextGrid[br] = v; changed = true;
      } else if (gravityX !== 0) {
        // Slide sideways if tilted and resting
        if (x + prefDx >= 0 && x + prefDx < W && grid[l] === -1 && Math.random() < Math.abs(gravityX)) {
           nextGrid[idx] = -1; nextGrid[l] = v; changed = true;
        }
      }
    }
  }
  
  if (changed) {
    grid.set(nextGrid);
  }
}

const imageData = ctx.createImageData(W, H);
const data = imageData.data;

function draw() {
  let layerCount = 0;
  let lastColor = -1;
  
  // Custom clear
  for (let i=0; i<data.length; i+=4) { data[i]=0; data[i+1]=0; data[i+2]=0; data[i+3]=0; }
  
  for (let i = 0; i < W * H; i++) {
    const v = grid[i];
    if (v !== -1) {
      const idx = i * 4;
      const c = rgbColors[v];
      
      // Slight noise for sand texture
      const noise = (Math.random() - 0.5) * 20;
      
      data[idx] = Math.min(255, Math.max(0, c.r + noise));
      data[idx+1] = Math.min(255, Math.max(0, c.g + noise));
      data[idx+2] = Math.min(255, Math.max(0, c.b + noise));
      data[idx+3] = 255;
      
      // Count layers roughly looking at center column
      if (i % W === W / 2) {
        if (v !== lastColor) { layerCount++; lastColor = v; }
      }
    }
  }
  ctx.putImageData(imageData, 0, 0);
  
  document.getElementById('stat-count').textContent = particleCount.toLocaleString();
  document.getElementById('stat-layers').textContent = layerCount;
}

function loop() {
  pour();
  step(); // Multiple steps per frame for faster settling
  step();
  draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// Tilt controls
const tiltIndicator = document.getElementById('tilt-indicator');
document.addEventListener('keydown', e => {
  if (e.key === 'ArrowLeft') { gravityX = -0.8; tiltIndicator.style.left = '20%'; playTone(300, 'sine', 0.1); }
  if (e.key === 'ArrowRight') { gravityX = 0.8; tiltIndicator.style.left = '80%'; playTone(300, 'sine', 0.1); }
});
document.addEventListener('keyup', e => {
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { gravityX = 0; tiltIndicator.style.left = '50%'; }
});

const tiltPad = document.getElementById('tilt-pad');
let isDraggingTilt = false;
tiltPad.addEventListener('mousedown', () => isDraggingTilt = true);
window.addEventListener('mouseup', () => { isDraggingTilt = false; gravityX = 0; tiltIndicator.style.left = '50%'; });
tiltPad.addEventListener('mousemove', e => {
  if (!isDraggingTilt) return;
  const rect = tiltPad.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const pct = Math.max(0, Math.min(1, x / rect.width));
  tiltIndicator.style.left = `${pct * 100}%`;
  gravityX = (pct - 0.5) * 2;
});

// Buttons
document.getElementById('btn-clear').addEventListener('click', () => {
  grid.fill(-1); nextGrid.fill(-1); particleCount = 0;
  playTone(200, 'sawtooth', 0.3, 0.1);
});

document.getElementById('btn-shake').addEventListener('click', () => {
  // Randomize all existing sand
  const sands = [];
  for (let i = 0; i < grid.length; i++) if (grid[i] !== -1) sands.push(grid[i]);
  grid.fill(-1);
  for (let i = 0; i < sands.length; i++) {
    const swap = Math.floor(Math.random() * sands.length);
    [sands[i], sands[swap]] = [sands[swap], sands[i]];
  }
  let p = 0;
  for (let y = H - 1; y >= 0; y--) {
    for (let x = 0; x < W; x++) {
      if (p < sands.length) { grid[y * W + x] = sands[p++]; }
    }
  }
  playTone(150, 'square', 0.5, 0.1);
  const c = document.querySelector('.bottle-container');
  c.animate([{transform: 'translate(-10px)'}, {transform: 'translate(10px)'}, {transform: 'translate(0)'}], {duration: 100, iterations: 3});
});

document.getElementById('btn-fill').addEventListener('click', () => {
  // Fill one full horizontal layer
  let filled = 0;
  for(let i=0; i<W*20; i++) {
    const x = Math.floor(Math.random() * W);
    if(grid[x] === -1) { grid[x] = activeColor; particleCount++; filled++; }
  }
  if(filled>0) playPourSound();
});

document.getElementById('btn-save').addEventListener('click', () => {
  // To save with bottle mask applied
  const finalCanvas = document.createElement('canvas');
  finalCanvas.width = canvas.width; finalCanvas.height = canvas.height;
  const fctx = finalCanvas.getContext('2d');
  
  // Draw mask
  const path = new Path2D("M120,0 L180,0 L180,50 C180,80 250,120 280,180 L280,550 C280,580 250,600 150,600 C50,600 20,580 20,550 L20,180 C50,120 120,80 120,50 Z");
  fctx.clip(path);
  fctx.drawImage(canvas, 0, 0);
  
  const a = document.createElement('a'); a.href = finalCanvas.toDataURL(); a.download = 'sand-art.png'; a.click();
  playTone(880, 'sine', 0.2);
});
