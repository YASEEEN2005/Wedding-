import * as THREE from "three";

/**
 * Lightweight, desktop-only ambient golden stardust particle field.
 * Dynamically imported only when LetterReveal enters view, and fully disposed
 * (geometry, material, renderer, WebGL context) on exit.
 */
export function mountAmbientDust(host: HTMLElement, dprCap: number) {
  const rect = host.getBoundingClientRect();
  const width = Math.max(1, Math.round(rect.width));
  const height = Math.max(1, Math.round(rect.height));

  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: false,
    powerPreference: "low-power",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
  renderer.setSize(width, height, false);
  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 50);
  camera.position.z = 8;

  const count = 48;
  const positions = new Float32Array(count * 3);
  const speeds = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 12;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 7;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 3;
    speeds[i] = 0.25 + Math.random() * 0.45;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));

  const material = new THREE.PointsMaterial({
    color: 0xd99b44,
    size: 0.085,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });

  const points = new THREE.Points(geometry, material);
  scene.add(points);

  let active = true;
  let rafId: number | null = null;
  let destroyed = false;
  let last = performance.now();

  const tick = (now: number) => {
    rafId = null;
    if (destroyed || !active) return;

    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;

    const attr = geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < count; i++) {
      let y = attr.getY(i) + speeds[i] * dt * 0.35;
      if (y > 3.6) y = -3.6;
      attr.setY(i, y);
    }
    attr.needsUpdate = true;
    points.rotation.y += dt * 0.04;

    renderer.render(scene, camera);
    rafId = requestAnimationFrame(tick);
  };

  const resizeObserver = new ResizeObserver(() => {
    if (destroyed) return;
    const r = host.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width));
    const h = Math.max(1, Math.round(r.height));
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  });
  resizeObserver.observe(host);

  rafId = requestAnimationFrame(tick);

  return {
    setActive(on: boolean) {
      if (destroyed) return;
      active = on;
      if (on && rafId === null) {
        last = performance.now();
        rafId = requestAnimationFrame(tick);
      } else if (!on && rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      active = false;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      resizeObserver.disconnect();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
