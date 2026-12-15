import * as THREE from "three";

export interface MusicBox3DController {
  setActive: (on: boolean) => void;
  setScrollProgress: (p: number) => void;
  destroy: () => void;
}

function createStudioEnv(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x161b3a);

  const warmPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 10),
    new THREE.MeshBasicMaterial({ color: 0xffdea6, side: THREE.DoubleSide })
  );
  warmPanel.position.set(6, 5, 5);
  warmPanel.lookAt(0, 0, 0);
  envScene.add(warmPanel);

  const lilacPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 10),
    new THREE.MeshBasicMaterial({ color: 0xcab6f2, side: THREE.DoubleSide })
  );
  lilacPanel.position.set(-7, 4, -2);
  lilacPanel.lookAt(0, 0, 0);
  envScene.add(lilacPanel);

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
  lilacPanel.geometry.dispose();
  (lilacPanel.material as THREE.Material).dispose();
  topStrip.geometry.dispose();
  (topStrip.material as THREE.Material).dispose();
  pmrem.dispose();
  return rt.texture;
}

function createShadowTex(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0, "rgba(10, 9, 28, 0.6)");
  g.addColorStop(0.55, "rgba(10, 9, 28, 0.22)");
  g.addColorStop(1, "rgba(10, 9, 28, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/**
 * Interactive 3D Pearl Music Box & Interlocked Gold Wedding Rings
 * following INTERACTIVE_3D_MODEL_GUIDE.md:
 * - Studio 3-point lighting + procedural PMREM reflections
 * - Cursor-tracking LERP rotation in mutable state (zero GC allocations)
 * - Scroll-scrubbed turntable rotation + ring interlock elevation
 * - Harmonic sine-wave floating motion
 * - Frameloop freezes completely when off-screen; full GPU disposal on exit
 */
export function mountMusicBox3D(
  host: HTMLElement,
  dprCap: number
): MusicBox3DController {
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
  camera.position.set(0, 0.95, 5.1);
  camera.lookAt(0, -0.05, 0);

  // Studio Three-Point Lighting
  scene.add(new THREE.AmbientLight(0xd9cff2, 0.35));

  const coolFill = new THREE.DirectionalLight(0xa3bfff, 1.75);
  coolFill.position.set(0, 1.5, 5);
  scene.add(coolFill);

  const warmKey = new THREE.SpotLight(0xffbe58, 26, 26, 0.55, 1);
  warmKey.position.set(-7, 6, 5);
  scene.add(warmKey);

  const lilacRim = new THREE.SpotLight(0xc4a9f5, 24, 26, 0.55, 1);
  lilacRim.position.set(8, 6, -6);
  scene.add(lilacRim);

  const topLight = new THREE.SpotLight(0xffffff, 14, 20, 0.4, 1);
  topLight.position.set(0, 8, 1);
  scene.add(topLight);

  const root = new THREE.Group();
  scene.add(root);

  const disposables: Array<{ dispose: () => void }> = [];

  const pearlMat = new THREE.MeshPhysicalMaterial({
    color: 0xf7eff2,
    metalness: 0.08,
    roughness: 0.18,
    clearcoat: 0.95,
    clearcoatRoughness: 0.1,
    iridescence: 0.65,
    iridescenceIOR: 1.38,
    envMapIntensity: 1.35,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xebc070,
    metalness: 0.94,
    roughness: 0.14,
    envMapIntensity: 1.55,
  });

  const lilacCrystalMat = new THREE.MeshPhysicalMaterial({
    color: 0xe3ccf9,
    metalness: 0.06,
    roughness: 0.03,
    clearcoat: 1,
    iridescence: 0.92,
    iridescenceIOR: 1.45,
    envMapIntensity: 2.2,
  });

  const platterMat = new THREE.MeshStandardMaterial({
    color: 0xf4e3c3,
    metalness: 0.76,
    roughness: 0.22,
    envMapIntensity: 1.35,
  });

  disposables.push(pearlMat, goldMat, lilacCrystalMat, platterMat);

  // 1. Sculpted Pearl Music Box Pedestal
  const boxGroup = new THREE.Group();
  boxGroup.position.set(0, -0.68, 0);
  root.add(boxGroup);

  const basePlinthGeo = new THREE.CylinderGeometry(1.42, 1.54, 0.18, 32);
  const bodyGeo = new THREE.CylinderGeometry(1.32, 1.36, 0.44, 32);
  const topRimGeo = new THREE.TorusGeometry(1.33, 0.045, 16, 64);
  const platterGeo = new THREE.CylinderGeometry(1.06, 1.06, 0.04, 32);
  const beadGeo = new THREE.SphereGeometry(0.045, 12, 12);
  disposables.push(basePlinthGeo, bodyGeo, topRimGeo, platterGeo, beadGeo);

  const basePlinth = new THREE.Mesh(basePlinthGeo, goldMat);
  basePlinth.position.y = -0.26;
  const bodyMesh = new THREE.Mesh(bodyGeo, pearlMat);
  const topRim = new THREE.Mesh(topRimGeo, goldMat);
  topRim.rotation.x = Math.PI / 2;
  topRim.position.y = 0.22;

  const platter = new THREE.Mesh(platterGeo, platterMat);
  platter.position.y = 0.24;

  boxGroup.add(basePlinth, bodyMesh, topRim, platter);

  // Pearl bead garland around the music box perimeter
  const beadCount = 16;
  for (let i = 0; i < beadCount; i++) {
    const a = (i / beadCount) * Math.PI * 2;
    const bead = new THREE.Mesh(beadGeo, pearlMat);
    bead.position.set(Math.cos(a) * 1.35, 0.02, Math.sin(a) * 1.35);
    boxGroup.add(bead);
  }

  // 2. Waltzing Interlocked Gold Rings + Mounted Solitaire Crest on the turntable
  const dancerGroup = new THREE.Group();
  dancerGroup.position.set(0, 0.14, 0);
  root.add(dancerGroup);

  const ringAGeo = new THREE.TorusGeometry(0.58, 0.075, 28, 72);
  const ringBGeo = new THREE.TorusGeometry(0.54, 0.068, 28, 72);
  const crownGeo = new THREE.CylinderGeometry(0.1, 0.055, 0.1, 6);
  const gemGeo = new THREE.OctahedronGeometry(0.145, 1);
  const haloGeo = new THREE.TorusGeometry(1.16, 0.008, 8, 96);
  disposables.push(ringAGeo, ringBGeo, crownGeo, gemGeo, haloGeo);

  const ringA = new THREE.Mesh(ringAGeo, goldMat);
  ringA.position.set(-0.22, 0.05, 0.04);
  ringA.rotation.set(0.32, 0.35, -0.34);

  const ringBGroup = new THREE.Group();
  ringBGroup.position.set(0.22, 0.12, -0.04);
  ringBGroup.rotation.set(-0.26, -0.32, 0.4);

  const ringB = new THREE.Mesh(ringBGeo, goldMat);
  const crown = new THREE.Mesh(crownGeo, goldMat);
  crown.position.set(0, 0.6, 0);

  const gem = new THREE.Mesh(gemGeo, lilacCrystalMat);
  gem.position.set(0, 0.72, 0);
  gem.scale.set(1, 0.8, 1);
  ringBGroup.add(ringB, crown, gem);

  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xf4d69c,
    transparent: true,
    opacity: 0.38,
  });
  disposables.push(haloMat);
  const halo = new THREE.Mesh(haloGeo, haloMat);
  halo.rotation.set(Math.PI / 2.5, 0.25, 0);

  dancerGroup.add(ringA, ringBGroup, halo);

  // 3. Stardust motes
  const dustCount = 36;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    const a = (i / dustCount) * Math.PI * 2;
    const r = 1.2 + Math.random() * 0.9;
    dustPos[i * 3] = Math.cos(a) * r;
    dustPos[i * 3 + 1] = -0.3 + Math.random() * 1.6;
    dustPos[i * 3 + 2] = Math.sin(a) * r;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xf8e2b2,
    size: 0.045,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  disposables.push(dustGeo, dustMat);
  const dust = new THREE.Points(dustGeo, dustMat);
  root.add(dust);

  // 4. Soft Contact Shadow under the music box
  const shadowTex = createShadowTex();
  const shadowGeo = new THREE.PlaneGeometry(3.4, 2.2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
  });
  disposables.push(shadowTex, shadowGeo, shadowMat);
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, -1.25, 0);
  scene.add(shadow);

  // Mutable tracking state (zero GC allocations)
  const targetRot = { x: 0, y: 0 };
  let dragYaw = 0;
  let dragging = false;
  let lastX = 0;
  let scrollProgress = 0.5;
  let smoothedScroll = 0.5;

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
      dragYaw += (e.clientX - lastX) * 0.01;
      lastX = e.clientX;
      return;
    }
    const limitYaw = Math.PI / 6;
    const limitPitch = Math.PI / 8;
    const rawYaw = (e.clientX - centerX) * 0.0009;
    const rawPitch = (e.clientY - centerY) * 0.0007;
    targetRot.x = Math.max(-limitYaw, Math.min(limitYaw, rawYaw));
    targetRot.y = Math.max(-limitPitch, Math.min(limitPitch, rawPitch));
  };

  const onPointerDown = (e: PointerEvent) => {
    dragging = true;
    lastX = e.clientX;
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

    smoothedScroll += (scrollProgress - smoothedScroll) * 0.1;

    // Continuous gentle waltz spin + scroll-driven interlock & elevation
    const waltzSpin = elapsed * 0.52 + smoothedScroll * 1.8 + dragYaw;
    dancerGroup.rotation.y = waltzSpin;
    dancerGroup.position.y = 0.12 + Math.sin(elapsed * 2.0) * 0.07;
    gem.rotation.y = elapsed * 0.8;
    halo.rotation.z = elapsed * 0.25;
    dust.rotation.y = -elapsed * 0.12;

    // Cursor-tracking LERP on the music box pedestal
    root.rotation.y += (targetRot.x - root.rotation.y) * 0.085;
    root.rotation.x += (targetRot.y - root.rotation.x) * 0.085;
    root.position.y = Math.sin(elapsed * 1.5) * 0.04;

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
