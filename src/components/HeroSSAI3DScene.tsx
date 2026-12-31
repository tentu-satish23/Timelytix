import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const _desiredCamPos = new THREE.Vector3();
const _desiredLookAt = new THREE.Vector3();
const _currentLookAt = new THREE.Vector3();
const _dummyMatrix = new THREE.Matrix4();
const _dummyPos = new THREE.Vector3();
const _dummyQuat = new THREE.Quaternion();
const _dummyEuler = new THREE.Euler();
const _dummyScale = new THREE.Vector3();
const _cardEuler = new THREE.Euler();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createShapeS(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0.64, 0.68);
  s.lineTo(0.64, 0.84);
  s.quadraticCurveTo(0.64, 1.05, 0.42, 1.05);
  s.lineTo(-0.42, 1.05);
  s.quadraticCurveTo(-0.68, 1.05, -0.68, 0.78);
  s.lineTo(-0.68, 0.1);
  s.quadraticCurveTo(-0.68, -0.18, -0.42, -0.18);
  s.lineTo(0.24, -0.18);
  s.lineTo(0.24, -0.68);
  s.lineTo(-0.64, -0.68);
  s.lineTo(-0.64, -0.84);
  s.quadraticCurveTo(-0.64, -1.05, -0.42, -1.05);
  s.lineTo(0.42, -1.05);
  s.quadraticCurveTo(0.68, -1.05, 0.68, -0.78);
  s.lineTo(0.68, -0.1);
  s.quadraticCurveTo(0.68, 0.18, 0.42, 0.18);
  s.lineTo(-0.24, 0.18);
  s.lineTo(-0.24, 0.68);
  s.lineTo(0.64, 0.68);
  s.closePath();
  return s;
}

function createShapeA(): THREE.Shape {
  const a = new THREE.Shape();
  a.moveTo(-0.8, -1.05);
  a.lineTo(-0.2, 1.05);
  a.lineTo(0.2, 1.05);
  a.lineTo(0.8, -1.05);
  a.lineTo(0.4, -1.05);
  a.lineTo(0.25, -0.5);
  a.lineTo(-0.25, -0.5);
  a.lineTo(-0.4, -1.05);
  a.closePath();

  const hole = new THREE.Path();
  hole.moveTo(0, 0.6);
  hole.lineTo(-0.16, -0.14);
  hole.lineTo(0.16, -0.14);
  hole.closePath();
  a.holes.push(hole);
  return a;
}

function createShapeI(): THREE.Shape {
  const i = new THREE.Shape();
  i.moveTo(-0.44, 1.05);
  i.lineTo(0.44, 1.05);
  i.lineTo(0.44, 0.72);
  i.lineTo(0.19, 0.72);
  i.lineTo(0.19, -0.72);
  i.lineTo(0.44, -0.72);
  i.lineTo(0.44, -1.05);
  i.lineTo(-0.44, -1.05);
  i.lineTo(-0.44, -0.72);
  i.lineTo(-0.19, -0.72);
  i.lineTo(-0.19, 0.72);
  i.lineTo(-0.44, 0.72);
  i.closePath();
  return i;
}

function createHoloCalendarTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 340;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(10, 18, 40, 0.88)';
    ctx.fillRect(0, 0, 512, 340);

    // Header stripe
    const grad = ctx.createLinearGradient(0, 0, 512, 0);
    grad.addColorStop(0, '#2563eb');
    grad.addColorStop(1, '#7c3aed');
    ctx.fillStyle = grad;
    ctx.fillRect(20, 20, 472, 36);

    ctx.fillStyle = '#e0f2fe';
    ctx.font = '600 18px sans-serif';
    ctx.fillText('TIMELYTIX · ADAPTIVE SCHEDULE', 36, 44);

    // Timetable grid cells
    const cols = 4;
    const rows = 4;
    const startX = 24;
    const startY = 74;
    const cellW = 110;
    const cellH = 54;
    const gap = 8;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = startX + c * (cellW + gap);
        const y = startY + r * (cellH + gap);
        const isHighlight = (r === 1 && c === 2) || (r === 2 && c === 1);
        const isViolet = r === 0 && c === 3;

        ctx.fillStyle = isHighlight
          ? 'rgba(56, 189, 248, 0.28)'
          : isViolet
            ? 'rgba(139, 92, 246, 0.3)'
            : 'rgba(148, 163, 184, 0.14)';
        ctx.fillRect(x, y, cellW, cellH);

        ctx.strokeStyle = isHighlight
          ? 'rgba(96, 165, 250, 0.7)'
          : isViolet
            ? 'rgba(167, 139, 250, 0.7)'
            : 'rgba(148, 163, 184, 0.28)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y, cellW, cellH);

        ctx.fillStyle = isHighlight
          ? '#7dd3fc'
          : isViolet
            ? '#c4b5fd'
            : '#94a3b8';
        ctx.fillRect(x + 10, y + 14, cellW * 0.55, 7);
        ctx.fillStyle = 'rgba(226, 232, 240, 0.5)';
        ctx.fillRect(x + 10, y + 30, cellW * 0.38, 5);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function HeroSSAI3DScene() {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const isSoftwareGl = detectSoftwareWebGL();
    let frameId = 0;
    let isDisposed = false;
    let contextLost = false;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';

    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.9, 10.6);

    // Metallic chrome reflections environment
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // Dark navy + electric blue / violet studio lighting rig
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x050816, 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xf8fafc, 2.5);
    keyLight.position.set(6, 8, 8);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 30;
    keyLight.shadow.camera.left = -7;
    keyLight.shadow.camera.right = 7;
    keyLight.shadow.camera.top = 5;
    keyLight.shadow.camera.bottom = -5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const blueRimLight = new THREE.DirectionalLight(0x38bdf8, 2.3);
    blueRimLight.position.set(-8, 4, -4);
    scene.add(blueRimLight);

    const violetPointLight = new THREE.PointLight(0x8b5cf6, 4.2, 20, 1.5);
    violetPointLight.position.set(3.4, -1.2, 4.2);
    scene.add(violetPointLight);

    const bluePointLight = new THREE.PointLight(0x3b82f6, 3.8, 18, 1.5);
    bluePointLight.position.set(-3.2, 2.0, 4.0);
    scene.add(bluePointLight);

    // Disposal tracking
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      materials.push(m);
      return m;
    };
    const trackTex = <T extends THREE.Texture>(t: T): T => {
      textures.push(t);
      return t;
    };

    // Soft shadow catcher floor below giant letters
    if (!isSoftwareGl) {
      const shadowGeo = trackGeo(new THREE.PlaneGeometry(24, 16));
      shadowGeo.rotateX(-Math.PI / 2);
      const shadowMat = trackMat(
        new THREE.ShadowMaterial({ opacity: 0.36, color: 0x020617 })
      );
      const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
      shadowPlane.position.y = -2.1;
      shadowPlane.receiveShadow = true;
      scene.add(shadowPlane);
    }

    // Glossy Metallic Silver Front/Back + Electric Blue/Violet Glowing Side Bevels
    const metallicSilverMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xe2e8f0,
        metalness: 0.95,
        roughness: 0.11,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        envMapIntensity: 1.5,
      })
    );

    const electricBlueBevelMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x1e3a8a,
        metalness: 0.85,
        roughness: 0.18,
        emissive: 0x2563eb,
        emissiveIntensity: 0.95,
        clearcoat: 0.9,
      })
    );

    const electricVioletBevelMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x3b0764,
        metalness: 0.85,
        roughness: 0.18,
        emissive: 0x7c3aed,
        emissiveIntensity: 0.95,
        clearcoat: 0.9,
      })
    );

    const blueEdgeLineMat = trackMat(
      new THREE.LineBasicMaterial({
        color: 0x60a5fa,
        transparent: true,
        opacity: 0.9,
      })
    );

    const violetEdgeLineMat = trackMat(
      new THREE.LineBasicMaterial({
        color: 0xc084fc,
        transparent: true,
        opacity: 0.9,
      })
    );

    // Master SSAI Logo Group
    const ssaiGroup = new THREE.Group();
    scene.add(ssaiGroup);

    const extrudeSettings: THREE.ExtrudeGeometryOptions = {
      depth: 0.54,
      bevelEnabled: true,
      bevelThickness: 0.085,
      bevelSize: 0.065,
      bevelSegments: 5,
      curveSegments: 28,
    };

    const letterConfigs = [
      {
        char: 'S1',
        shape: createShapeS(),
        targetX: -2.42,
        startOffset: new THREE.Vector3(-5.8, 2.2, -3.5),
        startRot: new THREE.Euler(0.6, -1.2, -0.5),
        bevelMat: electricBlueBevelMat,
        lineMat: blueEdgeLineMat,
      },
      {
        char: 'S2',
        shape: createShapeS(),
        targetX: -0.78,
        startOffset: new THREE.Vector3(-1.4, -3.6, 3.8),
        startRot: new THREE.Euler(-0.7, 0.9, 0.4),
        bevelMat: electricVioletBevelMat,
        lineMat: violetEdgeLineMat,
      },
      {
        char: 'A',
        shape: createShapeA(),
        targetX: 0.98,
        startOffset: new THREE.Vector3(1.5, 4.0, -4.2),
        startRot: new THREE.Euler(0.5, 1.1, -0.4),
        bevelMat: electricBlueBevelMat,
        lineMat: blueEdgeLineMat,
      },
      {
        char: 'I',
        shape: createShapeI(),
        targetX: 2.38,
        startOffset: new THREE.Vector3(5.6, -2.0, 3.2),
        startRot: new THREE.Euler(-0.5, -1.1, 0.5),
        bevelMat: electricVioletBevelMat,
        lineMat: violetEdgeLineMat,
      },
    ];

    const letterMeshes: Array<{
      group: THREE.Group;
      targetX: number;
      startOffset: THREE.Vector3;
      startRot: THREE.Euler;
      delay: number;
    }> = [];

    letterConfigs.forEach((cfg, idx) => {
      const letterGroup = new THREE.Group();
      const geo = trackGeo(new THREE.ExtrudeGeometry(cfg.shape, extrudeSettings));
      geo.center();

      const mesh = new THREE.Mesh(geo, [metallicSilverMat, cfg.bevelMat]);
      mesh.castShadow = !isSoftwareGl;
      mesh.receiveShadow = !isSoftwareGl;
      letterGroup.add(mesh);

      const edges = trackGeo(new THREE.EdgesGeometry(geo, 22));
      const edgeLines = new THREE.LineSegments(edges, cfg.lineMat);
      letterGroup.add(edgeLines);

      if (prefersReducedMotion) {
        letterGroup.position.set(cfg.targetX, 0, 0);
      } else {
        letterGroup.position.copy(cfg.startOffset);
        letterGroup.rotation.copy(cfg.startRot);
      }

      ssaiGroup.add(letterGroup);
      letterMeshes.push({
        group: letterGroup,
        targetX: cfg.targetX,
        startOffset: cfg.startOffset,
        startRot: cfg.startRot,
        delay: idx * 0.2,
      });
    });

    // Subtle energy orbit ring framing the assembled SSAI letters
    const haloRingMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b82f6,
        metalness: 0.7,
        roughness: 0.25,
        emissive: 0x4f46e5,
        emissiveIntensity: 0.65,
        transparent: true,
        opacity: 0.5,
      })
    );
    const haloRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(3.55, 0.02, 16, 120)),
      haloRingMat
    );
    haloRing.rotation.x = Math.PI * 0.42;
    haloRing.position.y = -0.35;
    ssaiGroup.add(haloRing);

    // Floating Holographic Calendar Elements orbiting around the 3D SSAI emblem
    const holoTex = trackTex(createHoloCalendarTexture());
    const holoCardMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        map: holoTex,
        transparent: true,
        opacity: 0.88,
        roughness: 0.15,
        metalness: 0.2,
        emissive: 0x1d4ed8,
        emissiveIntensity: 0.22,
        side: THREE.DoubleSide,
      })
    );
    const holoCardGeo = trackGeo(new THREE.PlaneGeometry(1.45, 0.96));

    const holoCards = Array.from({ length: 4 }, (_, idx) => {
      const card = new THREE.Mesh(holoCardGeo, holoCardMat);
      ssaiGroup.add(card);
      return {
        mesh: card,
        radiusX: 3.9 + (idx % 2) * 0.65,
        radiusZ: 2.3 + (idx % 2) * 0.55,
        baseY: (idx % 2 === 0 ? 1 : -1) * (0.95 + idx * 0.2),
        speed: 0.24 + idx * 0.05,
        phase: (idx / 4) * Math.PI * 2 + 0.4,
      };
    });

    // Instanced Glowing Particles
    const particleCount = 72;
    const particleGeo = trackGeo(new THREE.OctahedronGeometry(0.05, 0));
    const particleMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        metalness: 0.4,
        roughness: 0.2,
        emissive: 0x60a5fa,
        emissiveIntensity: 0.9,
      })
    );
    const instancedParticles = new THREE.InstancedMesh(
      particleGeo,
      particleMat,
      particleCount
    );
    instancedParticles.frustumCulled = false;

    const particleMeta = Array.from({ length: particleCount }, (_, idx) => {
      const angle = (idx / particleCount) * Math.PI * 2 * 4;
      const radius = 3.2 + ((idx * 41) % 100) / 24;
      const yOffset = (((idx * 57) % 100) / 100 - 0.5) * 5.2;
      const speed = 0.06 + ((idx * 13) % 10) * 0.012;
      const scale = 0.55 + ((idx * 23) % 10) * 0.09;
      return { angle, radius, yOffset, speed, scale };
    });

    const colorChoice = new THREE.Color();
    for (let i = 0; i < particleCount; i++) {
      const p = particleMeta[i];
      _dummyPos.set(
        Math.cos(p.angle) * p.radius,
        p.yOffset,
        Math.sin(p.angle) * p.radius
      );
      _dummyScale.setScalar(p.scale);
      _dummyMatrix.compose(_dummyPos, _dummyQuat, _dummyScale);
      instancedParticles.setMatrixAt(i, _dummyMatrix);

      if (i % 3 === 0) colorChoice.setHex(0x38bdf8);
      else if (i % 3 === 1) colorChoice.setHex(0xa855f7);
      else colorChoice.setHex(0xe2e8f0);
      instancedParticles.setColorAt(i, colorChoice);
    }
    instancedParticles.instanceMatrix.needsUpdate = true;
    if (instancedParticles.instanceColor) {
      instancedParticles.instanceColor.needsUpdate = true;
    }
    instancedParticles.computeBoundingSphere();
    scene.add(instancedParticles);

    // Subtle Mouse Parallax
    let pointerX = 0;
    let pointerY = 0;

    const handlePointerMove = (e: PointerEvent) => {
      pointerX = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      pointerY = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
    };
    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    let stageWidth = width;
    let stageHeight = height;

    const handleResize = () => {
      if (!container || isDisposed) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      if (w <= 0 || h <= 0) return;
      stageWidth = w;
      stageHeight = h;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => handleResize())
        : null;
    resizeObserver?.observe(container);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const handleContextRestored = () => {
      contextLost = false;
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener(
      'webglcontextrestored',
      handleContextRestored
    );

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const clock = new THREE.Clock();
    let elapsed = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (isDisposed) {
          gl.deleteSync(sync);
          return;
        }
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function updateScene(dt: number) {
      const motionScale = prefersReducedMotion ? 0 : 1;
      elapsed += dt * motionScale;

      const aspect = Math.max(stageWidth / Math.max(stageHeight, 1), 0.65);

      // Center the giant SSAI emblem cleanly inside its unobstructed 3D stage column
      ssaiGroup.position.x = THREE.MathUtils.damp(ssaiGroup.position.x, 0, 4.2, dt);
      ssaiGroup.position.y = THREE.MathUtils.damp(ssaiGroup.position.y, 0, 4.2, dt);
      const nextScale = THREE.MathUtils.damp(ssaiGroup.scale.x, 1.0, 4.2, dt);
      ssaiGroup.scale.setScalar(nextScale);

      // Slow 3D rotation + mouse tilt of assembled SSAI emblem
      if (!prefersReducedMotion) {
        const assemblyPhase = Math.min(elapsed / 2.2, 1);
        ssaiGroup.rotation.y =
          Math.sin(elapsed * 0.36) * 0.22 * assemblyPhase + pointerX * 0.18;
        ssaiGroup.rotation.x =
          Math.cos(elapsed * 0.3) * 0.05 * assemblyPhase - pointerY * 0.1;
      }

      // Staggered entrance + individual subtle floating rotation per letter
      const assembleDuration = 1.45;
      for (let i = 0; i < letterMeshes.length; i++) {
        const item = letterMeshes[i];
        if (prefersReducedMotion) {
          item.group.position.set(item.targetX, 0, 0);
          item.group.rotation.set(0, 0, 0);
          continue;
        }

        const localT = THREE.MathUtils.clamp(
          (elapsed - item.delay) / assembleDuration,
          0,
          1
        );
        const eased = 1 - Math.pow(1 - localT, 3);
        const floatY =
          localT >= 1
            ? Math.sin(elapsed * 1.15 + i * 0.95) * 0.065
            : 0;
        const slowSpinY =
          localT >= 1
            ? Math.sin(elapsed * 0.55 + i * 0.7) * 0.12
            : 0;

        item.group.position.x = THREE.MathUtils.lerp(
          item.startOffset.x,
          item.targetX,
          eased
        );
        item.group.position.y =
          THREE.MathUtils.lerp(item.startOffset.y, 0, eased) + floatY;
        item.group.position.z = THREE.MathUtils.lerp(
          item.startOffset.z,
          0,
          eased
        );

        item.group.rotation.x = THREE.MathUtils.lerp(item.startRot.x, 0, eased);
        item.group.rotation.y =
          THREE.MathUtils.lerp(item.startRot.y, 0, eased) + slowSpinY;
        item.group.rotation.z = THREE.MathUtils.lerp(item.startRot.z, 0, eased);
      }

      haloRing.rotation.z = elapsed * 0.25;

      // Floating holographic calendar elements
      for (let i = 0; i < holoCards.length; i++) {
        const c = holoCards[i];
        const a = c.phase + elapsed * c.speed;
        c.mesh.position.set(
          Math.cos(a) * c.radiusX,
          c.baseY + Math.sin(elapsed * 0.9 + i) * 0.18,
          Math.sin(a) * c.radiusZ - 0.6
        );
        _cardEuler.set(0.08, -a + Math.PI / 2, Math.sin(elapsed * 0.6 + i) * 0.04);
        c.mesh.rotation.copy(_cardEuler);
      }

      // Glowing ambient particles
      for (let i = 0; i < particleCount; i++) {
        const p = particleMeta[i];
        const a = p.angle + elapsed * p.speed;
        _dummyPos.set(
          ssaiGroup.position.x + Math.cos(a) * p.radius,
          ssaiGroup.position.y + p.yOffset + Math.sin(elapsed * 0.65 + i) * 0.22,
          Math.sin(a) * p.radius
        );
        _dummyEuler.set(elapsed * 0.5 + i, elapsed * 0.35, 0);
        _dummyQuat.setFromEuler(_dummyEuler);
        _dummyScale.setScalar(p.scale);
        _dummyMatrix.compose(_dummyPos, _dummyQuat, _dummyScale);
        instancedParticles.setMatrixAt(i, _dummyMatrix);
      }
      instancedParticles.instanceMatrix.needsUpdate = true;

      // Smooth cinematic camera drift + mouse parallax; scale Z by container aspect so all 4 letters stay inside frame
      const camTargetX =
        Math.sin(elapsed * 0.24) * 0.35 * motionScale + pointerX * 0.45;
      const camTargetY =
        0.35 + Math.cos(elapsed * 0.28) * 0.14 * motionScale - pointerY * 0.24;
      const camTargetZ = THREE.MathUtils.clamp(11.4 / aspect, 9.2, 15.2);

      _desiredCamPos.set(camTargetX, camTargetY, camTargetZ);
      _desiredLookAt.set(pointerX * 0.14, 0, 0);

      camera.position.x = THREE.MathUtils.damp(
        camera.position.x,
        _desiredCamPos.x,
        3.0,
        dt
      );
      camera.position.y = THREE.MathUtils.damp(
        camera.position.y,
        _desiredCamPos.y,
        3.0,
        dt
      );
      camera.position.z = THREE.MathUtils.damp(
        camera.position.z,
        _desiredCamPos.z,
        3.0,
        dt
      );

      _currentLookAt.x = THREE.MathUtils.damp(
        _currentLookAt.x,
        _desiredLookAt.x,
        3.4,
        dt
      );
      _currentLookAt.y = THREE.MathUtils.damp(
        _currentLookAt.y,
        _desiredLookAt.y,
        3.4,
        dt
      );
      _currentLookAt.z = THREE.MathUtils.damp(
        _currentLookAt.z,
        _desiredLookAt.z,
        3.4,
        dt
      );
      camera.lookAt(_currentLookAt);
    }

    function tick() {
      if (isDisposed) return;
      const rawDt = clock.getDelta();
      const dt = Math.min(rawDt || 0.016, 0.05);

      if (!contextLost) {
        updateScene(dt);
        renderer.render(scene, camera);
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (isSoftwareGl) {
      updateScene(0.016);
      renderer.render(scene, camera);
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      isDisposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('resize', handleResize);
      resizeObserver?.disconnect();
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost
      );
      renderer.domElement.removeEventListener(
        'webglcontextrestored',
        handleContextRestored
      );

      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      envTarget.dispose();
      renderer.dispose();

      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      className="absolute inset-0 z-[1] overflow-hidden pointer-events-none"
    />
  );
}
