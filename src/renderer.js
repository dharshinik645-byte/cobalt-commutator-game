(() => {
  const G1408 = (window.G1408 = window.G1408 || {});

  function getNodeRect(state, node) {
    const w = Math.min(168, Math.max(124, state.viewport.width * 0.14));
    const h = 58;
    const cx = node.nx * state.viewport.width;
    const cy = node.ny * state.viewport.height;
    return { x: cx - w / 2, y: cy - h / 2, w, h, cx, cy };
  }

  function statusColor(status) {
    switch (status) {
      case 'NOMINAL':
        return '#38bdf8';
      case 'STRESSED':
      case 'INTERFERENCE':
        return '#f59e0b';
      case 'OVERLOAD':
        return '#ef4444';
      case 'ARMED':
        return '#60a5fa';
      default:
        return '#475569';
    }
  }

  function drawCobaltCrystalCluster(ctx, x, y, scale, angle, pulse) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);

    // Soft mineral glow
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 28);
    glow.addColorStop(0, `rgba(56, 189, 248, ${0.26 + pulse * 0.14})`);
    glow.addColorStop(1, 'rgba(29, 78, 216, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, Math.PI * 2);
    ctx.fill();

    // Faceted cobalt spikes
    const spikes = [
      { dx: -10, dy: 2, w: 7, h: 18, tilt: -0.35, light: '#38bdf8', dark: '#1d4ed8' },
      { dx: 0, dy: 4, w: 9, h: 26, tilt: 0.05, light: '#7dd3fc', dark: '#2563eb' },
      { dx: 11, dy: 3, w: 7, h: 19, tilt: 0.38, light: '#38bdf8', dark: '#1e40af' },
      { dx: -3, dy: 8, w: 5, h: 12, tilt: -0.18, light: '#bae6fd', dark: '#1d4ed8' },
    ];
    for (const s of spikes) {
      ctx.save();
      ctx.translate(s.dx, s.dy);
      ctx.rotate(s.tilt);
      ctx.fillStyle = s.dark;
      ctx.beginPath();
      ctx.moveTo(0, -s.h);
      ctx.lineTo(s.w * 0.6, -s.h * 0.25);
      ctx.lineTo(s.w * 0.45, 4);
      ctx.lineTo(-s.w * 0.45, 4);
      ctx.lineTo(-s.w * 0.6, -s.h * 0.25);
      ctx.closePath();
      ctx.fill();

      // Highlight facet
      ctx.fillStyle = s.light;
      ctx.beginPath();
      ctx.moveTo(0, -s.h);
      ctx.lineTo(0, 4);
      ctx.lineTo(-s.w * 0.45, 4);
      ctx.lineTo(-s.w * 0.6, -s.h * 0.25);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawHazardStripeRect(ctx, x, y, w, h) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.72)';
    const stripeW = 10;
    for (let sx = x - h; sx < x + w + h; sx += stripeW * 2) {
      ctx.beginPath();
      ctx.moveTo(sx, y + h);
      ctx.lineTo(sx + stripeW, y + h);
      ctx.lineTo(sx + stripeW + h, y);
      ctx.lineTo(sx + h, y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawMetallicPlatform(ctx, x, y, w, h, hasRailing) {
    ctx.save();
    // Main steel girder body
    const deckGrad = ctx.createLinearGradient(0, y, 0, y + h);
    deckGrad.addColorStop(0, '#334155');
    deckGrad.addColorStop(0.28, '#1e293b');
    deckGrad.addColorStop(1, '#0b1220');
    ctx.fillStyle = deckGrad;
    ctx.fillRect(x, y, w, h);

    // Top grate edge highlight
    ctx.fillStyle = '#475569';
    ctx.fillRect(x, y, w, 3);

    // Hazard stripe trim
    drawHazardStripeRect(ctx, x + 2, y + h - 5, w - 4, 4);

    // Rivets
    ctx.fillStyle = '#64748b';
    for (let rx = x + 16; rx < x + w - 10; rx += 34) {
      ctx.fillRect(rx, y + 6, 3, 3);
    }

    // Diagonal truss struts underneath
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 8, y + h);
    ctx.lineTo(x + 28, y + h + 22);
    ctx.moveTo(x + w - 8, y + h);
    ctx.lineTo(x + w - 28, y + h + 22);
    ctx.stroke();

    // Optional safety railing
    if (hasRailing) {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x + 4, y - 18);
      ctx.lineTo(x + w - 4, y - 18);
      ctx.moveTo(x + 4, y - 9);
      ctx.lineTo(x + w - 4, y - 9);
      for (let px = x + 8; px < x + w - 4; px += 44) {
        ctx.moveTo(px, y);
        ctx.lineTo(px, y - 18);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawCatenaryCable(ctx, x1, y1, x2, y2, sag, width, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + x2) * 0.5, Math.max(y1, y2) + sag, x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  function drawWarningBeacon(ctx, x, y, phase, alertLevel) {
    const isCrit = alertLevel === 'crit';
    const pulse = 0.5 + 0.5 * Math.sin(phase * (isCrit ? 9.5 : 2.6));
    const coreColor = isCrit ? '#ef4444' : '#f59e0b';
    const glowColor = isCrit
      ? `rgba(239, 68, 68, ${0.18 + pulse * 0.36})`
      : `rgba(245, 158, 11, ${0.12 + pulse * 0.24})`;

    ctx.save();
    // Fixture housing
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x - 7, y - 4, 14, 8);
    // Volumetric halo
    const grad = ctx.createRadialGradient(x, y + 6, 1, x, y + 6, isCrit ? 48 : 34);
    grad.addColorStop(0, glowColor);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y + 6, isCrit ? 48 : 34, 0, Math.PI * 2);
    ctx.fill();
    // Glowing lens
    ctx.fillStyle = coreColor;
    ctx.globalAlpha = 0.55 + pulse * 0.45;
    ctx.beginPath();
    ctx.arc(x, y + 6, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCavernBackdrop(ctx, state, w, h) {
    const el = state.electrical;
    const t = state.time.simTime || 0;
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.0);
    const alertLevel =
      state.mode === 'TRIPPED' || el.coreTempC > 98 || el.arcRisk > 0.72
        ? 'crit'
        : el.coreTempC > 78 || el.arcRisk > 0.42
        ? 'warn'
        : 'normal';

    // Deep-crust vertical gradient
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#03060c');
    bg.addColorStop(0.45, '#070e1c');
    bg.addColorStop(1, '#03060b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle rock strata bands in the far background
    ctx.save();
    ctx.strokeStyle = 'rgba(30, 47, 74, 0.28)';
    ctx.lineWidth = 1;
    const strataCount = 9;
    for (let i = 1; i < strataCount; i++) {
      const yBase = (h / strataCount) * i;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 64) {
        const y = yBase + Math.sin(x * 0.008 + i * 1.9) * 14;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Background industrial silos / cooling pipes behind main chamber
    ctx.fillStyle = '#0a1222';
    ctx.strokeStyle = '#16243d';
    ctx.lineWidth = 1.5;
    for (const sx of [430, 470, 772, 812]) {
      ctx.fillRect(sx, 110, 26, h - 180);
      ctx.strokeRect(sx, 110, 26, h - 180);
      // Pipe flanges
      ctx.fillStyle = '#1b2c48';
      for (let py = 160; py < h - 90; py += 95) {
        ctx.fillRect(sx - 3, py, 32, 6);
      }
      ctx.fillStyle = '#0a1222';
    }

    // Level 2+ additional heavy transformer banks & armored busbars
    if ((state.level || 1) >= 2) {
      for (const tx of [376, 868]) {
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.5;
        ctx.fillRect(tx, 190, 36, 120);
        ctx.strokeRect(tx, 190, 36, 120);
        // Cooling fins & hazard indicator
        ctx.fillStyle = '#1e293b';
        for (let fy = 202; fy < 296; fy += 14) {
          ctx.fillRect(tx + 4, fy, 28, 5);
        }
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(tx + 14, 194, 8, 4);
      }
    }

    // Horizontal overhead crane / hoist girder
    ctx.fillStyle = '#0e172a';
    ctx.fillRect(0, 54, w, 18);
    ctx.fillStyle = '#1e2f4a';
    ctx.fillRect(0, 54, w, 2);
    ctx.fillRect(0, 70, w, 2);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx < w; gx += 32) {
      ctx.beginPath();
      ctx.moveTo(gx, 56);
      ctx.lineTo(gx + 16, 70);
      ctx.lineTo(gx + 32, 56);
      ctx.stroke();
    }

    // Heavy structural steel arches framing the shaft
    for (const ax of [340, 940]) {
      const colW = 28;
      const colGrad = ctx.createLinearGradient(ax - colW / 2, 0, ax + colW / 2, 0);
      colGrad.addColorStop(0, '#0a111f');
      colGrad.addColorStop(0.5, '#1e2c44');
      colGrad.addColorStop(1, '#09101c');
      ctx.fillStyle = colGrad;
      ctx.fillRect(ax - colW / 2, 54, colW, h - 54);
      ctx.strokeStyle = '#293c5a';
      ctx.lineWidth = 1;
      ctx.strokeRect(ax - colW / 2, 54, colW, h - 54);
    }

    // Dark rocky cavern walls (left, right, ceiling, floor silhouettes)
    const rockGradL = ctx.createLinearGradient(0, 0, 130, 0);
    rockGradL.addColorStop(0, '#04070d');
    rockGradL.addColorStop(0.65, '#0b1220');
    rockGradL.addColorStop(1, '#121d33');
    ctx.fillStyle = rockGradL;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(96, 0);
    ctx.lineTo(74, 92);
    ctx.lineTo(108, 178);
    ctx.lineTo(68, 285);
    ctx.lineTo(98, 410);
    ctx.lineTo(64, 520);
    ctx.lineTo(116, 635);
    ctx.lineTo(148, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1e2f4a';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const rockGradR = ctx.createLinearGradient(w, 0, w - 130, 0);
    rockGradR.addColorStop(0, '#04070d');
    rockGradR.addColorStop(0.65, '#0b1220');
    rockGradR.addColorStop(1, '#121d33');
    ctx.fillStyle = rockGradR;
    ctx.beginPath();
    ctx.moveTo(w, 0);
    ctx.lineTo(w - 92, 0);
    ctx.lineTo(w - 68, 108);
    ctx.lineTo(w - 104, 210);
    ctx.lineTo(w - 66, 330);
    ctx.lineTo(w - 96, 445);
    ctx.lineTo(w - 70, 560);
    ctx.lineTo(w - 122, 650);
    ctx.lineTo(w - 154, h);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1e2f4a';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Ceiling rock ridge
    ctx.fillStyle = '#060a13';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w, 42);
    ctx.lineTo(w * 0.84, 28);
    ctx.lineTo(w * 0.68, 52);
    ctx.lineTo(w * 0.52, 24);
    ctx.lineTo(w * 0.34, 48);
    ctx.lineTo(w * 0.18, 28);
    ctx.lineTo(0, 44);
    ctx.closePath();
    ctx.fill();

    // Glowing cobalt ore deposits embedded in the rocky walls
    drawCobaltCrystalCluster(ctx, 76, 152, 1.0, 0.9, pulse);
    drawCobaltCrystalCluster(ctx, 64, 345, 0.88, 1.35, pulse);
    drawCobaltCrystalCluster(ctx, 84, 578, 1.15, 0.72, pulse);
    drawCobaltCrystalCluster(ctx, w - 78, 178, 0.95, -1.1, pulse);
    drawCobaltCrystalCluster(ctx, w - 68, 392, 1.1, -1.4, pulse);
    drawCobaltCrystalCluster(ctx, w - 92, 604, 0.9, -0.78, pulse);

    // Overhead sagging electrical cables
    drawCatenaryCable(ctx, 80, 72, 340, 72, 34, 3, '#0f172a');
    drawCatenaryCable(ctx, 80, 76, 340, 76, 46, 2, 'rgba(56, 189, 248, 0.25)');
    drawCatenaryCable(ctx, 340, 72, 640, 220, 42, 3.5, '#111827');
    drawCatenaryCable(ctx, 940, 72, 640, 220, 42, 3.5, '#111827');
    drawCatenaryCable(ctx, 940, 72, w - 70, 72, 38, 3, '#0f172a');
    drawCatenaryCable(ctx, 940, 78, w - 70, 78, 52, 2, 'rgba(245, 158, 11, 0.22)');

    // Faint engineering grid in the central shaft
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.04)';
    ctx.lineWidth = 1;
    const step = 48;
    for (let x = 354; x < 926; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 72);
      ctx.lineTo(x, h - 80);
      ctx.stroke();
    }
    for (let y = 72; y < h - 80; y += step) {
      ctx.beginPath();
      ctx.moveTo(354, y);
      ctx.lineTo(926, y);
      ctx.stroke();
    }

    // Metallic platforms & catwalks supporting the commutator and substations
    drawMetallicPlatform(ctx, 110, 242, 232, 16, true);
    drawMetallicPlatform(ctx, 110, 530, 232, 16, true);
    drawMetallicPlatform(ctx, 938, 242, 232, 16, true);
    drawMetallicPlatform(ctx, 938, 444, 232, 16, false);
    drawMetallicPlatform(ctx, 410, 560, 460, 22, true);
    // Main floor deck
    drawMetallicPlatform(ctx, 0, h - 22, w, 22, false);

    // Warning beacons on steel arches and central deck
    drawWarningBeacon(ctx, 340, 128, t, alertLevel);
    drawWarningBeacon(ctx, 940, 128, t + 1.1, alertLevel);
    drawWarningBeacon(ctx, 430, 548, t + 0.5, alertLevel);
    drawWarningBeacon(ctx, 850, 548, t + 1.6, alertLevel);

    // Shaft depth markers & Level 2+ hazard warning indicator
    ctx.fillStyle = 'rgba(148, 179, 219, 0.52)';
    ctx.font = '10px ui-monospace, Consolas, monospace';
    ctx.fillText('DEPTH -1,408m  //  SECTOR G1408  //  COBALT VEIN B-4', 18, 22);
    ctx.fillText(
      `SEISMIC: ${(state.environment.seismicActivity * 100).toFixed(0)}%   AMBIENT: ${state.environment.ambientTempC.toFixed(1)}°C`,
      18,
      36
    );
    if ((state.level || 1) >= 2) {
      const hPulse = 0.6 + 0.4 * Math.sin(t * 7);
      ctx.fillStyle = `rgba(239, 68, 68, ${hPulse})`;
      ctx.font = 'bold 10px ui-monospace, Consolas, monospace';
      ctx.textAlign = 'right';
      ctx.fillText('! HIGH-VOLTAGE / MAGNETIC TREMOR ZONE !', w - 18, 24);
      ctx.textAlign = 'left';
    }
    ctx.restore();
  }

  function drawDust(ctx, state, w, h) {
    ctx.save();
    for (const p of state.particles.dust) {
      ctx.fillStyle = `rgba(148, 197, 255, ${p.alpha})`;
      ctx.beginPath();
      ctx.arc(p.x * w, p.y * h, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawConduits(ctx, state, cx, cy) {
    const energized = state.electrical.circuitComplete;
    for (const node of state.nodes) {
      const rect = getNodeRect(state, node);
      const midX = (cx + rect.cx) * 0.5;
      const active = node.enabled && energized;
      const color = active ? statusColor(node.status) : '#1f2c44';

      ctx.save();
      // Glowing wire outer aura when active
      if (active) {
        ctx.strokeStyle = color;
        ctx.globalAlpha = 0.28;
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(midX, cy);
        ctx.lineTo(midX, rect.cy);
        ctx.lineTo(rect.cx, rect.cy);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // Core wire path
      ctx.strokeStyle = color;
      ctx.lineWidth = active ? 3 : 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(midX, cy);
      ctx.lineTo(midX, rect.cy);
      ctx.lineTo(rect.cx, rect.cy);
      ctx.stroke();

      // Multiple animated electrical pulses along active conduit
      if (active) {
        const speed = 0.65 + node.loadKW / 280;
        const pulseCount = 3;
        for (let p = 0; p < pulseCount; p++) {
          const t = (state.time.simTime * speed + p / pulseCount) % 1;
          let px;
          let py;
          if (t < 0.35) {
            const k = t / 0.35;
            px = cx + (midX - cx) * k;
            py = cy;
          } else if (t < 0.65) {
            const k = (t - 0.35) / 0.3;
            px = midX;
            py = cy + (rect.cy - cy) * k;
          } else {
            const k = (t - 0.65) / 0.35;
            px = midX + (rect.cx - midX) * k;
            py = rect.cy;
          }

          ctx.fillStyle = '#e0f2fe';
          ctx.shadowColor = color;
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.arc(px, py, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.shadowBlur = 0;
      }

      // Inline voltage indicator pill near the conduit bend
      const vx = midX;
      const vy = rect.cy;
      const vText = active ? `${Math.round(node.voltageV || state.electrical.busVoltage)}V` : '0V';
      ctx.fillStyle = '#060c18';
      ctx.strokeStyle = active ? color : '#334155';
      ctx.lineWidth = 1;
      ctx.fillRect(vx - 19, vy - 9, 38, 16);
      ctx.strokeRect(vx - 19, vy - 9, 38, 16);
      ctx.fillStyle = active ? '#e0f2fe' : '#64748b';
      ctx.font = 'bold 9px ui-monospace, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(vText, vx, vy + 2);
      ctx.restore();
    }
  }

  function drawCommutator(ctx, state, cx, cy) {
    const el = state.electrical;
    const radius = Math.min(state.viewport.width, state.viewport.height) * 0.145;
    const heatRatio = Math.max(0, Math.min(1, (el.coreTempC - 40) / (el.thermalLimitC - 40)));

    ctx.save();
    ctx.translate(cx, cy);

    // Outer ambient glow
    const glow = ctx.createRadialGradient(0, 0, radius * 0.3, 0, 0, radius * 1.9);
    if (el.breakerClosed) {
      glow.addColorStop(0, heatRatio > 0.68 ? 'rgba(239, 68, 68, 0.32)' : 'rgba(56, 189, 248, 0.25)');
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    } else {
      glow.addColorStop(0, 'rgba(30, 58, 138, 0.12)');
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    }
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.9, 0, Math.PI * 2);
    ctx.fill();

    // Housing ring
    ctx.fillStyle = '#0a1222';
    ctx.strokeStyle = heatRatio > 0.72 ? '#ef4444' : '#1e3a5f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, radius + 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rotating cobalt-alloy commutator segments (two distinct polarity halves: A & B)
    ctx.save();
    ctx.rotate(el.rotorAngleRad);
    const segments = 12;
    for (let i = 0; i < segments; i++) {
      const a0 = (i / segments) * Math.PI * 2;
      const a1 = ((i + 0.74) / segments) * Math.PI * 2;
      const isHalfA = i < segments / 2;
      ctx.beginPath();
      ctx.arc(0, 0, radius, a0, a1);
      ctx.arc(0, 0, radius * 0.56, a1, a0, true);
      ctx.closePath();
      if (!el.breakerClosed) {
        ctx.fillStyle = isHalfA ? '#17253e' : '#251f33';
      } else if (heatRatio > 0.72) {
        ctx.fillStyle = isHalfA ? '#dc2626' : '#f59e0b';
      } else {
        ctx.fillStyle = isHalfA ? '#0ea5e9' : '#1d4ed8';
      }
      ctx.fill();
      ctx.strokeStyle = '#060c18';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Commutation split line across rotor diameter
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-radius, 0);
    ctx.lineTo(radius, 0);
    ctx.stroke();

    // Polarity labels on rotor halves
    ctx.font = 'bold 12px ui-monospace, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e0f2fe';
    ctx.fillText('A', 0, radius * 0.79);
    ctx.fillStyle = '#c7d2fe';
    ctx.fillText('B', 0, -radius * 0.71);
    ctx.restore();

    // Secondary counter-rotating induction rotor ring
    ctx.save();
    ctx.rotate(el.innerRotorAngleRad || 0);
    ctx.strokeStyle = el.breakerClosed ? 'rgba(56, 189, 248, 0.4)' : 'rgba(71, 85, 105, 0.35)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.51, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Angular alignment indicator arc on housing rim
    const alignAbs = Math.max(0, Math.min(1, el.contactAlignment || 0));
    if (el.breakerClosed && el.brushesConnected) {
      ctx.strokeStyle = alignAbs > 0.2 ? '#22c55e' : '#f59e0b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, radius + 16, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * alignAbs);
      ctx.stroke();
    }

    // Player-controlled sliding brush contacts (Position A = upper, Position B = lower)
    // Connected: seated flush against rotor ring; Disconnected: retracted outward with clear gap
    const brushOffsetY = el.brushPosition === 'A' ? -22 : 22;
    const retractX = el.brushesConnected ? 0 : 18;
    const brushColor = !el.brushesConnected
      ? '#475569'
      : !el.breakerClosed
      ? '#94a3b8'
      : el.commutationSynced
      ? '#22c55e'
      : '#f59e0b';

    // Guide rails for brush arms
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-radius - 44, -34, 24, 6);
    ctx.fillRect(-radius - 44, 28, 24, 6);
    ctx.fillRect(radius + 20, -34, 24, 6);
    ctx.fillRect(radius + 20, 28, 24, 6);

    // Position A / B rail ticks
    ctx.fillStyle = el.brushPosition === 'A' ? '#38bdf8' : '#475569';
    ctx.font = 'bold 9px ui-monospace, Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.fillText('A', -radius - 48, -19);
    ctx.fillStyle = el.brushPosition === 'B' ? '#38bdf8' : '#475569';
    ctx.fillText('B', -radius - 48, 25);

    ctx.textAlign = 'left';
    ctx.fillStyle = el.brushPosition === 'A' ? '#38bdf8' : '#475569';
    ctx.fillText('A', radius + 48, -19);
    ctx.fillStyle = el.brushPosition === 'B' ? '#38bdf8' : '#475569';
    ctx.fillText('B', radius + 48, 25);

    // Active brush blocks (shift outward when disconnected)
    ctx.fillStyle = brushColor;
    ctx.strokeStyle = el.brushesConnected ? '#e2e8f0' : '#ef4444';
    ctx.lineWidth = el.brushesConnected ? 1 : 1.5;
    ctx.shadowColor = el.brushesConnected ? brushColor : 'transparent';
    ctx.shadowBlur = el.brushesConnected && el.breakerClosed ? 10 : 0;
    ctx.fillRect(-radius - 22 - retractX, brushOffsetY - 8, 18, 16);
    ctx.strokeRect(-radius - 22 - retractX, brushOffsetY - 8, 18, 16);
    ctx.fillRect(radius + 4 + retractX, brushOffsetY - 8, 18, 16);
    ctx.strokeRect(radius + 4 + retractX, brushOffsetY - 8, 18, 16);
    ctx.shadowBlur = 0;

    // Contact state indicator text beneath left brush rail
    ctx.textAlign = 'center';
    ctx.font = 'bold 8px ui-monospace, Consolas, monospace';
    ctx.fillStyle = el.brushesConnected ? '#22c55e' : '#ef4444';
    ctx.fillText(el.brushesConnected ? 'CONN [C]' : 'DISC [C]', -radius - 32, 46);
    ctx.fillText(el.brushesConnected ? 'CONN [C]' : 'DISC [C]', radius + 32, 46);

    // Visual selection bracket for keyboard navigation (selectedSwitchIndex 0 = rotor polarity, 1 = brush contacts)
    const selIdx = state.ui.selectedSwitchIndex;
    const pulse = 0.65 + 0.35 * Math.sin((state.time.simTime || 0) * 6);
    if (selIdx === 0) {
      ctx.strokeStyle = `rgba(56, 189, 248, ${pulse})`;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, radius + 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (selIdx === 1) {
      ctx.strokeStyle = `rgba(56, 189, 248, ${pulse})`;
      ctx.lineWidth = 2;
      ctx.strokeRect(-radius - 50, -40, 44, 80);
      ctx.strokeRect(radius + 6, -40, 44, 80);
    }

    // EMP switch-lock visual effect on rotor or brush contacts
    const emp = state.environment.emp;
    if (emp && emp.lockRemainingSec > 0) {
      if (emp.lockedSwitchId === 'brush-pos') {
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, radius + 28, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ef4444';
        ctx.font = 'bold 10px ui-monospace, Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`EMP LOCKED ${emp.lockRemainingSec.toFixed(1)}s`, 0, -radius - 34);
      } else if (emp.lockedSwitchId === 'brush-conn') {
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.strokeRect(-radius - 52, -42, 48, 84);
        ctx.strokeRect(radius + 4, -42, 48, 84);
        ctx.fillStyle = '#ef4444';
        ctx.font = 'bold 9px ui-monospace, Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`LOCKED ${emp.lockRemainingSec.toFixed(1)}s`, -radius - 28, -48);
      }
    }

    // Core readout hub
    ctx.fillStyle = '#060b14';
    ctx.strokeStyle = !el.breakerClosed ? '#334155' : el.commutationSynced ? '#38bdf8' : '#f59e0b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.46, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#e2ecff';
    ctx.font = 'bold 12px ui-monospace, Consolas, monospace';
    ctx.fillText(`POS ${el.brushPosition} / ${el.rotorPolarity}`, 0, -5);
    ctx.fillStyle = !el.breakerClosed ? '#64748b' : el.commutationSynced ? '#22c55e' : '#f59e0b';
    ctx.font = 'bold 10px ui-monospace, Consolas, monospace';
    ctx.fillText(!el.breakerClosed ? 'STANDBY' : el.commutationSynced ? 'DC SYNC' : 'REVERSE', 0, 11);

    // DC flow bar underneath commutator housing
    const barW = 148;
    const barH = 8;
    const barY = radius + 24;
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(-barW / 2, barY, barW, barH);
    ctx.fillStyle = el.commutationSynced ? '#38bdf8' : '#f59e0b';
    ctx.fillRect(-barW / 2, barY, barW * el.dcFlow, barH);
    ctx.strokeStyle = '#1e2f4a';
    ctx.lineWidth = 1;
    ctx.strokeRect(-barW / 2, barY, barW, barH);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '9px ui-monospace, Consolas, monospace';
    ctx.fillText(
      `DC FLOW ${Math.round(el.dcFlow * 100)}%  //  ${el.rotorAngleDeg || 0}°  //  [F] FLIP  [C] CONN`,
      0,
      barY + 20
    );

    // Sparks
    for (const s of state.particles.sparks) {
      const a = Math.max(0, s.life / s.maxLife);
      ctx.fillStyle = s.color;
      ctx.globalAlpha = a;
      ctx.fillRect(s.x - 1.5, s.y - 1.5, 3, 3);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawNodes(ctx, state) {
    for (let i = 0; i < state.nodes.length; i++) {
      const node = state.nodes[i];
      const r = getNodeRect(state, node);
      const isHovered = state.ui.hoveredNodeId === node.id;
      const isSelected = state.ui.selectedSwitchIndex === i + 2;
      const accent = node.enabled && state.electrical.breakerClosed ? statusColor(node.status) : '#334155';

      ctx.save();
      ctx.fillStyle = isHovered || isSelected ? '#101d35' : '#091120';
      ctx.strokeStyle = isSelected ? '#38bdf8' : isHovered ? '#38bdf8' : accent;
      ctx.lineWidth = isSelected ? 2.5 : isHovered ? 2 : 1.5;
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeRect(r.x, r.y, r.w, r.h);

      if (isSelected) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(r.x - 4, r.y - 4, r.w + 8, r.h + 8);
      }

      const emp = state.environment.emp;
      if (emp && emp.lockRemainingSec > 0 && emp.lockedSwitchId === node.id) {
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.strokeRect(r.x - 6, r.y - 6, r.w + 12, r.h + 12);
        ctx.fillStyle = '#ef4444';
        ctx.font = 'bold 9px ui-monospace, Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`EMP LOCKED ${emp.lockRemainingSec.toFixed(1)}s`, r.cx, r.y - 10);
      } else if (node.interferenceSec > 0) {
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(r.x - 5, r.y - 5, r.w + 10, r.h + 10);
        ctx.setLineDash([]);
      }

      // Keybind badge
      ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.fillRect(r.x + 6, r.y + 6, 16, 16);
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 10px ui-monospace, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(node.key, r.x + 14, r.y + 18);

      // Title
      ctx.textAlign = 'left';
      ctx.fillStyle = node.enabled ? '#e2ecff' : '#64748b';
      ctx.font = 'bold 11px ui-monospace, Consolas, monospace';
      ctx.fillText(node.name, r.x + 28, r.y + 18);

      // Load & status
      ctx.fillStyle = accent;
      ctx.font = '10px ui-monospace, Consolas, monospace';
      ctx.fillText(node.status, r.x + 8, r.y + 39);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(`${Math.round(node.loadKW)} kW`, r.x + r.w - 8, r.y + 39);
      ctx.restore();
    }
  }

  function drawOscilloscope(ctx, state, w, h) {
    const ow = Math.min(270, w * 0.28);
    const oh = 74;
    const ox = 16;
    const oy = h - oh - 14;

    ctx.save();
    ctx.fillStyle = 'rgba(6, 10, 19, 0.86)';
    ctx.strokeStyle = '#1e2f4a';
    ctx.lineWidth = 1;
    ctx.fillRect(ox, oy, ow, oh);
    ctx.strokeRect(ox, oy, ow, oh);

    // Center line
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.beginPath();
    ctx.moveTo(ox, oy + oh / 2);
    ctx.lineTo(ox + ow, oy + oh / 2);
    ctx.stroke();

    // Waveform
    const samples = state.scope.samples;
    const len = samples.length;
    ctx.strokeStyle = state.electrical.arcRisk > 0.65 ? '#f59e0b' : '#38bdf8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < len; i++) {
      const idx = (state.scope.writeIndex + i) % len;
      const sx = ox + (i / (len - 1)) * ow;
      const sy = oy + oh / 2 - samples[idx] * (oh * 0.36);
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    ctx.fillStyle = '#7b91b2';
    ctx.font = '9px ui-monospace, Consolas, monospace';
    ctx.fillText(`PHASE WAVE // TRIM ${state.electrical.voltageTrim >= 0 ? '+' : ''}${state.electrical.voltageTrim}V`, ox + 6, oy + 12);
    ctx.restore();
  }

  function drawTutorialBanner(ctx, state, w) {
    const tut = state.ui.tutorial;
    if (!tut || tut.step >= 4 || state.mode === 'BOOT' || state.mode === 'TRIPPED') return;

    const steps = [
      'STEP 1/4: Press [SPACE] or [ENTER] to energize the main bus and spin the rotor.',
      'STEP 2/4: Observe rotor polarity (A/B). Click the rotor or press [F] to flip brushes.',
      'STEP 3/4: Toggle contact engagement: click the side rails or press [C] (CONN / DISC).',
      `STEP 4/4: Keep brushes CONNECTED & matched to maintain DC flow (${Math.min(4, tut.syncHoldSec).toFixed(1)}s / 4.0s).`,
    ];
    const text = steps[tut.step] || '';
    const bw = Math.min(720, w - 120);
    const bh = 32;
    const bx = (w - bw) * 0.5;
    const by = 86;

    ctx.save();
    ctx.fillStyle = 'rgba(6, 12, 24, 0.9)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeRect(bx, by, bw, bh);

    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 11px ui-monospace, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(text, w * 0.5, by + 20);
    ctx.restore();
  }

  function drawEMPEffects(ctx, state, w, h) {
    const env = state.environment;
    if (!env.empInterferenceEnabled || !env.emp) return;
    const emp = env.emp;

    // Warning indicator & countdown before EMP strikes
    if (emp.timerSec <= emp.warningSec && emp.activeSec <= 0 && state.mode === 'PLAYING') {
      const pulse = 0.55 + 0.45 * Math.sin(state.time.simTime * 14);
      const bw = 300;
      const bh = 28;
      const bx = (w - bw) * 0.5;
      const by = 86;

      ctx.save();
      ctx.fillStyle = `rgba(127, 29, 29, ${0.75 * pulse})`;
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1.5;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);
      ctx.fillStyle = '#fecaca';
      ctx.font = 'bold 11px ui-monospace, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`EMP WARNING // PULSE IN ${emp.timerSec.toFixed(1)}s`, w * 0.5, by + 18);
      ctx.restore();
    }

    // Electrical interference animation when EMP is active
    if (emp.activeSec > 0) {
      ctx.save();
      const intensity = Math.min(1, emp.activeSec / 1.2);
      ctx.fillStyle = `rgba(56, 189, 248, ${0.08 * intensity})`;
      ctx.fillRect(0, 0, w, h);

      // Horizontal static scanlines
      ctx.fillStyle = `rgba(186, 230, 253, ${0.28 * intensity})`;
      for (let i = 0; i < 18; i++) {
        const y = Math.random() * h;
        const barH = 1 + Math.random() * 3;
        ctx.fillRect(0, y, w, barH);
      }

      // Jagged interference arcs
      ctx.strokeStyle = `rgba(56, 189, 248, ${0.65 * intensity})`;
      ctx.lineWidth = 1.5;
      for (let b = 0; b < 3; b++) {
        ctx.beginPath();
        let x = 0;
        let y = h * (0.2 + b * 0.3);
        ctx.moveTo(x, y);
        while (x < w) {
          x += 40 + Math.random() * 60;
          y += (Math.random() - 0.5) * 36;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawMagneticTremors(ctx, state, w) {
    const env = state.environment;
    if (!env.magneticTremorsEnabled || !env.tremors) return;

    for (const tr of env.tremors.active) {
      ctx.save();
      if (tr.warningSec > 0) {
        // Visible warning along designated path before activation
        const pulse = 0.45 + 0.55 * Math.sin(state.time.simTime * 12);
        ctx.strokeStyle = `rgba(245, 158, 11, ${0.55 * pulse})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.moveTo(tr.startX, tr.y);
        ctx.lineTo(tr.endX, tr.y);
        ctx.stroke();
        ctx.setLineDash([]);

        const badgeX = tr.vx > 0 ? tr.startX + 95 : tr.startX - 95;
        ctx.fillStyle = 'rgba(120, 53, 15, 0.85)';
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 1.5;
        ctx.fillRect(badgeX - 82, tr.y - 13, 164, 24);
        ctx.strokeRect(badgeX - 82, tr.y - 13, 164, 24);
        ctx.fillStyle = '#fef3c7';
        ctx.font = 'bold 10px ui-monospace, Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`TREMOR IN ${tr.warningSec.toFixed(1)}s`, badgeX, tr.y + 3);
      } else {
        // Animated underground magnetic ore disturbance traveling along path
        const grad = ctx.createRadialGradient(tr.x, tr.y, 4, tr.x, tr.y, tr.radius);
        grad.addColorStop(0, 'rgba(245, 158, 11, 0.55)');
        grad.addColorStop(0.5, 'rgba(56, 189, 248, 0.28)');
        grad.addColorStop(1, 'rgba(29, 78, 216, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, tr.radius, 0, Math.PI * 2);
        ctx.fill();

        // Concentric shock rings
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.65)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, tr.radius * 0.45, 0, Math.PI * 2);
        ctx.stroke();

        // Jagged magnetic wave + drifting magnetic ore chunk
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let dx = -44; dx <= 44; dx += 11) {
          const dy = Math.sin(dx * 0.25 + state.time.simTime * 22) * 14;
          if (dx === -44) ctx.moveTo(tr.x + dx, tr.y + dy);
          else ctx.lineTo(tr.x + dx, tr.y + dy);
        }
        ctx.stroke();

        // Moving magnetic ore crystal core
        drawCobaltCrystalCluster(ctx, tr.x, tr.y, 0.72, state.time.simTime * 3, 1);
      }
      ctx.restore();
    }
  }

  function renderFrame(ctx, state) {
    const vp = state.viewport;
    const w = vp.logicalWidth;
    const h = vp.logicalHeight;

    // Clear full viewport (letterbox area)
    ctx.save();
    ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);
    ctx.fillStyle = '#03050a';
    ctx.fillRect(0, 0, vp.displayWidth, vp.displayHeight);

    // Apply uniform aspect-preserving scale + centering
    ctx.translate(vp.offsetX, vp.offsetY);
    ctx.scale(vp.scale, vp.scale);

    // Clip to logical game bounds
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();

    if (state.ui.shakeMagnitude > 0.2) {
      const dx = (Math.random() - 0.5) * state.ui.shakeMagnitude;
      const dy = (Math.random() - 0.5) * state.ui.shakeMagnitude;
      ctx.translate(dx, dy);
    }

    drawCavernBackdrop(ctx, state, w, h);
    drawDust(ctx, state, w, h);

    const cx = w * 0.5;
    const cy = h * 0.48;
    drawConduits(ctx, state, cx, cy);
    drawCommutator(ctx, state, cx, cy);
    drawNodes(ctx, state);
    drawMagneticTremors(ctx, state, w);
    drawOscilloscope(ctx, state, w, h);
    drawTutorialBanner(ctx, state, w);
    drawEMPEffects(ctx, state, w, h);

    if (state.mode === 'TRIPPED') {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.14)';
      ctx.fillRect(0, 0, w, h);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ef4444';
      ctx.font = 'bold 20px ui-monospace, Consolas, monospace';
      ctx.fillText('MAIN BREAKER TRIPPED', cx, 64);
      ctx.fillStyle = '#fca5a5';
      ctx.font = '12px ui-monospace, Consolas, monospace';
      ctx.fillText(state.electrical.tripReason || 'FAULT DETECTED', cx, 84);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '11px ui-monospace, Consolas, monospace';
      ctx.fillText('PRESS [V] TO COOL  /  [SPACE] TO RE-CLOSE  /  [R] TO RESET', cx, 104);
    }

    if (state.ui.flashAlpha > 0.01) {
      ctx.fillStyle = `rgba(224, 242, 254, ${state.ui.flashAlpha * 0.5})`;
      ctx.fillRect(0, 0, w, h);
    }

    // Subtle frame border around logical playfield
    ctx.strokeStyle = 'rgba(30, 47, 74, 0.65)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, w - 2, h - 2);

    ctx.restore();
  }

  G1408.renderFrame = renderFrame;
  G1408.getNodeRect = getNodeRect;
})();
