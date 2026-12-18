import { useEffect, useRef } from "react";
import { FRAG, VERT } from "./shader.js";

/* Cascada de seda sobre <canvas> (WebGL1).
   Estrategia de coste:
   - un triángulo, un programa, un búfer: se crean una vez y se reutilizan;
   - resolución interna adaptativa (escala × DPR ≤ 1,5) que baja sola si los fotogramas tardan;
   - tope de ~30 fps: la seda se mueve despacio, no necesita más;
   - se detiene con la pestaña oculta, fuera de pantalla, sin actividad (45 s) o en pausa del usuario;
   - con prefers-reduced-motion pinta un único fotograma y no abre ningún bucle;
   - sin WebGL o con el contexto perdido avisa por onStatus("fallback") y la página muestra el SVG. */

const FRAME_MS = 31;               // ≈ 30 fps (los ticks de 60 Hz caen cada 33 ms)
const IDLE_MS = 45000;
const STATIC_T = 6.5;              // fotograma elegido para movimiento reducido
const REVEAL_MS = 1300;
const SCALES = [1, 0.8, 0.64, 0.5, 0.4];

const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);

/* La compilación se lanza sin consultar su estado: preguntar "¿compiló?" bloquea el hilo principal
   hasta que el controlador termina (medido: ≈500 ms de TBT con CPU lenta). Con
   KHR_parallel_shader_compile se sondea COMPLETION_STATUS sin bloquear; sin ella, se difiere a reposo. */
function launchProgram(gl) {
  const make = (type, src) => { const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh); return sh; };
  const vs = make(gl.VERTEX_SHADER, VERT);
  const fs = make(gl.FRAGMENT_SHADER, FRAG);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.bindAttribLocation(prog, 0, "aPos");
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  return prog;
}

