import * as THREE from "three";

export interface Rings3DController {
  setActive: (on: boolean) => void;
  setScrollProgress: (p: number) => void;
  destroy: () => void;
}

/**
 * Creates a soft procedural studio light-box environment texture (0 network requests)
 * so gold & crystal materials reflect warm candlelight + twilight blue highlights.
 */
function createStudioEnv(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0b0e1f);

  const warmPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 10),
    new THREE.MeshBasicMaterial({ color: 0xffd594, side: THREE.DoubleSide })
  );
  warmPanel.position.set(6, 5, 4);
  warmPanel.lookAt(0, 0, 0);
  envScene.add(warmPanel);

  const coolPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 10),
    new THREE.MeshBasicMaterial({ color: 0x8ea8ff, side: THREE.DoubleSide })
  );
  coolPanel.position.set(-7, 3, -3);
  coolPanel.lookAt(0, 0, 0);
  envScene.add(coolPanel);

  const topStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 3),
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
  );
  topStrip.position.set(0, 8, 2);
  topStrip.lookAt(0, 0, 0);
  envScene.add(topStrip);

  const rt = pmrem.fromScene(envScene, 0.04);
  warmPanel.geometry.dispose();
  (warmPanel.material as THREE.Material).dispose();
  coolPanel.geometry.dispose();
  (coolPanel.material as THREE.Material).dispose();
  topStrip.geometry.dispose();
  (topStrip.material as THREE.Material).dispose();
  pmrem.dispose();

  return rt.texture;
}

function createShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, "rgba(5, 6, 14, 0.55)");
  grad.addColorStop(0.5, "rgba(5, 6, 14, 0.22)");
  grad.addColorStop(1, "rgba(5, 6, 14, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

/**
 * Interactive 3D Wedding Rings & Solitaire Showcase following INTERACTIVE_3D_MODEL_GUIDE.md:
 * - Cursor-tracking LERP rotation in mutable state (zero GC allocations)
 * - Harmonic sine-wave floating motion
 * - Scroll-scrubbed separation -> eternal interlock animation
 * - Frameloop freezes completely when off-screen; full GPU disposal on exit
 */
export function mountWeddingRings3D(
  host: HTMLElement,
  dprCap: number
): Rings3DController {
  let rect = host.getBoundingClientRect();
  let width = Math.max(1, Math.round(rect.width));
  let height = Math.max(1, Math.round(rect.height));

  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
  renderer.setSize(width, height, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  renderer.domElement.style.display = "block";
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const envTex = createStudioEnv(renderer);
  scene.environment = envTex;

  const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 40);
  camera.position.set(0, 0.15, 5.2);

  // Studio Three-Point Lighting (per INTERACTIVE_3D_MODEL_GUIDE.md)
  const ambient = new THREE.AmbientLight(0xd8cff0, 0.28);
  scene.add(ambient);

  const keyCool = new THREE.DirectionalLight(0x9ab8ff, 1.8);
  keyCool.position.set(0, 1, 5);
  scene.add(keyCool);

  const warmSpot = new THREE.SpotLight(0xffbe55, 24, 24, 0.55, 1);
  warmSpot.position.set(-7, 5, 5);
  scene.add(warmSpot);

  const rimSpot = new THREE.SpotLight(0xb8a3f2, 22, 24, 0.55, 1);
  rimSpot.position.set(8, 6, -6);
  scene.add(rimSpot);

  const overheadSpot = new THREE.SpotLight(0xffffff, 14, 20, 0.4, 1);
  overheadSpot.position.set(0, 8, 1);
  scene.add(overheadSpot);

  // Root floating/cursor-tracking group
  const rootGroup = new THREE.Group();
  scene.add(rootGroup);

  const disposables: Array<{ dispose: () => void }> = [];

  // Shared gold materials
  const goldMatA = new THREE.MeshStandardMaterial({
    color: 0xebc070,
    metalness: 0.94,
    roughness: 0.14,
    envMapIntensity: 1.5,
  });
  const goldMatB = new THREE.MeshStandardMaterial({
    color: 0xf4dcab,
    metalness: 0.95,
    roughness: 0.11,
    envMapIntensity: 1.65,
  });
  const diamondMat = new THREE.MeshPhysicalMaterial({
    color: 0xf7f2ff,
    metalness: 0.08,
    roughness: 0.02,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    iridescence: 0.9,
    iridescenceIOR: 1.45,
    envMapIntensity: 2.3,
  });
  disposables.push(goldMatA, goldMatB, diamondMat);

  // Ring A (classic sculpted band)
  const ringAGeo = new THREE.TorusGeometry(0.98, 0.135, 36, 96);
  disposables.push(ringAGeo);
  const ringA = new THREE.Mesh(ringAGeo, goldMatA);
  rootGroup.add(ringA);

  // Ring B (engagement solitaire band + prongs + crystal)
  const ringBGroup = new THREE.Group();
  const ringBGeo = new THREE.TorusGeometry(0.92, 0.115, 36, 96);
  const crownGeo = new THREE.CylinderGeometry(0.14, 0.08, 0.14, 6);
  const gemGeo = new THREE.OctahedronGeometry(0.21, 1);
  disposables.push(ringBGeo, crownGeo, gemGeo);

  const ringBMesh = new THREE.Mesh(ringBGeo, goldMatB);
  const crownMesh = new THREE.Mesh(crownGeo, goldMatB);
  crownMesh.position.set(0, 1.02, 0);

  const gemMesh = new THREE.Mesh(gemGeo, diamondMat);
  gemMesh.position.set(0, 1.18, 0);
  gemMesh.scale.set(1, 0.78, 1);

  ringBGroup.add(ringBMesh, crownMesh, gemMesh);
  rootGroup.add(ringBGroup);

  // Delicate celestial orbital hairlines
  const haloGeo = new THREE.TorusGeometry(1.92, 0.008, 10, 108);
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xe5b368,
    transparent: true,
    opacity: 0.34,
  });
  disposables.push(haloGeo, haloMat);
  const halo1 = new THREE.Mesh(haloGeo, haloMat);
  halo1.rotation.set(Math.PI / 2.6, 0.25, 0);
  const halo2 = new THREE.Mesh(haloGeo, haloMat);
  halo2.rotation.set(-Math.PI / 3.1, -0.35, 0.2);
  halo2.scale.setScalar(1.12);
  rootGroup.add(halo1, halo2);

  // Floating stardust motes around the rings
  const dustCount = 44;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    const a = (i / dustCount) * Math.PI * 2;
    const r = 1.45 + Math.random() * 1.15;
    dustPositions[i * 3] = Math.cos(a) * r;
    dustPositions[i * 3 + 1] = (Math.random() - 0.5) * 1.8;
    dustPositions[i * 3 + 2] = Math.sin(a) * r;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xf4d69c,
    size: 0.045,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
  disposables.push(dustGeo, dustMat);
  const dust = new THREE.Points(dustGeo, dustMat);
  rootGroup.add(dust);

  // Soft ground contact shadow (zero-cost canvas gradient)
  const shadowTex = createShadowTexture();
  const shadowGeo = new THREE.PlaneGeometry(3.4, 1.4);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  });
  disposables.push(shadowTex, shadowGeo, shadowMat);
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(0, -1.48, 0);
  scene.add(shadowPlane);

  // Mutable tracking state (zero GC allocations during mousemove / frame loop)
  const targetRot = { x: 0, y: 0 };
  let dragYaw = 0;
  let dragging = false;
  let lastDragX = 0;
  let scrollProgress = 0.5;
  let smoothedScroll = 0.5;

  // Cached canvas center updated via ResizeObserver (no layout thrash on mousemove!)
  let centerX = rect.left + rect.width * 0.5;
  let centerY = rect.top + rect.height * 0.5;

  const updateMetrics = () => {
    rect = host.getBoundingClientRect();
    width = Math.max(1, Math.round(rect.width));
    height = Math.max(1, Math.round(rect.height));
    centerX = rect.left + rect.width * 0.5;
    centerY = rect.top + rect.height * 0.5;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  };

  const resizeObs = new ResizeObserver(updateMetrics);
  resizeObs.observe(host);

  const onMouseMove = (e: MouseEvent) => {
    if (dragging) {
      dragYaw += (e.clientX - lastDragX) * 0.008;
      lastDragX = e.clientX;
      return;
    }
    const limitYaw = Math.PI / 5;
    const limitPitch = Math.PI / 7;
    const rawYaw = (e.clientX - centerX) * 0.0011;
    const rawPitch = (e.clientY - centerY) * 0.0009;
    targetRot.x = Math.max(-limitYaw, Math.min(limitYaw, rawYaw));
    targetRot.y = Math.max(-limitPitch, Math.min(limitPitch, rawPitch));
  };

  const onPointerDown = (e: PointerEvent) => {
    dragging = true;
    lastDragX = e.clientX;
  };
  const onPointerUp = () => {
    dragging = false;
  };

  window.addEventListener("mousemove", onMouseMove, { passive: true });
  host.addEventListener("pointerdown", onPointerDown, { passive: true });
  window.addEventListener("pointerup", onPointerUp, { passive: true });

  let active = true;
  let destroyed = false;
  let rafId: number | null = null;
  let elapsed = 0;
  let lastNow = performance.now();

  const renderFrame = (now: number) => {
    rafId = null;
    if (destroyed || !active) return;

    const dt = Math.min((now - lastNow) / 1000, 0.05);
    lastNow = now;
    elapsed += dt;

    // Smooth scroll interpolation
    smoothedScroll += (scrollProgress - smoothedScroll) * 0.1;

    // Scroll-driven interlock: rings glide from separated (0) to interlocked (1)
    const lock = Math.min(1, Math.max(0, smoothedScroll * 1.25));
    const sep = (1 - lock) * 0.68;

    ringA.position.set(-0.34 - sep, -0.06, 0.05);
    ringA.rotation.set(0.38, 0.42 + (1 - lock) * 0.5, -0.32);

    ringBGroup.position.set(0.34 + sep, 0.08, -0.05);
    ringBGroup.rotation.set(-0.28, -0.35 - (1 - lock) * 0.5, 0.42);

    // Cursor LERP + scroll showcase orbit + harmonic floating motion
    const baseYaw = (smoothedScroll - 0.5) * 1.15 + dragYaw;
    rootGroup.rotation.y += (baseYaw + targetRot.x - rootGroup.rotation.y) * 0.085;
    rootGroup.rotation.x += (targetRot.y - rootGroup.rotation.x) * 0.085;
    rootGroup.position.y = Math.sin(elapsed * 1.8) * 0.1;

    // Subtle halo & stardust drift
    halo1.rotation.z = elapsed * 0.18;
    halo2.rotation.z = -elapsed * 0.14;
    dust.rotation.y = elapsed * 0.09;
    gemMesh.rotation.y = elapsed * 0.45;

    renderer.render(scene, camera);
    rafId = requestAnimationFrame(renderFrame);
  };

  rafId = requestAnimationFrame(renderFrame);

  return {
    setActive(on: boolean) {
      if (destroyed) return;
      active = on;
      if (on && rafId === null) {
        updateMetrics();
        lastNow = performance.now();
        rafId = requestAnimationFrame(renderFrame);
      } else if (!on && rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    },
    setScrollProgress(p: number) {
      scrollProgress = Math.min(1, Math.max(0, p));
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      active = false;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      window.removeEventListener("mousemove", onMouseMove);
      host.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup", onPointerUp);
      resizeObs.disconnect();

      disposables.forEach((d) => d.dispose());
      envTex.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
