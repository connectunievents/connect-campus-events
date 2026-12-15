"use client";
import { useEffect, useRef, useState } from "react";

/**
 * The homepage phone: a real 3D iPhone 15 Pro Max ("Apple iPhone 15 Pro Max Black" by Polyman_3D, CC BY 4.0,
 * Draco copy from github.com/adrianhajdin/iphone; see /phone/CREDITS.json). Its screen plays real Connect
 * pages captured at 430 x 932 pt, mapped onto the screen mesh with flipY so the picture tracks the glass exactly.
 * The phone leans toward the pointer (never far enough to show its back) and is only drawn while visible.
 */

const SCREEN_MESH = "xXDHkMplTIDAXLN";
const MAX_YAW = 0.3; // radians, about 17 degrees
const SCREENS = ["event", "explore", "sponsors"] as const;

// Each step: hold a screen, tap (x, y from the top left, 0..1), then move to the next screen.
// kind 0 = push from the right, 1 = sheet from below, 2 = fade.
const LOOP = [
  { s: 0, hold: 2.8, tap: [0.32, 0.957], next: 1, kind: 2 }, // event -> Explore tab
  { s: 1, hold: 2.6, tap: [0.22, 0.2], next: 2, kind: 0 }, // explore -> tap "Music" -> sponsors for music
  { s: 2, hold: 2.8, tap: [0.15, 0.957], next: 0, kind: 2 }, // sponsors -> Home
] as const;
const MOVE = 0.55;
const TAP = 0.35;
const LEN = LOOP.reduce((a, s) => a + s.hold + TAP + MOVE, 0);
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

const VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const FRAG = `
  uniform sampler2D tA, tB; uniform float uKind, uP, uSheen; uniform vec3 uTap; varying vec2 vUv;
  vec4 at(sampler2D t, vec2 xy) { return texture2D(t, vec2(xy.x, 1. - xy.y)); }
  void main() {
    vec2 xy = vec2(vUv.x, 1. - vUv.y);
    vec3 c;
    if (uKind < .5) {
      float e = 1. - uP;
      c = xy.x > e ? at(tB, vec2(xy.x - e, xy.y)).rgb : at(tA, vec2(xy.x + uP * .3, xy.y)).rgb * (1. - .25 * uP);
    } else if (uKind < 1.5) {
      float e = 1. - uP;
      c = xy.y > e ? at(tB, vec2(xy.x, xy.y - e)).rgb : at(tA, xy).rgb * (1. - .45 * uP);
    } else {
      c = mix(at(tA, xy).rgb, at(tB, xy).rgb, uP);
    }
    if (uTap.z >= 0.) {
      vec2 d = (xy - uTap.xy) * vec2(1., 2.17);
      float r = length(d), g = uTap.z;
      c = mix(c, vec3(1.), smoothstep(.06 + g * .05, .03, r) * (1. - g) * .5);
    }
    float b = xy.x + xy.y * .35 - .45 - uSheen * .9;
    c += smoothstep(.0, .25, b) * smoothstep(.55, .25, b) * .05;
    gl_FragColor = vec4(c, 1.);
  }`;

