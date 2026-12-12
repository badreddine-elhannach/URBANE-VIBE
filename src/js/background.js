import gsap from 'gsap';

export function initAmbientBackground() {
  const canvas = document.getElementById('ambient-canvas');
  if (!canvas) return () => {};

  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let width = window.innerWidth;
  let height = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  const resize = () => {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  resize();

  const motes = Array.from({ length: 48 }, (_, idx) => ({
    x: (idx * 97) % Math.max(width, 320),
    y: (idx * 173) % Math.max(height, 320),
    radius: idx % 7 === 0 ? 1.8 : 0.8 + (idx % 3) * 0.45,
    vx: ((idx % 5) - 2) * 0.08 + 0.04,
    vy: -0.1 - (idx % 4) * 0.06,
    isAcid: idx % 7 === 0,
    phase: idx * 0.7,
  }));

  let mouseX = 0;
  let mouseY = 0;
  let targetMouseX = 0;
  let targetMouseY = 0;

  const onPointerMove = (e) => {
    targetMouseX = (e.clientX / Math.max(width, 1) - 0.5) * 32;
    targetMouseY = (e.clientY / Math.max(height, 1) - 0.5) * 24;
  };

  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', onPointerMove, { passive: true });

  let gsapCtx = null;
  if (!reducedMotion) {
    gsapCtx = gsap.context(() => {
      gsap.to('.ambient-orb-slate', {
        x: 65,
        y: 45,
        scale: 1.08,
        duration: 14,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
      });
      gsap.to('.ambient-orb-acid', {
        x: -70,
        y: -50,
        scale: 1.12,
        duration: 17,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
      });
      gsap.to('.ambient-beam', {
        x: 90,
        opacity: 0.72,
        duration: 11,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
      });
    });
  }

  let rafId = 0;
  const startTime = performance.now();

  const drawFrame = (now) => {
    const t = (now - startTime) * 0.001;
    mouseX += (targetMouseX - mouseX) * 0.04;
    mouseY += (targetMouseY - mouseY) * 0.04;

    ctx.clearRect(0, 0, width, height);

    // 1. Drifting architectural wireframe grid
    const gridSize = 68;
    const offsetX = ((t * 9) % gridSize) + mouseX * 0.35;
    const offsetY = ((t * 6) % gridSize) + mouseY * 0.35;

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = -gridSize + (offsetX % gridSize); x < width + gridSize; x += gridSize) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = -gridSize + (offsetY % gridSize); y < height + gridSize; y += gridSize) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    // 2. Kinetic Bezier ribbons
    const ribbons = [
      { yFrac: 0.28, amp: 44, freq: 0.0022, speed: 0.45, color: 'rgba(255, 255, 255, 0.09)', width: 1.2 },
      { yFrac: 0.56, amp: 56, freq: 0.0018, speed: -0.36, color: 'rgba(163, 255, 18, 0.14)', width: 1.4 },
      { yFrac: 0.78, amp: 36, freq: 0.0026, speed: 0.28, color: 'rgba(255, 255, 255, 0.065)', width: 1 },
    ];

    ribbons.forEach((ribbon, rIdx) => {
      const baseY = height * ribbon.yFrac + mouseY * (0.25 + rIdx * 0.1);
      ctx.strokeStyle = ribbon.color;
      ctx.lineWidth = ribbon.width;
      ctx.beginPath();
      for (let x = 0; x <= width; x += 28) {
        const y =
          baseY +
          Math.sin(x * ribbon.freq + t * ribbon.speed + rIdx) * ribbon.amp +
          Math.cos(x * ribbon.freq * 0.5 - t * 0.3) * (ribbon.amp * 0.4);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    });

    // 3. Drifting atmospheric dust motes
    motes.forEach((mote) => {
      if (!reducedMotion) {
        mote.x += mote.vx + Math.sin(t * 0.4 + mote.phase) * 0.05;
        mote.y += mote.vy;
        if (mote.y < -12) {
          mote.y = height + 12;
          mote.x = (mote.x + 137) % Math.max(width, 320);
        }
        if (mote.x > width + 12) mote.x = -12;
        if (mote.x < -12) mote.x = width + 12;
      }

      const px = mote.x + mouseX * (mote.isAcid ? 0.65 : 0.3);
      const py = mote.y + mouseY * (mote.isAcid ? 0.65 : 0.3);
      const alpha = mote.isAcid
        ? 0.32 + Math.sin(t * 1.4 + mote.phase) * 0.18
        : 0.16 + Math.sin(t + mote.phase) * 0.08;

      ctx.fillStyle = mote.isAcid
        ? `rgba(163, 255, 18, ${alpha.toFixed(3)})`
        : `rgba(244, 244, 245, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px, py, mote.radius, 0, Math.PI * 2);
      ctx.fill();
    });

    if (!reducedMotion) {
      rafId = window.requestAnimationFrame(drawFrame);
    }
  };

  drawFrame(startTime);

  return () => {
    if (rafId) window.cancelAnimationFrame(rafId);
    window.removeEventListener('resize', resize);
    window.removeEventListener('pointermove', onPointerMove);
    if (gsapCtx) gsapCtx.revert();
  };
}
