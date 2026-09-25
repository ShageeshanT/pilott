"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Smooth "silk" wave background rendered with a tiny WebGL shader (no three.js).
 * The fold pattern follows the well-known React Bits Silk shader; the colours run through
 * the Pilott palette instead of a single tint. Falls back to the CSS background when WebGL
 * is unavailable, renders a single frame under prefers-reduced-motion, and pauses off-screen.
 */
const VERT = `attribute vec2 a; varying vec2 vUv; void main(){ vUv = a * 0.5 + 0.5; gl_Position = vec4(a, 0.0, 1.0); }`;

const FRAG = `
precision highp float;
varying vec2 vUv;
uniform float uTime;
uniform vec2 uRes;
uniform vec2 uMouse;
uniform float uSpeed;
uniform float uScale;
uniform float uRotation;
uniform float uNoise;
uniform vec3 uA;
uniform vec3 uB;
uniform vec3 uC;
uniform vec3 uD;
const float e = 2.718281828459045;
float noise(vec2 p) { vec2 r = (e * sin(e * p)); return fract(r.x * r.y * (1.0 + p.x)); }
vec2 rot(vec2 uv, float a) { float c = cos(a); float s = sin(a); return mat2(c, -s, s, c) * uv; }
void main() {
  vec2 uv = vUv;
  uv.x *= uRes.x / max(uRes.y, 1.0);
  float rnd = noise(gl_FragCoord.xy);
  vec2 t = rot(uv * uScale, uRotation) + uMouse * 0.12;
  float o = uSpeed * uTime;
  t.y += 0.03 * sin(8.0 * t.x - o);
  float p = 0.6 + 0.4 * sin(5.0 * (t.x + t.y + cos(3.0 * t.x + 5.0 * t.y) + 0.02 * o) + sin(20.0 * (t.x + t.y - 0.1 * o)));
  // Most of the surface stays close to the shadow colour; only the crests light up.
  vec3 col = mix(uA, uB, smoothstep(0.30, 0.70, p));
  col = mix(col, uC, smoothstep(0.74, 0.93, p));
  col = mix(col, uD, smoothstep(0.965, 1.0, p));
  col -= rnd / 15.0 * uNoise;
  gl_FragColor = vec4(col, 1.0);
}`;

const hex = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];

export function Silk({
  className,
  speed = 2.6,
  scale = 0.8,
  rotation = 0.35,
  noise = 0.35,
  colors = ["#0a1024", "#12327f", "#2e8bff", "#ffb35c"],
}: {
  className?: string;
  speed?: number;
  scale?: number;
  rotation?: number;
  noise?: number;
  /** Four stops: shadow (most of the surface), mid, crest highlight, thin peak accent. */
  colors?: [string, string, string, string];
}) {
  const ref = React.useRef<HTMLCanvasElement>(null);

  React.useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
    if (!gl) return;

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) ?? "shader error");
      return sh;
    };
    let program: WebGLProgram;
    try {
      program = gl.createProgram()!;
      gl.attachShader(program, compile(gl.VERTEX_SHADER, VERT));
      gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("link error");
    } catch {
      return;
    }
    gl.useProgram(program);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(program, "a");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const u = (name: string) => gl.getUniformLocation(program, name);
    gl.uniform1f(u("uSpeed"), speed);
    gl.uniform1f(u("uScale"), scale);
    gl.uniform1f(u("uRotation"), rotation);
    gl.uniform1f(u("uNoise"), noise);
    gl.uniform3fv(u("uA"), hex(colors[0]));
    gl.uniform3fv(u("uB"), hex(colors[1]));
    gl.uniform3fv(u("uC"), hex(colors[2]));
    gl.uniform3fv(u("uD"), hex(colors[3]));
    const uTime = u("uTime");
    const uRes = u("uRes");
    const uMouse = u("uMouse");

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const resize = () => {
      const w = Math.max(1, Math.floor(canvas.clientWidth * dpr));
      const h = Math.max(1, Math.floor(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
      gl.uniform2f(uRes, w, h);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    // Gentle parallax toward the pointer, smoothed so it never jitters.
    const target = { x: 0, y: 0 };
    const mouse = { x: 0, y: 0 };
    const onMove = (e: PointerEvent) => {
      target.x = (e.clientX / window.innerWidth - 0.5) * 2;
      target.y = (e.clientY / window.innerHeight - 0.5) * -2;
    };
    window.addEventListener("pointermove", onMove, { passive: true });

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let visible = true;
    let raf = 0;
    const start = performance.now();
    const frame = () => {
      raf = 0;
      if (!visible) return;
      mouse.x += (target.x - mouse.x) * 0.04;
      mouse.y += (target.y - mouse.y) * 0.04;
      gl.uniform2f(uMouse, mouse.x, mouse.y);
      gl.uniform1f(uTime, ((performance.now() - start) / 1000) * 0.1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!reduced && !document.hidden) raf = requestAnimationFrame(frame);
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(frame);
    });
    io.observe(canvas);
    const onVisibility = () => {
      if (!document.hidden && !raf) raf = requestAnimationFrame(frame);
    };
    document.addEventListener("visibilitychange", onVisibility);
    raf = requestAnimationFrame(frame);

    // If the GPU drops the context (tab switching on low-memory devices), stop drawing and let the
    // CSS background show through instead of leaving a frozen frame.
    const onLost = (e: Event) => {
      e.preventDefault();
      visible = false;
    };
    canvas.addEventListener("webglcontextlost", onLost);

    return () => {
      // Never lose the context on purpose: React mounts effects twice in development and the
      // canvas element (and its context) is reused on the second mount.
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("webglcontextlost", onLost);
    };
  }, [speed, scale, rotation, noise, colors]);

  return <canvas ref={ref} aria-hidden className={cn("block size-full", className)} />;
}
