(() => {
  const G1408 = (window.G1408 = window.G1408 || {});

  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  const overlay = document.getElementById('boot-overlay');
  const levelSelectOverlay = document.getElementById('level-select-overlay');
  const pauseOverlay = document.getElementById('pause-overlay');
  const victoryOverlay = document.getElementById('victory-overlay');
  const victoryTitle = document.getElementById('victory-title');
  const victoryDesc = document.getElementById('victory-desc');
  const failureOverlay = document.getElementById('failure-overlay');
  const btnLevelSelect = document.getElementById('btn-level-select');
  const btnLvl1 = document.getElementById('btn-lvl-1');
  const btnLvl2 = document.getElementById('btn-lvl-2');
  const btnLvl3 = document.getElementById('btn-lvl-3');
  const btnLvlBack = document.getElementById('btn-lvl-back');
  const btnResume = document.getElementById('btn-resume');
  const btnPauseRestart = document.getElementById('btn-pause-restart');
  const btnPauseMenu = document.getElementById('btn-pause-menu');
  const btnNextLevel = document.getElementById('btn-next-level');
  const btnVictoryRetry = document.getElementById('btn-victory-retry');
  const btnVictoryMenu = document.getElementById('btn-victory-menu');
  const btnRetryLevel = document.getElementById('btn-retry-level');
  const btnFailureMenu = document.getElementById('btn-failure-menu');
  const btnStart = document.getElementById('btn-start');
  const btnBreaker = document.getElementById('btn-breaker');
  const btnFlip = document.getElementById('btn-flip');
  const btnConnect = document.getElementById('btn-connect');
  const btnTrimDown = document.getElementById('btn-trim-down');
  const btnTrimUp = document.getElementById('btn-trim-up');
  const btnCoolant = document.getElementById('btn-coolant');
  const btnPause = document.getElementById('btn-pause');
  const btnReset = document.getElementById('btn-reset');

  const hudVoltage = document.getElementById('hud-voltage');
  const hudVoltageBar = document.getElementById('hud-voltage-bar');
  const hudFlow = document.getElementById('hud-flow');
  const hudRpm = document.getElementById('hud-rpm');
  const hudRpmBar = document.getElementById('hud-rpm-bar');
  const hudStability = document.getElementById('hud-stability');
  const hudStabilityBar = document.getElementById('hud-stability-bar');
  const hudBrush = document.getElementById('hud-brush');
  const hudLevel = document.getElementById('hud-level');
  const hudTimer = document.getElementById('hud-timer');
  const hudStatus = document.getElementById('hud-status');
  const hudUptime = document.getElementById('hud-uptime');
  const faultLogEl = document.getElementById('fault-log');

  let state = G1408.createGameState();
  let lastLogSignature = '';

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const displayW = Math.max(1, rect.width);
    const displayH = Math.max(1, rect.height);
    const vp = state.viewport;

    const scale = Math.min(displayW / vp.logicalWidth, displayH / vp.logicalHeight);
    vp.displayWidth = displayW;
    vp.displayHeight = displayH;
    vp.width = vp.logicalWidth;
    vp.height = vp.logicalHeight;
    vp.scale = scale;
    vp.offsetX = (displayW - vp.logicalWidth * scale) * 0.5;
    vp.offsetY = (displayH - vp.logicalHeight * scale) * 0.5;
    vp.dpr = dpr;

    canvas.width = Math.round(displayW * dpr);
    canvas.height = Math.round(displayH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function setValueClass(el, level) {
    el.classList.remove('ok', 'warn', 'crit');
    if (level) el.classList.add(level);
  }

  function syncHUD() {
    const el = state.electrical;
    hudVoltage.textContent = `${el.busVoltage.toFixed(1)} V`;
    const vPct = Math.max(0, Math.min(100, (el.busVoltage / 560) * 100));
    hudVoltageBar.style.width = `${vPct}%`;
    const vDev = Math.abs(el.busVoltage - el.nominalVoltage);
    const vLevel = !el.breakerClosed ? null : vDev > 45 ? 'crit' : vDev > 24 ? 'warn' : 'ok';
    setValueClass(hudVoltage, vLevel);
    hudVoltageBar.style.backgroundColor =
      vLevel === 'crit' ? '#ef4444' : vLevel === 'warn' ? '#f59e0b' : '#38bdf8';

    let flowText = 'STANDBY';
    let flowLevel = null;
    if (el.breakerClosed) {
      if (!el.brushesConnected) {
        flowText = 'DISC / 0A';
        flowLevel = 'warn';
      } else if (el.commutationSynced && el.circuitComplete) {
        flowText = 'DC SYNC';
        flowLevel = 'ok';
      } else {
        flowText = 'REVERSE';
        flowLevel = 'crit';
      }
    }
    hudFlow.textContent = flowText;
    setValueClass(hudFlow, flowLevel);

    hudRpm.textContent = `${Math.round(el.commutatorRpm)} RPM`;
    const rpmPct = Math.max(0, Math.min(100, (el.commutatorRpm / el.targetRpm) * 100));
    hudRpmBar.style.width = `${rpmPct}%`;

    const stabPct = Math.round(el.stability * 100);
    hudStability.textContent = `${stabPct}%`;
    hudStabilityBar.style.width = `${stabPct}%`;
    const stabLevel = stabPct < 35 ? 'crit' : stabPct < 65 ? 'warn' : 'ok';
    setValueClass(hudStability, stabLevel);
    hudStabilityBar.style.backgroundColor =
      stabLevel === 'crit' ? '#ef4444' : stabLevel === 'warn' ? '#f59e0b' : '#22c55e';

    hudBrush.textContent = `${el.brushPosition} / ${el.brushesConnected ? 'CONN' : 'DISC'}`;
    setValueClass(hudBrush, !el.brushesConnected ? 'crit' : el.commutationSynced ? 'ok' : 'warn');

    hudLevel.textContent = `LVL ${String(state.level || 1).padStart(2, '0')}`;

    const tStr = G1408.formatTime(state.time.simTime).replace('T+', '');
    const targetStr = G1408.formatTime(state.targetSurvivalSec || 30).replace('T+', '');
    hudTimer.textContent = `${tStr} / ${targetStr}`;
    hudUptime.textContent = `T+${tStr}`;

    let statusText = state.mode;
    if (state.mode === 'PLAYING') {
      statusText = el.breakerClosed ? 'ENERGIZED' : 'ISOLATED';
    }
    hudStatus.textContent = statusText;
    setValueClass(
      hudStatus,
      state.mode === 'TRIPPED' ? 'crit' : state.mode === 'PAUSED' ? 'warn' : el.breakerClosed ? 'ok' : null
    );

    btnBreaker.textContent = `BREAKER: ${el.breakerClosed ? 'CLOSED' : 'OPEN'} [SPACE]`;
    btnBreaker.classList.toggle('active', el.breakerClosed);
    btnBreaker.classList.toggle('hazard', state.mode === 'TRIPPED');
    btnFlip.textContent = `BRUSH: POS ${el.brushPosition} [F]`;
    btnFlip.classList.toggle('active', el.breakerClosed && el.commutationSynced);
    btnFlip.classList.toggle('hazard', el.breakerClosed && el.brushesConnected && !el.commutationSynced);
    btnConnect.textContent = `CONTACTS: ${el.brushesConnected ? 'CONN' : 'DISC'} [C]`;
    btnConnect.classList.toggle('active', el.brushesConnected);
    btnConnect.classList.toggle('hazard', !el.brushesConnected);
    btnCoolant.textContent =
      el.coolantCooldown > 0
        ? `COOLANT (${el.coolantCooldown.toFixed(1)}s)`
        : 'PURGE COOLANT [V]';
    btnPause.textContent = state.mode === 'PAUSED' ? 'RESUME [P]' : 'PAUSE [P]';

    overlay.classList.toggle('hidden', state.mode !== 'BOOT');
    levelSelectOverlay.classList.toggle('hidden', state.mode !== 'LEVEL_SELECT');
    pauseOverlay.classList.toggle('hidden', state.mode !== 'PAUSED');
    victoryOverlay.classList.toggle('hidden', state.mode !== 'VICTORY');
    failureOverlay.classList.toggle('hidden', state.mode !== 'FAILED');
    if (state.mode === 'VICTORY') {
      const curLvl = state.level || 1;
      const isFinal = curLvl >= 3;
      const nextLvl = curLvl + 1;
      victoryTitle.textContent = isFinal ? 'SECTOR G1408 SECURED' : `LEVEL ${String(curLvl).padStart(2, '0')} CLEARED`;
      victoryDesc.textContent = isFinal
        ? 'All levels completed! You mastered the cobalt-alloy commutator under extreme deep-crust hazards.'
        : `Uninterrupted direct current maintained for ${state.targetSurvivalSec || 30}s. Ready to advance to Level ${String(nextLvl).padStart(2, '0')}.`;
      btnNextLevel.classList.toggle('hidden', isFinal);
      btnNextLevel.textContent = `ADVANCE TO LEVEL ${String(nextLvl).padStart(2, '0')}`;
    }

    const logSig = state.faultLog.map((e) => `${e.t.toFixed(1)}:${e.text}`).join('|');
    if (logSig !== lastLogSignature) {
      lastLogSignature = logSig;
      faultLogEl.innerHTML = '';
      for (const entry of state.faultLog) {
        const li = document.createElement('li');
        li.className = entry.level;
        li.textContent = `[${G1408.formatTime(entry.t)}] ${entry.text}`;
        faultLogEl.appendChild(li);
      }
    }
  }

  function hitTestNode(clientX, clientY) {
    const bounds = canvas.getBoundingClientRect();
    const vp = state.viewport;
    const x = (clientX - bounds.left - vp.offsetX) / vp.scale;
    const y = (clientY - bounds.top - vp.offsetY) / vp.scale;
    if (x < 0 || x > vp.logicalWidth || y < 0 || y > vp.logicalHeight) return null;
    for (const node of state.nodes) {
      const r = G1408.getNodeRect(state, node);
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        return node;
      }
    }
    return null;
  }

  function togglePause() {
    if (state.mode === 'PLAYING') {
      state.mode = 'PAUSED';
      G1408.pushLog(state, 'warn', 'Simulation paused.');
    } else if (state.mode === 'PAUSED') {
      state.mode = 'PLAYING';
      G1408.pushLog(state, 'info', 'Simulation resumed.');
    }
  }

  function handleReset() {
    state = G1408.resetState(state);
    lastLogSignature = '';
  }

  function flipSelectedSwitch() {
    const idx = state.ui.selectedSwitchIndex;
    if (idx === 0) {
      G1408.flipBrushes(state);
    } else if (idx === 1) {
      G1408.toggleBrushesConnected(state);
    } else {
      const node = state.nodes[idx - 2];
      if (node) G1408.toggleNode(state, node.id);
    }
  }

  function bindEvents() {
    window.addEventListener('resize', resizeCanvas);

    btnStart.addEventListener('click', () => {
      state = G1408.startLevel(state, 1);
      lastLogSignature = '';
    });
    btnLevelSelect.addEventListener('click', () => {
      state.mode = 'LEVEL_SELECT';
    });
    btnLvl1.addEventListener('click', () => {
      state = G1408.startLevel(state, 1);
      lastLogSignature = '';
    });
    btnLvl2.addEventListener('click', () => {
      state = G1408.startLevel(state, 2);
      lastLogSignature = '';
    });
    btnLvl3.addEventListener('click', () => {
      state = G1408.startLevel(state, 3);
      lastLogSignature = '';
    });
    btnLvlBack.addEventListener('click', () => {
      state.mode = 'BOOT';
    });
    btnResume.addEventListener('click', togglePause);
    btnPauseRestart.addEventListener('click', handleReset);
    const goMainMenu = () => {
      state = G1408.createGameState();
      lastLogSignature = '';
    };
    btnPauseMenu.addEventListener('click', goMainMenu);
    btnVictoryMenu.addEventListener('click', goMainMenu);
    btnFailureMenu.addEventListener('click', goMainMenu);
    btnNextLevel.addEventListener('click', () => {
      state = G1408.startLevel(state, (state.level || 1) + 1);
      lastLogSignature = '';
    });
    btnVictoryRetry.addEventListener('click', handleReset);
    btnRetryLevel.addEventListener('click', handleReset);
    btnBreaker.addEventListener('click', () => G1408.toggleBreaker(state));
    btnFlip.addEventListener('click', () => {
      state.ui.selectedSwitchIndex = 0;
      G1408.flipBrushes(state);
    });
    btnConnect.addEventListener('click', () => {
      state.ui.selectedSwitchIndex = 1;
      G1408.toggleBrushesConnected(state);
    });
    btnTrimDown.addEventListener('click', () => G1408.adjustTrim(state, -5));
    btnTrimUp.addEventListener('click', () => G1408.adjustTrim(state, 5));
    btnCoolant.addEventListener('click', () => G1408.purgeCoolant(state));
    btnPause.addEventListener('click', togglePause);
    btnReset.addEventListener('click', handleReset);

    canvas.addEventListener('mousemove', (e) => {
      const hit = hitTestNode(e.clientX, e.clientY);
      state.ui.hoveredNodeId = hit ? hit.id : null;
    });

    canvas.addEventListener('click', (e) => {
      if (G1408.audio) G1408.audio.unlock();
      if (state.mode === 'BOOT') return;
      const hit = hitTestNode(e.clientX, e.clientY);
      if (hit) {
        const nodeIdx = state.nodes.findIndex((n) => n.id === hit.id);
        if (nodeIdx >= 0) state.ui.selectedSwitchIndex = nodeIdx + 2;
        G1408.toggleNode(state, hit.id);
        return;
      }
      // Check click on central cobalt commutator or brush contacts
      const bounds = canvas.getBoundingClientRect();
      const vp = state.viewport;
      const lx = (e.clientX - bounds.left - vp.offsetX) / vp.scale;
      const ly = (e.clientY - bounds.top - vp.offsetY) / vp.scale;
      const cx = vp.logicalWidth * 0.5;
      const cy = vp.logicalHeight * 0.48;
      const baseR = Math.min(vp.logicalWidth, vp.logicalHeight) * 0.145;
      const inBrushY = Math.abs(ly - cy) <= 44;
      const inLeftBrushX = lx >= cx - baseR - 58 && lx <= cx - baseR + 2;
      const inRightBrushX = lx >= cx + baseR - 2 && lx <= cx + baseR + 58;
      if (inBrushY && (inLeftBrushX || inRightBrushX)) {
        state.ui.selectedSwitchIndex = 1;
        G1408.toggleBrushesConnected(state);
        return;
      }
      if (Math.hypot(lx - cx, ly - cy) <= baseR + 10) {
        state.ui.selectedSwitchIndex = 0;
        G1408.flipBrushes(state);
        return;
      }
      // Fallback: clicking empty canvas flips the currently selected switch
      flipSelectedSwitch();
    });

    const totalSwitches = () => 2 + state.nodes.length;

    window.addEventListener('keydown', (e) => {
      if (e.repeat) return; // Prevent accidental multiple inputs from held keys
      if (G1408.audio) G1408.audio.unlock();
      if (e.code === 'Enter') {
        e.preventDefault();
        if (state.mode === 'BOOT' || state.mode === 'TRIPPED') {
          G1408.toggleBreaker(state);
        } else if (state.mode === 'PAUSED') {
          togglePause();
        } else {
          flipSelectedSwitch();
        }
      } else if (e.code === 'Escape') {
        e.preventDefault();
        togglePause();
      } else if (e.code === 'Space') {
        e.preventDefault();
        if (state.mode === 'BOOT') {
          G1408.toggleBreaker(state);
        } else {
          flipSelectedSwitch();
        }
      } else if (e.code === 'ArrowRight' || e.code === 'ArrowDown') {
        e.preventDefault();
        state.ui.selectedSwitchIndex = (state.ui.selectedSwitchIndex + 1) % totalSwitches();
      } else if (e.code === 'ArrowLeft' || e.code === 'ArrowUp') {
        e.preventDefault();
        state.ui.selectedSwitchIndex = (state.ui.selectedSwitchIndex - 1 + totalSwitches()) % totalSwitches();
      } else if (e.key === 'f' || e.key === 'F') {
        state.ui.selectedSwitchIndex = 0;
        G1408.flipBrushes(state);
      } else if (e.key === 'c' || e.key === 'C') {
        state.ui.selectedSwitchIndex = 1;
        G1408.toggleBrushesConnected(state);
      } else if (e.key === 'q' || e.key === 'Q') {
        G1408.adjustTrim(state, -5);
      } else if (e.key === 'e' || e.key === 'E') {
        G1408.adjustTrim(state, 5);
      } else if (e.key === 'v' || e.key === 'V') {
        G1408.purgeCoolant(state);
      } else if (e.key === 'p' || e.key === 'P') {
        togglePause();
      } else if (e.key === 'r' || e.key === 'R') {
        handleReset();
      } else if (e.key >= '1' && e.key <= '5') {
        const idx = Number(e.key) - 1;
        if (state.nodes[idx]) {
          state.ui.selectedSwitchIndex = idx + 2;
          G1408.toggleNode(state, state.nodes[idx].id);
        }
      }
    });
  }

  function loop(nowMs) {
    if (!state.time.lastFrameMs) state.time.lastFrameMs = nowMs;
    const rawDt = Math.min(0.1, (nowMs - state.time.lastFrameMs) / 1000);
    state.time.lastFrameMs = nowMs;

    state.time.accumulator += rawDt;
    while (state.time.accumulator >= state.time.fixedStep) {
      G1408.stepSimulation(state, state.time.fixedStep);
      state.time.accumulator -= state.time.fixedStep;
    }

    G1408.renderFrame(ctx, state);
    if (G1408.audio) G1408.audio.updateContinuous(state);
    syncHUD();
    requestAnimationFrame(loop);
  }

  resizeCanvas();
  bindEvents();
  syncHUD();
  requestAnimationFrame(loop);
})();
