(() => {
  const G1408 = (window.G1408 = window.G1408 || {});

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function spawnSparkBurst(state, count, intensity) {
    const sparks = state.particles.sparks;
    for (let i = 0; i < count; i++) {
      if (sparks.length > 90) sparks.shift();
      const angle = Math.random() * Math.PI * 2;
      const speed = (60 + Math.random() * 190) * (0.6 + intensity * 0.8);
      sparks.push({
        x: Math.cos(angle) * 28,
        y: Math.sin(angle) * 28,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 30,
        life: 0.2 + Math.random() * 0.45,
        maxLife: 0.65,
        color: Math.random() > 0.35 ? '#38bdf8' : '#f59e0b',
      });
    }
  }

  function tripBreaker(state, reason) {
    if (!state.electrical.breakerClosed && state.mode === 'TRIPPED') return;
    state.electrical.breakerClosed = false;
    state.electrical.tripReason = reason;
    state.mode = 'TRIPPED';
    state.ui.flashAlpha = 0.85;
    state.ui.shakeMagnitude = 12;
    spawnSparkBurst(state, 28, 1.4);
    G1408.pushLog(state, 'crit', `TRIP: ${reason}`);
  }

  function toggleBreaker(state) {
    if (state.mode === 'BOOT') {
      state.mode = 'PLAYING';
      state.electrical.breakerClosed = true;
      state.electrical.tripReason = '';
      G1408.pushLog(state, 'info', 'Main breaker closed. Bus energized.');
      return;
    }

    if (state.mode === 'TRIPPED') {
      if (state.electrical.coreTempC > 92) {
        G1408.pushLog(state, 'warn', 'Core too hot (>92°C) to re-close breaker. Purge coolant!');
        return;
      }
      state.mode = 'PLAYING';
      state.electrical.breakerClosed = true;
      state.electrical.tripReason = '';
      state.electrical.arcRisk = Math.min(state.electrical.arcRisk, 0.35);
      G1408.pushLog(state, 'info', 'Breaker re-closed after fault clear.');
      return;
    }

    state.electrical.breakerClosed = !state.electrical.breakerClosed;
    G1408.pushLog(
      state,
      state.electrical.breakerClosed ? 'info' : 'warn',
      state.electrical.breakerClosed ? 'Main breaker closed.' : 'Main breaker opened manually.'
    );
  }

  function isSwitchLocked(state, switchId) {
    const emp = state.environment.emp;
    return Boolean(emp && emp.lockedSwitchId === switchId && emp.lockRemainingSec > 0);
  }

  function toggleNode(state, nodeId) {
    if (isSwitchLocked(state, nodeId)) {
      G1408.pushLog(state, 'warn', `EMP LOCKED: ${nodeId.toUpperCase()} (${state.environment.emp.lockRemainingSec.toFixed(1)}s).`);
      return;
    }
    const node = state.nodes.find((n) => n.id === nodeId);
    if (!node) return;
    if (state.environment.emp) state.environment.emp.lastUsedSwitchId = nodeId;
    node.enabled = !node.enabled;
    node.status = node.enabled ? (state.electrical.breakerClosed ? 'NOMINAL' : 'ARMED') : 'OFFLINE';
    if (G1408.audio) G1408.audio.playSwitchFlip();
    G1408.pushLog(
      state,
      'info',
      `${node.name} ${node.enabled ? 'ONLINE' : 'ISOLATED'}.`
    );
  }

  function adjustTrim(state, deltaV) {
    const next = clamp(state.electrical.voltageTrim + deltaV, -40, 40);
    if (next !== state.electrical.voltageTrim) {
      state.electrical.voltageTrim = next;
      G1408.pushLog(state, 'info', `Voltage trim set to ${next >= 0 ? '+' : ''}${next} V.`);
    }
  }

  function toggleBrushesConnected(state) {
    if (isSwitchLocked(state, 'brush-conn')) {
      G1408.pushLog(state, 'warn', `EMP LOCKED: BRUSH CONTACTS (${state.environment.emp.lockRemainingSec.toFixed(1)}s).`);
      return;
    }
    const el = state.electrical;
    el.brushesConnected = !el.brushesConnected;
    if (G1408.audio) G1408.audio.playSwitchFlip();
    if (state.environment.emp) state.environment.emp.lastUsedSwitchId = 'brush-conn';
    if (state.ui.tutorial) state.ui.tutorial.didToggleConnect = true;
    if (!el.brushesConnected) {
      el.commutationSynced = false;
      G1408.pushLog(state, 'warn', 'Brush contacts DISCONNECTED (retracted from ring).');
    } else {
      const matched = el.brushPosition === el.rotorPolarity;
      if (el.breakerClosed) {
        spawnSparkBurst(state, matched ? 4 : 12, matched ? 0.35 : 0.9);
      }
      G1408.pushLog(
        state,
        matched ? 'info' : 'warn',
        `Brush contacts CONNECTED (${matched ? 'DC SYNC' : 'PHASE MISMATCH'}).`
      );
    }
  }

  function flipBrushes(state) {
    if (isSwitchLocked(state, 'brush-pos')) {
      G1408.pushLog(state, 'warn', `EMP LOCKED: ROTOR BRUSHES (${state.environment.emp.lockRemainingSec.toFixed(1)}s).`);
      return;
    }
    const el = state.electrical;
    el.brushPosition = el.brushPosition === 'A' ? 'B' : 'A';
    el.lastFlipTime = state.time.simTime;
    if (G1408.audio) G1408.audio.playSwitchFlip();
    if (state.environment.emp) state.environment.emp.lastUsedSwitchId = 'brush-pos';
    if (state.ui.tutorial) state.ui.tutorial.didFlip = true;
    const matched = el.brushPosition === el.rotorPolarity;
    if (el.breakerClosed) {
      spawnSparkBurst(state, matched ? 4 : 10, matched ? 0.35 : 0.85);
    }
    G1408.pushLog(
      state,
      matched ? 'info' : 'warn',
      `Brushes flipped to POS ${el.brushPosition} (${matched ? 'DC SYNC' : 'PHASE MISMATCH'}).`
    );
  }

  function purgeCoolant(state) {
    if (state.electrical.coolantCooldown > 0) {
      G1408.pushLog(state, 'warn', `Coolant recharging (${state.electrical.coolantCooldown.toFixed(1)}s).`);
      return;
    }
    state.electrical.coreTempC = Math.max(state.environment.ambientTempC, state.electrical.coreTempC - 16);
    state.electrical.arcRisk = Math.max(0, state.electrical.arcRisk - 0.18);
    state.electrical.coolantCooldown = 6.0;
    state.ui.flashAlpha = 0.25;
    G1408.pushLog(state, 'info', 'Cryo-coolant purge vented commutator housing.');
  }

  function updateParticles(state, dt) {
    const dust = state.particles.dust;
    for (let i = 0; i < dust.length; i++) {
      const p = dust[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.x < 0) p.x += 1;
      if (p.x > 1) p.x -= 1;
      if (p.y > 1) p.y -= 1;
    }

    const sparks = state.particles.sparks;
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life -= dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 320 * dt;
      if (s.life <= 0) {
        sparks.splice(i, 1);
      }
    }
  }

  function stepSimulation(state, dt) {
    state.ui.flashAlpha = Math.max(0, state.ui.flashAlpha - dt * 2.1);
    state.ui.shakeMagnitude = Math.max(0, state.ui.shakeMagnitude - dt * 24);
    updateParticles(state, dt);

    if (state.mode === 'PAUSED' || state.mode === 'BOOT' || state.mode === 'LEVEL_SELECT' || state.mode === 'VICTORY' || state.mode === 'FAILED') {
      // Gentle idle animation during menu screens.
      if (state.mode === 'BOOT' || state.mode === 'LEVEL_SELECT') {
        state.electrical.rotorAngleRad += dt * 1.4;
      }
      return;
    }

    state.time.simTime += dt;
    const el = state.electrical;
    const env = state.environment;

    if (el.coolantCooldown > 0) {
      el.coolantCooldown = Math.max(0, el.coolantCooldown - dt);
    }

    // Periodic EMP events (Level 2+)
    if (env.empInterferenceEnabled && env.emp) {
      const emp = env.emp;
      if (emp.lockRemainingSec > 0) {
        emp.lockRemainingSec = Math.max(0, emp.lockRemainingSec - dt);
        if (emp.lockRemainingSec === 0) {
          emp.lockedSwitchId = null;
        }
      }
      if (emp.activeSec > 0) {
        emp.activeSec = Math.max(0, emp.activeSec - dt);
      }
      emp.timerSec -= dt;
      if (emp.timerSec <= 0) {
        emp.activeSec = 1.6;
        emp.timerSec = (state.level || 1) >= 3 ? (10.0 + Math.random() * 4.0) : (14.0 + Math.random() * 5.0);
        emp.lockedSwitchId = emp.lastUsedSwitchId || 'brush-pos';
        emp.lockRemainingSec = 4.5;
        state.ui.flashAlpha = 0.65;
        state.ui.shakeMagnitude = 8;
        spawnSparkBurst(state, 18, 1.1);
        if (G1408.audio) G1408.audio.playEMP();
        G1408.pushLog(
          state,
          'crit',
          `EMP SURGE! ${emp.lockedSwitchId.toUpperCase()} locked for ${emp.lockRemainingSec.toFixed(1)}s.`
        );
      }
    }

    // Level 1 disables magnetic ore tremors and EMP interference
    let seismicSpike = 0;
    if (env.magneticTremorsEnabled) {
      env.seismicPhase += dt * 0.42;
      env.seismicActivity = 0.14 + 0.12 * Math.sin(env.seismicPhase) + 0.06 * Math.sin(env.seismicPhase * 2.7);
      seismicSpike = Math.sin(env.seismicPhase * 3.1) > 0.94 ? 0.25 : 0;

      // Moving magnetic ore tremors along designated paths
      if (env.tremors) {
        env.tremors.nextSpawnSec -= dt;
        if (env.tremors.nextSpawnSec <= 0) {
          env.tremors.nextSpawnSec = (state.level || 1) >= 3 ? (6.5 + Math.random() * 3.0) : (9.0 + Math.random() * 4.5);
          const lanes = [0.28, 0.48, 0.68];
          const laneY = lanes[Math.floor(Math.random() * lanes.length)] * state.viewport.logicalHeight;
          const fromLeft = Math.random() > 0.5;
          env.tremors.active.push({
            y: laneY,
            startX: fromLeft ? 90 : state.viewport.logicalWidth - 90,
            endX: fromLeft ? state.viewport.logicalWidth - 90 : 90,
            x: fromLeft ? 90 : state.viewport.logicalWidth - 90,
            vx: fromLeft ? 290 : -290,
            radius: 75,
            warningSec: 2.5,
            active: false,
          });
          G1408.pushLog(state, 'warn', 'SEISMIC: Magnetic ore tremor incoming!');
        }

        const cx = state.viewport.logicalWidth * 0.5;
        const cy = state.viewport.logicalHeight * 0.48;
        for (let i = env.tremors.active.length - 1; i >= 0; i--) {
          const tr = env.tremors.active[i];
          if (tr.warningSec > 0) {
            tr.warningSec = Math.max(0, tr.warningSec - dt);
            if (tr.warningSec === 0) {
              tr.active = true;
              if (G1408.audio) G1408.audio.playTremor();
            }
            continue;
          }
          tr.x += tr.vx * dt;
          // Collision with central commutator
          if (Math.hypot(tr.x - cx, tr.y - cy) < tr.radius + 75) {
            seismicSpike = Math.max(seismicSpike, 0.28);
            state.electrical.stability = clamp(state.electrical.stability - dt * 0.06, 0.05, 1);
            state.ui.shakeMagnitude = Math.max(state.ui.shakeMagnitude, 3.0);
            if (Math.random() < dt * 7) spawnSparkBurst(state, 2, 0.65);
          }
          // Collision with substation nodes
          for (const node of state.nodes) {
            const nx = node.nx * state.viewport.logicalWidth;
            const ny = node.ny * state.viewport.logicalHeight;
            if (Math.hypot(tr.x - nx, tr.y - ny) < tr.radius + 52) {
              node.interferenceSec = 1.1;
              state.electrical.stability = clamp(state.electrical.stability - dt * 0.04, 0.05, 1);
            }
          }
          // Remove once it finishes crossing the designated path
          if ((tr.vx > 0 && tr.x >= tr.endX) || (tr.vx < 0 && tr.x <= tr.endX)) {
            env.tremors.active.splice(i, 1);
          }
        }
      }
    } else {
      env.seismicActivity = 0;
      seismicSpike = 0;
    }

    let totalLoad = 0;
    let netHeatRate = 0;
    for (const node of state.nodes) {
      if (node.enabled) {
        const fluctuation = 1 + Math.sin(state.time.simTime * 1.8 + node.baseLoadKW) * 0.06 + seismicSpike * 0.22;
        node.loadKW = node.baseLoadKW * fluctuation;
        totalLoad += node.loadKW;
        netHeatRate += node.heatFactor;
      } else {
        node.loadKW = 0;
      }
    }

    el.totalLoadKW = el.breakerClosed ? totalLoad : 0;
    const loadRatio = el.totalLoadKW / el.generatorCapKW;

    if (el.breakerClosed) {
      // Hard-difficulty voltage sag + seismic ripple
      const sag = Math.pow(Math.max(0, loadRatio), 1.4) * 58;
      const ripple = Math.sin(state.time.simTime * 7.5) * (2.2 + env.seismicActivity * 14);
      const targetV = el.nominalVoltage + el.voltageTrim - sag + ripple;
      el.busVoltage += (targetV - el.busVoltage) * Math.min(1, dt * 6.5);

      // Frequency drops under heavy load, surges under light load
      const targetFreq = el.nominalFreqHz + (0.65 - loadRatio) * 3.4 + (el.voltageTrim * 0.025) - seismicSpike * 1.8;
      el.frequencyHz += (targetFreq - el.frequencyHz) * Math.min(1, dt * 4.5);

      // Commutator rotor RPM tracks frequency
      const targetRpm = (el.frequencyHz / el.nominalFreqHz) * el.targetRpm;
      el.commutatorRpm += (targetRpm - el.commutatorRpm) * Math.min(1, dt * 3.2);
      // Half-revolution polarity alternation (Level 1 forgiving, Level 2+ faster & more demanding)
      const lvl = state.level || 1;
      const speedMult = lvl >= 3 ? 1.75 : lvl >= 2 ? 1.45 : 0.85;
      const deltaAngle = (el.commutatorRpm / 60) * Math.PI * 2 * dt * 0.032 * speedMult;
      el.rotorAngleRad += deltaAngle;
      el.innerRotorAngleRad -= deltaAngle * 1.45;
      el.phaseAngleRad += el.frequencyHz * Math.PI * 2 * dt;

      const normAngle = ((el.rotorAngleRad % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      el.rotorAngleDeg = Math.round((normAngle * 180) / Math.PI) % 360;
      el.rotorPolarity = normAngle < Math.PI ? 'A' : 'B';
      // Continuous angular alignment: peaks at 90° / 270°, dips near the 0° / 180° split line
      const angularQuality = Math.abs(Math.sin(normAngle));
      el.contactAlignment = el.brushesConnected
        ? (el.brushPosition === el.rotorPolarity ? angularQuality : -angularQuality * 0.5)
        : 0;
      el.commutationSynced = el.brushesConnected && el.brushPosition === el.rotorPolarity && angularQuality > 0.14;

      if (!el.brushesConnected) {
        el.syncStreakSec = 0;
        el.dcFlow = clamp(el.dcFlow - dt * 1.4, 0, 1);
      } else if (el.commutationSynced) {
        el.syncStreakSec += dt;
        el.dcFlow = clamp(el.dcFlow + dt * 0.85, 0, 1);
      } else {
        el.syncStreakSec = 0;
        el.dcFlow = clamp(el.dcFlow - dt * 0.55, 0, 1);
      }

      const rectifiedVoltageFactor = el.brushesConnected ? (0.42 + el.dcFlow * 0.58) : 0.0;
      el.circuitComplete = el.breakerClosed && el.brushesConnected && el.dcFlow > 0.08;
      el.dcCurrentA = el.circuitComplete
        ? ((el.totalLoadKW * 1000) / Math.max(120, el.busVoltage)) * (el.commutationSynced ? 1 : -0.45)
        : 0;

      // Thermal simulation
      const ambientCooling = (el.coreTempC - env.ambientTempC) * 0.055;
      const mismatchHeat = !el.brushesConnected ? -1.2 : el.commutationSynced ? 0 : 4.2;
      const ohmicHeating = el.brushesConnected
        ? (Math.pow(loadRatio, 1.8) * 6.4) + Math.max(0, netHeatRate) * 1.15 + mismatchHeat
        : Math.max(0, netHeatRate) * 0.4;
      const activeCooling = netHeatRate < 0 ? Math.abs(netHeatRate) * 2.1 : 0;
      el.coreTempC = Math.max(env.ambientTempC, el.coreTempC + (ohmicHeating - ambientCooling - activeCooling) * dt);

      // Brush wear & arc risk
      el.brushWear = el.brushesConnected
        ? clamp(el.brushWear + (0.002 + loadRatio * 0.008 + (el.commutationSynced ? 0 : 0.015)) * dt, 0, 1)
        : el.brushWear;
      const voltageError = el.brushesConnected
        ? Math.abs(el.busVoltage * rectifiedVoltageFactor - el.nominalVoltage) / 60
        : 0;
      const tempStress = clamp((el.coreTempC - 75) / 45, 0, 1);
      const targetArc = el.brushesConnected
        ? clamp(voltageError * 0.35 + tempStress * 0.4 + el.brushWear * 0.25 + seismicSpike + (el.commutationSynced ? 0 : 0.38), 0, 1)
        : clamp(tempStress * 0.2, 0, 1);
      el.arcRisk += (targetArc - el.arcRisk) * Math.min(1, dt * 2.5);

      const sparkChance = (state.level || 1) >= 2 ? 0.14 + el.arcRisk * 0.65 : 0.05 + el.arcRisk * 0.45;
      if (Math.random() < sparkChance) {
        spawnSparkBurst(state, 1 + Math.floor(el.arcRisk * 5), el.arcRisk);
        if (G1408.audio && Math.random() < 0.25) G1408.audio.playSpark();
      }

      // Update per-node status, voltage, and current
      for (const node of state.nodes) {
        if (node.interferenceSec > 0) {
          node.interferenceSec = Math.max(0, node.interferenceSec - dt);
        }
        if (!node.enabled) {
          node.status = 'OFFLINE';
          node.voltageV = 0;
          node.currentA = 0;
        } else if (!el.circuitComplete) {
          node.status = 'OPEN CKT';
          node.voltageV = 0;
          node.currentA = 0;
        } else {
          node.voltageV = Math.max(0, el.busVoltage * rectifiedVoltageFactor);
          node.currentA = (node.loadKW * 1000) / Math.max(120, node.voltageV);
          if (node.interferenceSec > 0) {
            node.status = 'INTERFERENCE';
          } else if (loadRatio > 0.96 || el.coreTempC > 100) {
            node.status = 'OVERLOAD';
          } else if (loadRatio > 0.82 || el.arcRisk > 0.6) {
            node.status = 'STRESSED';
          } else {
            node.status = 'NOMINAL';
          }
        }
      }

      // Primary objective: uninterrupted DC flow maintains stability; interruptions drain it
      // Balanced independently per level for progressive difficulty
      const recoverRate = lvl >= 2 ? 0.075 : 0.12;
      const discDrain = lvl >= 2 ? 0.16 : 0.09;
      const revDrain = lvl >= 2 ? 0.22 : 0.12;
      if (el.circuitComplete && el.commutationSynced) {
        el.stability = clamp(el.stability + dt * recoverRate, 0, 1);
      } else if (!el.brushesConnected) {
        el.stability = clamp(el.stability - dt * discDrain, 0, 1);
      } else {
        el.stability = clamp(el.stability - dt * revDrain, 0, 1);
      }

      // Hard-difficulty trip protections
      if (el.stability <= 0) {
        el.breakerClosed = false;
        el.circuitComplete = false;
        el.tripReason = 'DC STABILITY COLLAPSE';
        state.mode = 'FAILED';
        state.ui.flashAlpha = 0.85;
        state.ui.shakeMagnitude = 12;
        if (G1408.audio) G1408.audio.playFailure();
        G1408.pushLog(state, 'crit', 'FAILURE: Circuit stability reached 0%.');
        return;
      } else if (state.time.simTime >= (state.targetSurvivalSec || 30) && el.circuitComplete) {
        state.mode = 'VICTORY';
        state.ui.flashAlpha = 0.45;
        if (G1408.audio) G1408.audio.playVictory();
        G1408.pushLog(state, 'info', `LVL 0${state.level} COMPLETE! Uninterrupted DC maintained.`);
        return;
      } else if (el.coreTempC >= el.thermalLimitC) {
        tripBreaker(state, `THERMAL RUNAWAY (${el.coreTempC.toFixed(1)}°C)`);
      } else if (el.busVoltage < 405) {
        tripBreaker(state, `UNDERVOLTAGE (${el.busVoltage.toFixed(1)}V)`);
      } else if (el.busVoltage > 542) {
        tripBreaker(state, `OVERVOLTAGE (${el.busVoltage.toFixed(1)}V)`);
      } else if (el.frequencyHz < 56.2 || el.frequencyHz > 63.8) {
        tripBreaker(state, `FREQ DRIFT (${el.frequencyHz.toFixed(2)}Hz)`);
      } else if (el.arcRisk > 0.94 && Math.random() < dt * 1.4) {
        tripBreaker(state, 'COMMUTATOR ARC FLASHOVER');
      }
    } else {
      // Powered down coasting
      el.breakerClosed = false;
      el.circuitComplete = false;
      el.busVoltage += (0 - el.busVoltage) * Math.min(1, dt * 4.5);
      el.frequencyHz += (0 - el.frequencyHz) * Math.min(1, dt * 3.0);
      el.commutatorRpm += (0 - el.commutatorRpm) * Math.min(1, dt * 1.8);
      el.rotorAngleRad += (el.commutatorRpm / 60) * Math.PI * 2 * dt * 0.14;
      el.coreTempC = Math.max(env.ambientTempC, el.coreTempC - ((el.coreTempC - env.ambientTempC) * 0.12 + 0.8) * dt);
      el.arcRisk = Math.max(0, el.arcRisk - dt * 0.35);
      el.stability = clamp(el.stability - dt * 0.08, 0, 1);

      for (const node of state.nodes) {
        node.status = node.enabled ? 'NO POWER' : 'OFFLINE';
      }
    }

    // Contextual interactive tutorial progression
    const tut = state.ui.tutorial;
    if (tut && tut.step < 4) {
      if (tut.step === 0 && el.breakerClosed) {
        tut.step = 1;
      } else if (tut.step === 1 && tut.didFlip) {
        tut.step = 2;
      } else if (tut.step === 2 && tut.didToggleConnect) {
        tut.step = 3;
      } else if (tut.step === 3) {
        if (el.circuitComplete && el.commutationSynced) {
          tut.syncHoldSec += dt;
          if (tut.syncHoldSec >= 4.0) {
            tut.step = 4;
            G1408.pushLog(state, 'info', 'Tutorial complete. Maintain uninterrupted DC flow!');
          }
        }
      }
    }

    // Write waveform sample for canvas oscilloscope (rectified DC when synced, reversed dip when mismatched)
    const amp = el.breakerClosed ? (el.busVoltage / el.nominalVoltage) : 0.02;
    const harmonic = el.arcRisk * 0.22 * Math.sin(el.phaseAngleRad * 3.0);
    const rectifiedWave = Math.abs(Math.sin(el.phaseAngleRad * 0.22));
    const sample = el.breakerClosed
      ? (el.commutationSynced ? (0.3 + rectifiedWave * 0.7) * amp : -rectifiedWave * amp * 0.85) + harmonic
      : 0;
    state.scope.samples[state.scope.writeIndex] = sample;
    state.scope.writeIndex = (state.scope.writeIndex + 1) % state.scope.samples.length;
  }

  G1408.stepSimulation = stepSimulation;
  G1408.toggleBreaker = toggleBreaker;
  G1408.toggleNode = toggleNode;
  G1408.adjustTrim = adjustTrim;
  G1408.purgeCoolant = purgeCoolant;
  G1408.flipBrushes = flipBrushes;
  G1408.toggleBrushesConnected = toggleBrushesConnected;
})();
