interface Node3D {
  bx: number;
  by: number;
  bz: number;
  ox: number;
  oy: number;
  vx: number;
  vy: number;
  size: number;
  layer: number; // 0 = outer shell, 1 = inner core
}

export function mount(canvas: HTMLCanvasElement, onReady: () => void): () => void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};

  const parent = canvas.parentElement ?? canvas;

  // Build JARVIS-style dual-layer holographic neural sphere (outer shell + dense inner core)
  const nodes: Node3D[] = [];
  const golden = Math.PI * (3 - Math.sqrt(5));

  const OUTER = 200;
  for (let i = 0; i < OUTER; i++) {
    const y = 1 - (i / (OUTER - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const t = golden * i;
    nodes.push({
      bx: Math.cos(t) * r,
      by: y,
      bz: Math.sin(t) * r,
      ox: 0,
      oy: 0,
      vx: 0,
      vy: 0,
      size: 1.1 + (i % 4) * 0.35,
      layer: 0,
    });
  }

  const INNER = 85;
  for (let i = 0; i < INNER; i++) {
    const y = 1 - (i / (INNER - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y)) * 0.56;
    const t = golden * i * 1.3;
    nodes.push({
      bx: Math.cos(t) * r,
      by: y * 0.56,
      bz: Math.sin(t) * r,
      ox: 0,
      oy: 0,
      vx: 0,
      vy: 0,
      size: 1.35 + (i % 3) * 0.4,
      layer: 1,
    });
  }

  let width = 0;
  let height = 0;
  let dpr = 1;
  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  let pointerX = -9999;
  let pointerY = -9999;
  let pointerActive = false;

  const onPointerMove = (event: PointerEvent) => {
    const rect = parent.getBoundingClientRect();
    pointerX = event.clientX - rect.left;
    pointerY = event.clientY - rect.top;
    pointerActive = true;
  };
  const onPointerLeave = () => {
    pointerActive = false;
  };
  parent.addEventListener("pointermove", onPointerMove);
  parent.addEventListener("pointerleave", onPointerLeave);

  let running = true;
  let visible = true;
  let ready = false;
  let frame = 0;
  const started = performance.now();

  const vis = new IntersectionObserver(
    (entries) => {
      visible = entries.some((e) => e.isIntersecting);
    },
    { threshold: 0.05 },
  );
  vis.observe(parent);

  const tick = (now: number) => {
    if (!running) return;
    frame = requestAnimationFrame(tick);
    if (!visible || document.hidden) return;

    const t = (now - started) / 1000;
    const isLight = document.documentElement.classList.contains("light");

    ctx.clearRect(0, 0, width, height);

    const cx = width * 0.48;
    const cy = height * 0.48;
    const baseR = Math.min(width, height) * 0.35;

    // Subtle JARVIS core pulse glow
    const pulse = 1 + Math.sin(t * 2.1) * 0.04;
    const coreGlow = ctx.createRadialGradient(cx, cy, baseR * 0.04, cx, cy, baseR * 1.15 * pulse);
    if (isLight) {
      coreGlow.addColorStop(0, "rgba(43, 108, 176, 0.14)");
      coreGlow.addColorStop(0.5, "rgba(43, 108, 176, 0.04)");
      coreGlow.addColorStop(1, "rgba(247, 247, 245, 0)");
    } else {
      coreGlow.addColorStop(0, "rgba(140, 200, 255, 0.22)");
      coreGlow.addColorStop(0.45, "rgba(140, 200, 255, 0.06)");
      coreGlow.addColorStop(1, "rgba(9, 10, 13, 0)");
    }
    ctx.fillStyle = coreGlow;
    ctx.beginPath();
    ctx.arc(cx, cy, baseR * 1.15 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Two crisp holographic HUD rings (slow autonomous rotation, never tilted by cursor)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = isLight ? "rgba(43, 108, 176, 0.18)" : "rgba(140, 200, 255, 0.16)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, 0, baseR * 1.14, baseR * 0.34, t * 0.12, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([4, 8]);
    ctx.strokeStyle = isLight ? "rgba(17, 18, 20, 0.14)" : "rgba(244, 245, 247, 0.14)";
    ctx.beginPath();
    ctx.ellipse(0, 0, baseR * 1.06, baseR * 0.52, -t * 0.09 + 0.8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Gentle autonomous rotation only; cursor parts particles directly as you move through
    const rotY = t * 0.2;
    const rotX = 0.24 + Math.sin(t * 0.35) * 0.08;
    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);
    const cosX = Math.cos(rotX);
    const sinX = Math.sin(rotX);

    const projected: { x: number; y: number; z: number; size: number; excite: number; layer: number }[] = [];

    for (const n of nodes) {
      const dir = n.layer === 1 ? -1 : 1;
      const cyRot = dir === 1 ? cosY : Math.cos(-rotY * 1.35);
      const syRot = dir === 1 ? sinY : Math.sin(-rotY * 1.35);

      const rx = n.bx * cyRot - n.bz * syRot;
      const rz1 = n.bx * syRot + n.bz * cyRot;
      const ry = n.by * cosX - rz1 * sinX;
      const rz = n.by * sinX + rz1 * cosX;

      const persp = 3.1 / (3.1 - rz);
      let px = cx + rx * baseR * persp;
      let py = cy + ry * baseR * persp;

      // Cursor moves THROUGH the particles: direct radial parting + luminous excitation
      let excite = 0;
      if (pointerActive) {
        const dx = px + n.ox - pointerX;
        const dy = py + n.oy - pointerY;
        const dist = Math.hypot(dx, dy);
        const radius = 88;
        if (dist < radius && dist > 0.1) {
          excite = 1 - dist / radius;
          const push = excite * excite * 4.8;
          n.vx += (dx / dist) * push;
          n.vy += (dy / dist) * push;
        }
      }

      // Smooth spring return after cursor passes through
      n.vx += -n.ox * 0.09;
      n.vy += -n.oy * 0.09;
      n.vx *= 0.82;
      n.vy *= 0.82;
      n.ox += n.vx;
      n.oy += n.vy;

      px += n.ox;
      py += n.oy;

      projected.push({ x: px, y: py, z: rz, size: n.size * persp, excite, layer: n.layer });
    }

    // Draw crisp JARVIS neural mesh links between nearby nodes
    ctx.lineWidth = 0.75;
    const maxLink = baseR * 0.27;
    for (let i = 0; i < projected.length; i++) {
      const a = projected[i];
      if (a.z < -0.35) continue;
      for (let j = i + 1; j < projected.length; j++) {
        const b = projected[j];
        if (b.z < -0.35) continue;
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const d = Math.hypot(dx, dy);
        if (d < maxLink) {
          const near = Math.max(a.excite, b.excite);
          const alpha = (1 - d / maxLink) * (0.2 + near * 0.5);
          if (isLight) {
            ctx.strokeStyle = `rgba(43, 108, 176, ${alpha.toFixed(3)})`;
          } else {
            ctx.strokeStyle = near > 0.15
              ? `rgba(140, 200, 255, ${alpha.toFixed(3)})`
              : `rgba(210, 224, 245, ${(alpha * 0.85).toFixed(3)})`;
          }
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    }

    // Draw glowing particle nodes
    for (const p of projected) {
      const depth = Math.max(0.18, Math.min(1, (p.z + 1) * 0.55));
      const alpha = Math.min(1, depth * 0.85 + p.excite * 0.4);
      if (isLight) {
        ctx.fillStyle = p.layer === 1 || p.excite > 0.2
          ? `rgba(43, 108, 176, ${alpha.toFixed(3)})`
          : `rgba(17, 18, 20, ${(alpha * 0.7).toFixed(3)})`;
      } else {
        ctx.fillStyle = p.layer === 1 || p.excite > 0.15
          ? `rgba(140, 200, 255, ${alpha.toFixed(3)})`
          : `rgba(244, 245, 247, ${alpha.toFixed(3)})`;
      }
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size + p.excite * 1.1, 0, Math.PI * 2);
      ctx.fill();
    }

    if (!ready) {
      ready = true;
      onReady();
    }
  };

  frame = requestAnimationFrame(tick);

  return () => {
    running = false;
    cancelAnimationFrame(frame);
    observer.disconnect();
    vis.disconnect();
    parent.removeEventListener("pointermove", onPointerMove);
    parent.removeEventListener("pointerleave", onPointerLeave);
  };
}
