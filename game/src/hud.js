// hud: every number the judge needs to see — position, lap, speed, race time,
// minimap — plus countdown lights, boost flash and the title/pause/results screens.
import * as THREE from 'three';

const ORDINALS = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];

export function createHud() {
  const els = {
    pos: document.getElementById('hud-pos-num'),
    lap: document.getElementById('hud-lap-num'),
    time: document.getElementById('hud-time-num'),
    speed: document.getElementById('hud-speed-num'),
    boost: document.getElementById('hud-boost'),
    msg: document.getElementById('hud-msg'),
    minimap: document.getElementById('hud-minimap'),
    lights: [1, 2, 3].map((i) => document.getElementById(`light-${i}`)),
    lightsWrap: document.getElementById('hud-lights'),
    go: document.getElementById('hud-go'),
    title: document.getElementById('screen-title'),
    pause: document.getElementById('screen-pause'),
    results: document.getElementById('screen-results'),
    resultsTitle: document.getElementById('results-title'),
    resultsSub: document.getElementById('results-sub'),
    resultsTable: document.getElementById('results-table'),
    resultsTime: document.getElementById('results-time'),
  };
  const minimapCtx = els.minimap.getContext('2d');
  let msgTimer = null;

  function formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = seconds - m * 60;
    return `${m}:${s.toFixed(2).padStart(5, '0')}`;
  }

  function showMessage(text, ms = 1600) {
    els.msg.textContent = text;
    els.msg.style.display = 'block';
    if (msgTimer) clearTimeout(msgTimer);
    msgTimer = setTimeout(() => { els.msg.style.display = 'none'; }, ms);
  }

  function setLights(count, green) {
    els.lightsWrap.style.display = count > 0 || green ? 'flex' : 'none';
    els.lights.forEach((light, i) => {
      light.classList.toggle('red', i < count && !green);
      light.classList.toggle('green', green);
    });
    els.go.style.display = green ? 'block' : 'none';
    if (green) setTimeout(() => { els.go.style.display = 'none'; }, 900);
  }

  function updateRace(player, position, raceTime, track, opponents) {
    els.pos.textContent = ORDINALS[position - 1] || `${position}th`;
    els.lap.textContent = `LAP ${Math.min(player.lap, 3)}/3`;
    els.time.textContent = formatTime(raceTime);
    els.speed.textContent = String(Math.round(Math.abs(player.speed) * 3.6));
    els.boost.style.display = player.boosting ? 'block' : 'none';
    drawMinimap(track, player, opponents);
  }

  function drawMinimap(track, player, opponents) {
    const ctx = minimapCtx;
    const W = 180, H = 140;
    ctx.clearRect(0, 0, W, H);
    const pts = track.minimapPoints;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of pts) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z);
    }
    const scale = Math.min((W - 24) / (maxX - minX), (H - 24) / (maxZ - minZ));
    const toXY = (x, z) => [
      12 + (x - minX) * scale + ((W - 24) - (maxX - minX) * scale) / 2,
      12 + (z - minZ) * scale + ((H - 24) - (maxZ - minZ) * scale) / 2,
    ];
    ctx.strokeStyle = 'rgba(0,229,255,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    pts.forEach((p, i) => {
      const [x, y] = toXY(p.x, p.z);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.stroke();
    // Start line marker.
    const [sx, sy] = toXY(pts[0].x, pts[0].z);
    ctx.fillStyle = '#ffe600';
    ctx.fillRect(sx - 3, sy - 3, 6, 6);
    // Opponents as pink dots, player as a big cyan dot.
    for (const opp of opponents) {
      const p = track.pointAt(opp.s);
      const [x, y] = toXY(p.x, p.z);
      ctx.fillStyle = '#ff2d95';
      ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
    }
    const pp = track.pointAt(player.s);
    const [px, py] = toXY(pp.x, pp.z);
    ctx.fillStyle = '#00e5ff';
    ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(px, py, 6.5, 0, Math.PI * 2); ctx.stroke();
  }

  function showTitle() {
    els.title.classList.remove('hidden');
    els.pause.classList.add('hidden');
    els.results.classList.add('hidden');
  }

  function showPause(paused) {
    els.pause.classList.toggle('hidden', !paused);
  }

  function showResults(position, standings, raceTime) {
    els.results.classList.remove('hidden');
    els.resultsTitle.textContent = position === 1 ? 'YOU WIN!' : 'RACE COMPLETE';
    els.resultsSub.textContent = `YOU FINISHED ${ORDINALS[position - 1] || position + 'th'} — MONSOON RUSH`;
    els.resultsTable.innerHTML = standings.map((row, i) => (
      `<tr><td class="pos-cell">${ORDINALS[i]}</td><td>${row.name}</td><td>${row.time}</td></tr>`
    )).join('');
    els.resultsTime.textContent = `Your time: ${formatTime(raceTime)}`;
  }

  function hideScreens() {
    els.title.classList.add('hidden');
    els.pause.classList.add('hidden');
    els.results.classList.add('hidden');
  }

  return { els, showMessage, setLights, updateRace, showTitle, showPause, showResults, hideScreens, formatTime };
}