export function Phone3D({ className = "" }: { className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let dead = false;
    let raf = 0;
    let seen = true;
    const cleanups: (() => void)[] = [];

    (async () => {
      const THREE = await import("three");
      const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
      const { DRACOLoader } = await import("three/examples/jsm/loaders/DRACOLoader.js");
      const { RoomEnvironment } = await import("three/examples/jsm/environments/RoomEnvironment.js");
      if (dead || !canvas.current || !box.current) return;

      const renderer = new THREE.WebGLRenderer({ canvas: canvas.current, antialias: true, alpha: true });
      cleanups.push(() => renderer.dispose());
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.outputColorSpace = THREE.SRGBColorSpace;

      const scene = new THREE.Scene();
      const pm = new THREE.PMREMGenerator(renderer);
      scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
      const camera = new THREE.PerspectiveCamera(22, 1, 0.1, 100);
      camera.position.set(0, 0, 9.2);
      const key = new THREE.DirectionalLight(0xffffff, 1.5);
      key.position.set(-3, 4, 5);
      scene.add(key);
      const rim = new THREE.DirectionalLight(0x9fe8bc, 1.6); // brand-tinted rim light along the titanium edge
      rim.position.set(4, 1, -3);
      scene.add(rim);

      const draco = new DRACOLoader();
      draco.setDecoderPath("/draco/");
      const loader = new GLTFLoader();
      loader.setDRACOLoader(draco);
      const [gltf, ...texs] = await Promise.all([
        loader.loadAsync("/phone/iphone15pro.glb"),
        ...SCREENS.map((s) => new THREE.TextureLoader().loadAsync(`/phone/screen-${s}.webp`)),
      ]);
      if (dead) return;

      const model = (gltf as { scene: import("three").Group }).scene;
      const bb = new THREE.Box3().setFromObject(model);
      const size = bb.getSize(new THREE.Vector3());
      const mid = bb.getCenter(new THREE.Vector3());
      const holder = new THREE.Group();
      const inner = new THREE.Group();
      inner.add(model);
      model.position.sub(mid);
      // (lands the phone at about 80% of the canvas height)
      inner.scale.setScalar(2.9 / Math.max(size.x, size.y, size.z));
      holder.add(inner);
      scene.add(holder);

      const textures = texs as import("three").Texture[];
      for (const t of textures) {
        t.colorSpace = THREE.SRGBColorSpace;
        t.flipY = true; // the screen mesh's UVs expect a flipped image, otherwise the page shows upside down
        t.anisotropy = 8;
      }
      const u = {
        tA: { value: textures[0] },
        tB: { value: textures[0] },
        uKind: { value: 0 },
        uP: { value: 0 },
        uTap: { value: new THREE.Vector3(0.5, 0.5, -1) },
        uSheen: { value: 0 },
      };
      const screen = model.getObjectByName(SCREEN_MESH) as import("three").Mesh | undefined;
      if (screen) screen.material = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, toneMapped: false });

      // The model lies on its back: stand it up with the screen toward the camera.
      if (size.y < size.z) inner.rotation.x = Math.PI / 2;
      inner.updateMatrixWorld(true);
      if (screen) {
        const n = new THREE.Vector3();
        screen.getWorldPosition(n);
        const c0 = new THREE.Vector3();
        inner.getWorldPosition(c0);
        if (n.z < c0.z) inner.rotation.y += Math.PI;
      }

      const fit = () => {
        const el = box.current;
        if (!el) return;
        const w = el.clientWidth;
        const h = el.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };
      fit();
      const ro = new ResizeObserver(fit);
      ro.observe(box.current!);
      cleanups.push(() => ro.disconnect());
      try {
        await renderer.compileAsync(scene, camera);
      } catch {}
      if (dead) return;

      const io = new IntersectionObserver(([e]) => {
        seen = e.isIntersecting;
      });
      io.observe(box.current!);
      cleanups.push(() => io.disconnect());

      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      let mx = 0;
      let my = 0;
      const look = (e: PointerEvent) => {
        mx = (e.clientX / window.innerWidth) * 2 - 1;
        my = (e.clientY / window.innerHeight) * 2 - 1;
      };
      window.addEventListener("pointermove", look, { passive: true });
      cleanups.push(() => window.removeEventListener("pointermove", look));

      const screenAt = (t: number) => {
        let x = t % LEN;
        let k = 0;
        while (x > LOOP[k].hold + TAP + MOVE) {
          x -= LOOP[k].hold + TAP + MOVE;
          k++;
        }
        const st = LOOP[k];
        u.tA.value = textures[st.s];
        u.tB.value = textures[LOOP[st.next].s];
        u.uKind.value = st.kind;
        u.uP.value = x < st.hold + TAP ? 0 : ease((x - st.hold - TAP) / MOVE);
        const tt = x - st.hold;
        u.uTap.value.set(st.tap[0], st.tap[1], tt > 0 && tt < TAP + 0.25 ? tt / (TAP + 0.25) : -1);
      };

      let yaw = 0;
      let pitch = 0;
      let last = performance.now();
      const t0 = last;
      let first = true;
      const loop = (now: number) => {
        raf = requestAnimationFrame(loop);
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        if (!seen) return;
        const t = (now - t0) / 1000;
        const ty = reduce ? 0 : MAX_YAW * mx + Math.sin(t * 0.5) * 0.04;
        const tp = reduce ? 0 : 0.1 * my + Math.sin(t * 0.37) * 0.02;
        const k = 1 - Math.exp(-dt * 4);
        yaw += (ty - yaw) * k;
        pitch += (tp - pitch) * k;
        holder.rotation.set(pitch, Math.max(-MAX_YAW, Math.min(MAX_YAW, yaw)), 0);
        holder.position.y = reduce ? 0 : Math.sin(t * 0.9) * 0.03;
        screenAt(reduce ? 0 : t);
        u.uSheen.value = yaw;
        renderer.render(scene, camera);
        if (first) {
          first = false;
          setReady(true);
        }
      };
      raf = requestAnimationFrame(loop);
    })();

    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      cleanups.forEach((f) => f());
    };
  }, []);

  return (
    <div ref={box} className={`relative ${className}`} role="img" aria-label="Connect running on a phone">
      <canvas ref={canvas} className={`block h-full w-full transition-opacity duration-700 ${ready ? "opacity-100" : "opacity-0"}`} />
    </div>
  );
}
