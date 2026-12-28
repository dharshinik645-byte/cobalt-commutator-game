(() => {
  const G1408 = (window.G1408 = window.G1408 || {});

  function createInitialNodes(level) {
    if (level === 1 || level === 3) {
      // Level 1 (intro) & Level 3 (high-pressure finale): focused two-node commutator
      return [
        {
          id: 'drill',
          key: '1',
          name: 'COBALT DRILL',
          nx: 0.2,
          ny: 0.48,
          enabled: true,
          loadKW: level === 3 ? 240 : 180,
          baseLoadKW: level === 3 ? 240 : 180,
          priority: 'PRODUCTION',
          status: 'NOMINAL',
          heatFactor: level === 3 ? 1.35 : 0.9,
          voltageV: 0,
          currentA: 0,
        },
        {
          id: 'vent',
          key: '2',
          name: 'SHAFT VENT',
          nx: 0.8,
          ny: 0.48,
          enabled: true,
          loadKW: level === 3 ? 160 : 120,
          baseLoadKW: level === 3 ? 160 : 120,
          priority: 'AIR',
          status: 'NOMINAL',
          heatFactor: level === 3 ? 0.8 : 0.5,
          voltageV: 0,
          currentA: 0,
        },
      ];
    }

    return [
      {
        id: 'drill',
        key: '1',
        name: 'COBALT DRILL',
        nx: 0.18,
        ny: 0.28,
        enabled: true,
        loadKW: 195,
        baseLoadKW: 195,
        priority: 'PRODUCTION',
        status: 'NOMINAL',
        heatFactor: 1.25,
      },
      {
        id: 'pump',
        key: '2',
        name: 'DEWATER PUMP',
        nx: 0.18,
        ny: 0.68,
        enabled: true,
        loadKW: 130,
        baseLoadKW: 130,
        priority: 'SAFETY',
        status: 'NOMINAL',
        heatFactor: 0.9,
      },
      {
        id: 'vent',
        key: '3',
        name: 'SHAFT VENT',
        nx: 0.82,
        ny: 0.28,
        enabled: true,
        loadKW: 95,
        baseLoadKW: 95,
        priority: 'AIR',
        status: 'NOMINAL',
        heatFactor: 0.6,
      },
      {
        id: 'chiller',
        key: '4',
        name: 'CRYO-CHILLER',
        nx: 0.82,
        ny: 0.56,
        enabled: false,
        loadKW: 140,
        baseLoadKW: 140,
        priority: 'THERMAL',
        status: 'OFFLINE',
        heatFactor: -1.8,
      },
      {
        id: 'hoist',
        key: '5',
        name: 'HOIST RELAY',
        nx: 0.82,
        ny: 0.8,
        enabled: false,
        loadKW: 115,
        baseLoadKW: 115,
        priority: 'EXTRACTION',
        status: 'OFFLINE',
        heatFactor: 1.0,
      },
    ];
  }

  function createGameState() {
    return {
      title: 'G1408: Cobalt Commutator',
      level: 1,
      targetSurvivalSec: 30,
      mode: 'BOOT', // BOOT | PLAYING | PAUSED | TRIPPED | VICTORY | FAILED
      difficulty: 'HARD',
      time: {
        elapsed: 0,
        simTime: 0,
        fixedStep: 1 / 60,
        accumulator: 0,
        lastFrameMs: 0,
      },
      viewport: {
        logicalWidth: 1280,
        logicalHeight: 720,
        width: 1280,
        height: 720,
        displayWidth: 1280,
        displayHeight: 720,
        scale: 1,
        offsetX: 0,
        offsetY: 0,
        dpr: 1,
      },
      environment: {
        depthMeters: 1408,
        ambientTempC: 39.5,
        humidity: 0.82,
        seismicActivity: 0,
        seismicPhase: 0,
        magneticTremorsEnabled: false, // Level 1: disabled
        empInterferenceEnabled: false, // Level 1: disabled
        emp: {
          timerSec: 13.0,
          warningSec: 3.5,
          activeSec: 0,
          lockedSwitchId: null,
          lockRemainingSec: 0,
          lastUsedSwitchId: 'brush-pos',
        },
        tremors: {
          nextSpawnSec: 6.5,
          active: [],
        },
      },
      electrical: {
        breakerClosed: false,
        circuitComplete: false, // true when breaker closed + brushes connected + DC flowing
        nominalVoltage: 480,
        voltageTrim: 0, // -40 to +40 V
        busVoltage: 0,
        nominalFreqHz: 60.0,
        frequencyHz: 0,
        phaseAngleRad: 0,
        rotorAngleRad: 0,
        innerRotorAngleRad: 0,
        rotorAngleDeg: 0,
        contactAlignment: 1.0, // 0..1 angular alignment with active brush contact
        commutatorRpm: 0,
        targetRpm: 1800,
        brushPosition: 'A', // 'A' | 'B' (player-controlled brush contact)
        brushesConnected: true, // true = connected to ring, false = retracted/disconnected
        rotorPolarity: 'A', // 'A' | 'B' (flips every half-revolution)
        dcFlow: 1.0, // 0..1 rectified DC quality
        dcCurrentA: 0,
        commutationSynced: true,
        syncStreakSec: 0,
        lastFlipTime: -1,
        generatorCapKW: 600,
        totalLoadKW: 0,
        coreTempC: 44.0,
        thermalLimitC: 118.0,
        brushWear: 0.08, // 0 to 1
        arcRisk: 0, // 0 to 1
        coolantCooldown: 0,
        tripReason: '',
        stability: 1.0,
      },
      scope: {
        samples: new Array(160).fill(0),
        writeIndex: 0,
      },
      particles: {
        sparks: [],
        dust: Array.from({ length: 42 }, (_, i) => ({
          x: (i * 97) % 1000 / 1000,
          y: (i * 53) % 1000 / 1000,
          r: 0.8 + (i % 3) * 0.65,
          vx: (i % 2 === 0 ? 1 : -1) * (0.002 + (i % 5) * 0.0008),
          vy: 0.004 + (i % 4) * 0.0016,
          alpha: 0.12 + (i % 5) * 0.04,
        })),
      },
      nodes: createInitialNodes(1),
      faultLog: [
        { t: 0, level: 'info', text: 'LVL 01: Two-node cobalt commutator ready at -1,408m.' },
        { t: 0, level: 'info', text: 'Magnetic ore tremors & EMP interference: OFF.' },
      ],
      ui: {
        hoveredNodeId: null,
        selectedSwitchIndex: 0, // 0: brush-pos, 1: brush-conn, 2..6: nodes
        flashAlpha: 0,
        shakeMagnitude: 0,
        tutorial: {
          step: 0, // 0: energize, 1: flip polarity, 2: toggle contacts, 3: hold DC sync, 4: done
          didFlip: false,
          didToggleConnect: false,
          syncHoldSec: 0,
        },
      },
    };
  }

  function pushLog(state, level, text) {
    const t = state.time.simTime;
    state.faultLog.unshift({ t, level, text });
    if (state.faultLog.length > 10) {
      state.faultLog.length = 10;
    }
  }

  function formatTime(seconds) {
    const s = Math.max(0, Math.floor(seconds));
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `T+${mm}:${ss}`;
  }

  function startLevel(state, level) {
    const fresh = createGameState();
    fresh.viewport = { ...state.viewport };
    fresh.level = level;
    fresh.targetSurvivalSec = level === 1 ? 30 : level === 2 ? 45 : 60;
    fresh.nodes = createInitialNodes(level);
    fresh.environment.magneticTremorsEnabled = level >= 2;
    fresh.environment.empInterferenceEnabled = level >= 2;
    fresh.mode = 'PLAYING';
    fresh.electrical.breakerClosed = true;
    fresh.ui.tutorial.step = level === 1 ? 0 : 4;
    fresh.faultLog = [];
    if (level === 1) {
      pushLog(fresh, 'info', 'LVL 01: Maintain DC flow for 30s. Tremors & EMP OFF.');
    } else if (level === 2) {
      pushLog(fresh, 'warn', 'LVL 02: 5-node grid active. Tremors & EMP ONLINE.');
    } else {
      pushLog(fresh, 'crit', 'LVL 03 FINALE: 2-node high-pressure grid! 60s survival.');
    }
    return fresh;
  }

  function resetState(state) {
    return startLevel(state, state.level || 1);
  }

  G1408.createGameState = createGameState;
  G1408.pushLog = pushLog;
  G1408.formatTime = formatTime;
  G1408.startLevel = startLevel;
  G1408.resetState = resetState;
})();