export default function SilkScene({ paused = false, onStatus }) {
  const canvasRef = useRef(null);
  const pausedRef = useRef(paused);
  const wakeRef = useRef(() => {});
  pausedRef.current = paused;

  useEffect(() => { wakeRef.current(); }, [paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const reduceQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const coarse = window.matchMedia?.("(pointer: coarse)")?.matches ?? false;
    const finePointer = window.matchMedia?.("(hover: hover) and (pointer: fine)")?.matches ?? false;

    let gl = null;
    try {
      gl = canvas.getContext("webgl", {
        alpha: false, antialias: false, depth: false, stencil: false,
        powerPreference: "low-power", preserveDrawingBuffer: false, desynchronized: true,
      });
    } catch { gl = null; }
    if (!gl) { onStatus?.("fallback"); return undefined; }

    let disposed = false;
    let teardown = () => {};
    let pollId = 0;
    let idleId = 0;
    const program = launchProgram(gl);
    const parallel = gl.getExtension("KHR_parallel_shader_compile");
    // El tiempo se envuelve para no perder precisión en el shader, pero las frecuencias de la seda no son
    // periódicas con ese ciclo: al envolver, la tela salta. Con precisión alta (casi todos los equipos)
    // se envuelve a la hora; como el bucle se pausa tras 45 s sin actividad, en la práctica no se alcanza.
    const highp = (gl.getShaderPrecisionFormat?.(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT)?.precision ?? 0) >= 23;
    const TIME_WRAP = highp ? 3600 : 600;

    const whenCompiled = (go) => {
      if (parallel) {
        const poll = () => {
          pollId = 0;
          if (disposed) return;
          if (gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) go();
          else pollId = requestAnimationFrame(poll);
        };
        pollId = requestAnimationFrame(poll);
      } else if (typeof requestIdleCallback === "function") {
        idleId = requestIdleCallback(() => { idleId = 0; if (!disposed) go(); }, { timeout: 600 });
      } else {
        idleId = window.setTimeout(() => { idleId = 0; if (!disposed) go(); }, 120);
      }
    };

    whenCompiled(() => {
    let buffer;
    try {
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || "program");
      buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.useProgram(program);
    } catch (error) {
      if (import.meta.env.DEV) console.warn("[P.P.S.] Silk:", error.message);
      onStatus?.("fallback");
      return;
    }

    const U = {};
    for (const name of ["uRes", "uTime", "uPtr", "uReveal", "uView", "uDust"]) U[name] = gl.getUniformLocation(program, name);

    // Calidad inicial: más baja en táctil/pantallas estrechas. Solo baja, nunca sube (sin oscilar).
    let level = coarse || window.innerWidth < 700 ? 2 : 1;
    let cssW = 1; let cssH = 1; let view = [1, 0, 0, 1];
    const dprCap = () => Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      cssW = Math.max(1, canvas.clientWidth);
      cssH = Math.max(1, canvas.clientHeight);
      const k = dprCap() * SCALES[level];
      const w = Math.max(2, Math.round(cssW * k));
      const h = Math.max(2, Math.round(cssH * k));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h);
      // Encuadre: apaisado = la cinta ocupa el alto; vertical = ancho, y sube a la parte alta.
      const landscape = cssW / cssH >= 1;
      const ppuCss = landscape ? cssH * 0.95 : cssW * 0.8;
      const ppu = ppuCss * k;                         // píxeles de búfer por unidad
      const offY = landscape ? 0.0 : -(0.5 - 0.34) * (cssH * k) / ppu;
      const offX = landscape ? 0.06 : 0.0;
      view = [ppu, offX, offY, 1 / ppu];
      gl.uniform2f(U.uRes, w, h);
      gl.uniform4f(U.uView, view[0], view[1], view[2], view[3]);
      gl.uniform1f(U.uDust, level >= 3 ? 0.55 : 1.0);
    };

    // Estado de ejecución
    const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
    let raf = 0;
    let startedAt = performance.now();
    let revealMs = 0;               // avanza con el tiempo simulado: pausar a mitad no lo salta
    let lastDraw = 0;
    let lastInput = startedAt;
    let visible = true;
    let docVisible = document.visibilityState !== "hidden";
    let lost = false;
    let simTime = 0;                // segundos de seda; solo avanza mientras corre
    let lastTick = startedAt;
    let slowCount = 0;
    let dtSum = 0; let dtN = 0;
    const stats = { frames: 0, avgMs: 0, level };

    const reduced = () => !!reduceQuery?.matches;

    const draw = (now, revealOverride) => {
      if (lost) return;
      const dt = Math.min(0.1, Math.max(0, (now - lastTick) / 1000));
      lastTick = now;
      simTime = (simTime + dt) % TIME_WRAP;
      // Puntero suavizado (sin re-render de React)
      ptr.x += (ptr.tx - ptr.x) * 0.06;
      ptr.y += (ptr.ty - ptr.y) * 0.06;
      if (revealOverride === undefined) revealMs += dt * 1000;
      const reveal = revealOverride ?? easeOutCubic(Math.min(1, revealMs / REVEAL_MS));
      gl.uniform1f(U.uTime, reduced() ? STATIC_T : simTime + 3.0);
      gl.uniform2f(U.uPtr, ptr.x, ptr.y);
      gl.uniform1f(U.uReveal, reveal);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const shouldRun = () => !reduced() && !pausedRef.current && visible && docVisible && !lost
      && performance.now() - lastInput < IDLE_MS;

    const adapt = (frameDt) => {
      // Solo se mide el intervalo entre fotogramas realmente dibujados.
      dtSum += frameDt; dtN += 1;
      if (stats.frames < 30) return;          // el calentamiento del shader no cuenta
      if (dtN < 24) return;
      const avg = dtSum / dtN;
      dtSum = 0; dtN = 0;
      stats.avgMs = avg;
      if (avg > 44 && level < SCALES.length - 1) { slowCount += 1; } else slowCount = 0;
      if (slowCount >= 1) {
        level += 1; slowCount = 0; stats.level = level; resize(); draw(performance.now());
      }
    };

    const tick = (now) => {
      raf = 0;
      if (!shouldRun()) return;
      if (now - lastDraw >= FRAME_MS) {
        const frameDt = now - lastDraw;
        lastDraw = now;
        draw(now);
        stats.frames += 1;
        if (frameDt < 250) adapt(frameDt);
      }
      raf = requestAnimationFrame(tick);
    };

    const wake = () => {
      if (reduced() || raf || !shouldRun()) return;
      lastTick = performance.now();
      raf = requestAnimationFrame(tick);
    };
    wakeRef.current = wake;

    function renderStill() {
      if (lost) return;
      resize();
      draw(performance.now(), 1);
    }

    // Primer fotograma y señal de "listo" (la página funde el póster)
    resize();
    draw(startedAt, reduced() ? 1 : 0);
    onStatus?.(reduced() ? "static" : "live");
    wake();

    // Eventos
    const onResize = () => { resize(); draw(performance.now(), reduced() ? 1 : undefined); };
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(onResize) : null;
    ro?.observe(canvas);
    if (!ro) window.addEventListener("resize", onResize);

    const io = typeof IntersectionObserver !== "undefined"
      ? new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) wake(); }, { threshold: 0 })
      : null;
    io?.observe(canvas);

    const onVisibility = () => { docVisible = document.visibilityState !== "hidden"; if (docVisible) wake(); };
    document.addEventListener("visibilitychange", onVisibility);

    const onActivity = () => { if (reduced()) return; lastInput = performance.now(); if (!raf) wake(); };
    const onMove = (event) => {
      if (finePointer && !reduced()) {
        ptr.tx = (event.clientX / window.innerWidth) * 2 - 1;
        ptr.ty = -((event.clientY / window.innerHeight) * 2 - 1);
      }
      onActivity();
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("keydown", onActivity);
    window.addEventListener("touchstart", onActivity, { passive: true });
    window.addEventListener("scroll", onActivity, { passive: true });

    const onReduceChange = () => { if (reduced()) { if (raf) cancelAnimationFrame(raf); raf = 0; renderStill(); onStatus?.("static"); } else { revealMs = 0; onStatus?.("live"); wake(); } };
    reduceQuery?.addEventListener?.("change", onReduceChange);

    const onLost = (event) => { event.preventDefault(); lost = true; if (raf) cancelAnimationFrame(raf); raf = 0; onStatus?.("fallback"); };
    canvas.addEventListener("webglcontextlost", onLost);

    // Solo desarrollo: lectura de coste real para las mediciones del informe.
    if (import.meta.env.DEV) {
      window.__silk = {
        stats,
        /* Coste de GPU/CPU por fotograma a una escala dada, bloqueando con readPixels. */
        bench(scaleIndex = level, frames = 120) {
          const prev = level; level = scaleIndex; resize();
          const px = new Uint8Array(4);
          const t0 = performance.now();
          for (let i = 0; i < frames; i += 1) { draw(t0 + i * 33, 1); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
          const ms = (performance.now() - t0) / frames;
          const out = { scaleIndex, scale: SCALES[scaleIndex], buffer: `${canvas.width}x${canvas.height}`, msPerFrame: +ms.toFixed(2) };
          level = prev; resize();
          return out;
        },
      };
    }

    teardown = () => {
      wakeRef.current = () => {};
      if (raf) cancelAnimationFrame(raf);
      raf = 0; lost = true;
      ro?.disconnect(); if (!ro) window.removeEventListener("resize", onResize);
      io?.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("keydown", onActivity);
      window.removeEventListener("touchstart", onActivity);
      window.removeEventListener("scroll", onActivity);
      reduceQuery?.removeEventListener?.("change", onReduceChange);
      canvas.removeEventListener("webglcontextlost", onLost);
      gl.deleteBuffer(buffer);
      if (import.meta.env.DEV) delete window.__silk;
    };
    });

    return () => {
      disposed = true;
      if (pollId) cancelAnimationFrame(pollId);
      if (idleId) { if (typeof cancelIdleCallback === "function") cancelIdleCallback(idleId); else clearTimeout(idleId); }
      teardown();
      gl.deleteProgram(program);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <canvas ref={canvasRef} className="silk-canvas" aria-hidden="true" />;
}
