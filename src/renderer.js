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
        return '#f59e0b';
      case 'OVERLOAD':
        return '#ef4444';
      case 'ARMED':
        return '#60a5fa';
      default:
        return '#475569';
    }
  }

  function drawCavernBackdrop(ctx, state, w, h) {
    // Deep-crust vertical gradient
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#04070d');
    bg.addColorStop(0.5, '#070d1a');
    bg.addColorStop(1, '#03050a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle rock strata bands
    ctx.save();
    ctx.strokeStyle = 'rgba(30, 47, 74, 0.28)';
    ctx.lineWidth = 1;
    const strataCount = 8;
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

    // Engineering grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.045)';
    ctx.lineWidth = 1;
    const step = 48;
    for (let x = 0; x < w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Shaft depth markers
    ctx.fillStyle = 'rgba(123, 145, 178, 0.35)';
    ctx.font = '10px ui-monospace, Consolas, monospace';
    ctx.fillText('DEPTH -1,408m  //  SECTOR G1408  //  COBALT VEIN B-4', 16, 22);
    ctx.fillText(
      `SEISMIC: ${(state.environment.seismicActivity * 100).toFixed(0)}%   AMBIENT: ${state.environment.ambientTempC.toFixed(1)}°C`,
      16,
      36
    );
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
    const energized = state.electrical.breakerClosed;
    for (const node of state.nodes) {
      const rect = getNodeRect(state, node);
      const midX = (cx + rect.cx) * 0.5;
      const color = node.enabled && energized ? statusColor(node.status) : '#1f2c44';

      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = node.enabled && energized ? 3 : 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(midX, cy);
      ctx.lineTo(midX, rect.cy);
      ctx.lineTo(rect.cx, rect.cy);
      ctx.stroke();

      // Animated current pulse along active conduit
      if (node.enabled && energized) {
        const t = (state.time.simTime * (0.9 + node.loadKW / 320)) % 1;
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
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(px, py, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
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

    // Rotating commutator segments
    ctx.save();
    ctx.rotate(el.rotorAngleRad);
    const segments = 12;
    for (let i = 0; i < segments; i++) {
      const a0 = (i / segments) * Math.PI * 2;
      const a1 = ((i + 0.72) / segments) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(0, 0, radius, a0, a1);
      ctx.arc(0, 0, radius * 0.56, a1, a0, true);
      ctx.closePath();
      if (!el.breakerClosed) {
        ctx.fillStyle = i % 2 === 0 ? '#17253e' : '#0f192b';
      } else if (heatRatio > 0.7) {
        ctx.fillStyle = i % 2 === 0 ? '#b91c1c' : '#1d4ed8';
      } else {
        ctx.fillStyle = i % 2 === 0 ? '#1d4ed8' : '#0ea5e9';
      }
      ctx.fill();
      ctx.strokeStyle = '#060c18';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();

    // Brush contacts left & right
    ctx.fillStyle = el.arcRisk > 0.65 ? '#f59e0b' : '#94a3b8';
    ctx.fillRect(-radius - 20, -10, 14, 20);
    ctx.fillRect(radius + 6, -10, 14, 20);

    // Core readout hub
    ctx.fillStyle = '#060b14';
    ctx.strokeStyle = el.breakerClosed ? '#38bdf8' : '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.46, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#e2ecff';
    ctx.font = 'bold 13px ui-monospace, Consolas, monospace';
    ctx.fillText(`${Math.round(el.commutatorRpm)} RPM`, 0, -2);
    ctx.fillStyle = heatRatio > 0.7 ? '#ef4444' : '#7b91b2';
    ctx.font = '10px ui-monospace, Consolas, monospace';
    ctx.fillText(`${el.coreTempC.toFixed(1)} °C`, 0, 14);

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
    for (const node of state.nodes) {
      const r = getNodeRect(state, node);
      const isHovered = state.ui.hoveredNodeId === node.id;
      const accent = node.enabled && state.electrical.breakerClosed ? statusColor(node.status) : '#334155';

      ctx.save();
      ctx.fillStyle = isHovered ? '#101d35' : '#091120';
      ctx.strokeStyle = isHovered ? '#38bdf8' : accent;
      ctx.lineWidth = isHovered ? 2 : 1.5;
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeRect(r.x, r.y, r.w, r.h);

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
    drawOscilloscope(ctx, state, w, h);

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
