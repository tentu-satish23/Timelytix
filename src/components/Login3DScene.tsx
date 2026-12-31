import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export type CameraPreset = 'cinematic' | 'focus' | 'wide';

interface Login3DSceneProps {
  cameraPreset: CameraPreset;
  activeRole: 'faculty' | 'admin';
  autoOrbit: boolean;
}

const _desiredCamPos = new THREE.Vector3();
const _desiredLookAt = new THREE.Vector3();
const _currentLookAt = new THREE.Vector3();
const _dummyMatrix = new THREE.Matrix4();
const _dummyPos = new THREE.Vector3();
const _dummyQuat = new THREE.Quaternion();
const _dummyEuler = new THREE.Euler();
const _dummyScale = new THREE.Vector3();
const _tileTilt = new THREE.Euler();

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

export function Login3DScene({
  cameraPreset,
  activeRole,
  autoOrbit,
}: Login3DSceneProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const presetRef = useRef<CameraPreset>(cameraPreset);
  const roleRef = useRef<'faculty' | 'admin'>(activeRole);
  const autoOrbitRef = useRef<boolean>(autoOrbit);

  useEffect(() => {
    presetRef.current = cameraPreset;
  }, [cameraPreset]);

  useEffect(() => {
    roleRef.current = activeRole;
  }, [activeRole]);

  useEffect(() => {
    autoOrbitRef.current = autoOrbit;
  }, [autoOrbit]);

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
    renderer.toneMappingExposure = 1.12;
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
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 80);
    camera.position.set(-1.5, 1.4, 8.6);

    // Studio reflection environment
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // 3-Point Warm/Cool Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xbfd8ff, 0x0f172a, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e6, 2.2);
    keyLight.position.set(5, 7, 6);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 25;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.6);
    rimLight.position.set(-6, 3, -5);
    scene.add(rimLight);

    const accentPoint = new THREE.PointLight(0x818cf8, 2.4, 14, 2);
    accentPoint.position.set(-2.4, 1.1, 2.2);
    scene.add(accentPoint);

    // Shared disposal tracking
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

    // PBR Materials
    const brushedTitaniumMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x1e293b,
        metalness: 0.92,
        roughness: 0.18,
        anisotropy: 0.8,
        clearcoat: 0.4,
      })
    );

    const silverBevelMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xe2e8f0,
        metalness: 0.9,
        roughness: 0.2,
        anisotropy: 0.6,
        clearcoat: 0.5,
      })
    );

    const goldAlloyMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xf59e0b,
        metalness: 0.92,
        roughness: 0.2,
        emissive: 0xb45309,
        emissiveIntensity: 0.22,
        clearcoat: 0.6,
      })
    );

    const anitsTealMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x0e3e53,
        metalness: 0.45,
        roughness: 0.24,
        clearcoat: 0.85,
        clearcoatRoughness: 0.1,
      })
    );

    const cobaltAlloyMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x2563eb,
        metalness: 0.78,
        roughness: 0.24,
        emissive: 0x1d4ed8,
        emissiveIntensity: 0.25,
      })
    );

    const violetTrimMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd97706,
        metalness: 0.78,
        roughness: 0.22,
        emissive: 0x92400e,
        emissiveIntensity: 0.35,
      })
    );

    // ANITS Silver Jubilee Circular Crest Texture (cropped cleanly onto the crest from the attached PNG)
    const crestCanvas = document.createElement('canvas');
    crestCanvas.width = 1024;
    crestCanvas.height = 1024;
    const crestCtx = crestCanvas.getContext('2d');
    if (crestCtx) {
      crestCtx.fillStyle = '#0e3e53';
      crestCtx.fillRect(0, 0, 1024, 1024);
    }

    const anitsCrestTexture = trackTex(new THREE.CanvasTexture(crestCanvas));
    anitsCrestTexture.colorSpace = THREE.SRGBColorSpace;
    anitsCrestTexture.anisotropy = 8;

    const anitsImg = new Image();
    anitsImg.crossOrigin = 'anonymous';
    anitsImg.onload = () => {
      if (isDisposed || !crestCtx) return;
      const iw = anitsImg.naturalWidth || 399;
      const ih = anitsImg.naturalHeight || 501;
      // Circular Silver Jubilee crest sits centered horizontally and ~56.5% down vertically
      const cropSize = Math.min(iw * 0.84, ih * 0.67);
      const sx = iw * 0.502 - cropSize * 0.5;
      const sy = ih * 0.568 - cropSize * 0.5;

      crestCtx.save();
      crestCtx.fillStyle = '#0e3e53';
      crestCtx.fillRect(0, 0, 1024, 1024);
      crestCtx.beginPath();
      crestCtx.arc(512, 512, 496, 0, Math.PI * 2);
      crestCtx.clip();
      crestCtx.drawImage(
        anitsImg,
        sx,
        sy,
        cropSize,
        cropSize,
        24,
        24,
        976,
        976
      );
      crestCtx.restore();
      anitsCrestTexture.needsUpdate = true;
    };
    anitsImg.src = '/assets/aistudio/image_01a1219f.png';

    const anitsFaceMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        map: anitsCrestTexture,
        roughness: 0.22,
        metalness: 0.12,
        clearcoat: 0.85,
        clearcoatRoughness: 0.08,
      })
    );

    const cardGlassMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xf8fafc,
        metalness: 0.15,
        roughness: 0.16,
        transparent: true,
        opacity: 0.86,
        clearcoat: 0.8,
      })
    );

    const emeraldSlotMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x10b981,
        metalness: 0.35,
        roughness: 0.28,
        emissive: 0x059669,
        emissiveIntensity: 0.55,
      })
    );

    // Hero Composite Group ("SmartSched Orbital Core")
    const heroGroup = new THREE.Group();
    scene.add(heroGroup);

    // 1. Extruded hexagonal base pedestal & upper finial
    const hexShape = new THREE.Shape();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const r = 0.82;
      if (i === 0) hexShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else hexShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    hexShape.closePath();

    const hexGeo = trackGeo(
      new THREE.ExtrudeGeometry(hexShape, {
        depth: 0.14,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.04,
        bevelSegments: 2,
      })
    );
    hexGeo.rotateX(Math.PI / 2);

    const baseHub = new THREE.Mesh(hexGeo, brushedTitaniumMat);
    baseHub.position.y = -1.65;
    heroGroup.add(baseHub);

    const baseRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.95, 0.025, 16, 48)),
      cobaltAlloyMat
    );
    baseRing.rotation.x = Math.PI / 2;
    baseRing.position.y = -1.62;
    heroGroup.add(baseRing);

    // 2. Central 3D ANITS Silver Jubilee Medallion Core
    const coreGroup = new THREE.Group();
    heroGroup.add(coreGroup);

    const medallionGeo = trackGeo(new THREE.CylinderGeometry(0.92, 0.92, 0.12, 64));
    medallionGeo.rotateX(Math.PI / 2);
    const medallionDisc = new THREE.Mesh(medallionGeo, anitsTealMat);
    coreGroup.add(medallionDisc);

    const outerSilverBevel = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.94, 0.045, 24, 96)),
      silverBevelMat
    );
    coreGroup.add(outerSilverBevel);

    const innerGoldRimFront = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.87, 0.018, 16, 96)),
      goldAlloyMat
    );
    innerGoldRimFront.position.z = 0.056;
    coreGroup.add(innerGoldRimFront);

    const innerGoldRimBack = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.87, 0.018, 16, 96)),
      goldAlloyMat
    );
    innerGoldRimBack.position.z = -0.056;
    coreGroup.add(innerGoldRimBack);

    const faceGeo = trackGeo(new THREE.CircleGeometry(0.86, 64));
    const frontCrest = new THREE.Mesh(faceGeo, anitsFaceMat);
    frontCrest.position.z = 0.064;
    coreGroup.add(frontCrest);

    const backCrest = new THREE.Mesh(faceGeo, anitsFaceMat);
    backCrest.position.z = -0.064;
    backCrest.rotation.y = Math.PI;
    coreGroup.add(backCrest);

    // 3D Extruded 5-Point Gold Jubilee Star Crown
    const starShape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 0.14 : 0.058;
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      if (i === 0) starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    starShape.closePath();

    const starGeo = trackGeo(
      new THREE.ExtrudeGeometry(starShape, {
        depth: 0.04,
        bevelEnabled: true,
        bevelThickness: 0.014,
        bevelSize: 0.012,
        bevelSegments: 2,
      })
    );
    starGeo.center();
    const crownStar = new THREE.Mesh(starGeo, goldAlloyMat);
    crownStar.position.y = 1.1;
    coreGroup.add(crownStar);

    // 3. Outer & Inner Precision Gimbal Rings
    const outerGimbal = new THREE.Group();
    const outerRingMesh = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(1.62, 0.055, 24, 96)),
      brushedTitaniumMat
    );
    outerGimbal.add(outerRingMesh);

    const outerTrimMesh = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(1.69, 0.014, 16, 96)),
      silverBevelMat
    );
    outerGimbal.add(outerTrimMesh);
    heroGroup.add(outerGimbal);

    const middleGimbal = new THREE.Group();
    const middleRingMesh = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(1.28, 0.04, 20, 80)),
      cobaltAlloyMat
    );
    middleGimbal.add(middleRingMesh);
    heroGroup.add(middleGimbal);

    const accentArc = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(1.96, 0.018, 16, 72, Math.PI * 1.25)),
      violetTrimMat
    );
    accentArc.rotation.x = Math.PI / 3;
    heroGroup.add(accentArc);

    // 4. Six Orbiting Composite Schedule Slot Modules
    const tileBodyGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.28, 0.05));
    const tileBarGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.05, 0.06));
    const tilePinGeo = trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.07, 12));

    interface OrbitNode {
      group: THREE.Group;
      radius: number;
      speed: number;
      phase: number;
      inclination: number;
      bobAmp: number;
    }

    const orbitNodes: OrbitNode[] = [];
    for (let i = 0; i < 6; i++) {
      const nodeGroup = new THREE.Group();

      const body = new THREE.Mesh(tileBodyGeo, cardGlassMat);
      nodeGroup.add(body);

      const topBar = new THREE.Mesh(
        tileBarGeo,
        i % 2 === 0 ? cobaltAlloyMat : emeraldSlotMat
      );
      topBar.position.set(0, 0.07, 0);
      nodeGroup.add(topBar);

      const pin = new THREE.Mesh(tilePinGeo, silverBevelMat);
      pin.rotation.x = Math.PI / 2;
      pin.position.set(-0.15, -0.05, 0);
      nodeGroup.add(pin);

      heroGroup.add(nodeGroup);
      orbitNodes.push({
        group: nodeGroup,
        radius: 2.05 + (i % 2) * 0.35,
        speed: 0.34 + (i % 3) * 0.08,
        phase: (i / 6) * Math.PI * 2,
        inclination: ((i % 3) - 1) * 0.32,
        bobAmp: 0.14 + (i % 2) * 0.06,
      });
    }

    // 5. Instanced Ambient Knowledge Particles
    const particleCount = 48;
    const particleGeo = trackGeo(new THREE.OctahedronGeometry(0.045, 0));
    const particleMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x93c5fd,
        metalness: 0.5,
        roughness: 0.2,
        emissive: 0x3b82f6,
        emissiveIntensity: 0.65,
      })
    );
    const instancedParticles = new THREE.InstancedMesh(
      particleGeo,
      particleMat,
      particleCount
    );
    instancedParticles.frustumCulled = false;

    const particleMeta = Array.from({ length: particleCount }, (_, idx) => {
      const angle = (idx / particleCount) * Math.PI * 2 * 3;
      const radius = 2.4 + ((idx * 37) % 100) / 38;
      const yOffset = (((idx * 53) % 100) / 100 - 0.5) * 4.2;
      const speed = 0.08 + ((idx * 17) % 10) * 0.015;
      const scale = 0.65 + ((idx * 29) % 10) * 0.09;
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

      if (i % 3 === 0) colorChoice.setHex(0x60a5fa);
      else if (i % 3 === 1) colorChoice.setHex(0xa78bfa);
      else colorChoice.setHex(0x34d399);
      instancedParticles.setColorAt(i, colorChoice);
    }
    instancedParticles.instanceMatrix.needsUpdate = true;
    if (instancedParticles.instanceColor) {
      instancedParticles.instanceColor.needsUpdate = true;
    }
    instancedParticles.computeBoundingSphere();
    scene.add(instancedParticles);

    // Interactive pointer parallax & drag camera offset
    let pointerX = 0;
    let pointerY = 0;
    let dragYaw = 0;
    let dragPitch = 0;
    let isDragging = false;
    let lastClientX = 0;
    let lastClientY = 0;

    const handlePointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ny = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
      pointerX = nx;
      pointerY = ny;

      if (isDragging) {
        const dx = e.clientX - lastClientX;
        const dy = e.clientY - lastClientY;
        lastClientX = e.clientX;
        lastClientY = e.clientY;
        dragYaw = THREE.MathUtils.clamp(dragYaw - dx * 0.0045, -0.9, 0.9);
        dragPitch = THREE.MathUtils.clamp(dragPitch - dy * 0.0035, -0.45, 0.45);
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      // Only start drag when interacting on empty canvas stage, not form elements
      const target = e.target as HTMLElement | null;
      if (target && target.closest('form, button, input, select, a')) return;
      isDragging = true;
      lastClientX = e.clientX;
      lastClientY = e.clientY;
    };

    const handlePointerUp = () => {
      isDragging = false;
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointerup', handlePointerUp);

    const handleResize = () => {
      if (!container || isDisposed) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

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

      const isDesktop = window.innerWidth >= 1024;
      const heroX = isDesktop ? -2.05 : 0;
      const heroY = isDesktop ? 0.05 : 1.05;
      const heroScale = isDesktop ? 1.0 : 0.72;

      heroGroup.position.x = THREE.MathUtils.damp(
        heroGroup.position.x,
        heroX,
        4.5,
        dt
      );
      heroGroup.position.y = THREE.MathUtils.damp(
        heroGroup.position.y,
        heroY + Math.sin(elapsed * 0.9) * 0.09,
        4.5,
        dt
      );
      const nextScale = THREE.MathUtils.damp(
        heroGroup.scale.x,
        heroScale,
        4.5,
        dt
      );
      heroGroup.scale.setScalar(nextScale);

      // Animate ANITS medallion gracefully so crest remains legible while gimbals orbit
      coreGroup.rotation.y = Math.sin(elapsed * 0.52) * 0.38;
      coreGroup.rotation.x = Math.cos(elapsed * 0.38) * 0.08;
      coreGroup.rotation.z = Math.sin(elapsed * 0.45) * 0.05;
      crownStar.rotation.y = elapsed * 0.85;

      outerGimbal.rotation.x = Math.PI * 0.18 + Math.sin(elapsed * 0.35) * 0.25;
      outerGimbal.rotation.y = elapsed * 0.28;
      middleGimbal.rotation.z = elapsed * 0.48;
      middleGimbal.rotation.x = Math.PI * 0.38 + Math.cos(elapsed * 0.4) * 0.22;
      accentArc.rotation.z = -elapsed * 0.32;
      accentArc.rotation.y = elapsed * 0.18;

      for (let i = 0; i < orbitNodes.length; i++) {
        const node = orbitNodes[i];
        const a = node.phase + elapsed * node.speed;
        const x = Math.cos(a) * node.radius;
        const z = Math.sin(a) * node.radius * 0.82;
        const y =
          Math.sin(a * 1.5 + node.phase) * node.bobAmp +
          Math.sin(a) * node.inclination;
        node.group.position.set(x, y, z);
        _tileTilt.set(
          Math.sin(elapsed + i) * 0.12,
          -a + Math.PI / 2,
          Math.cos(elapsed * 0.8 + i) * 0.08
        );
        node.group.rotation.copy(_tileTilt);
      }

      // Gently animate instanced ambient particles
      for (let i = 0; i < particleCount; i++) {
        const p = particleMeta[i];
        const a = p.angle + elapsed * p.speed;
        _dummyPos.set(
          heroGroup.position.x + Math.cos(a) * p.radius,
          heroGroup.position.y + p.yOffset + Math.sin(elapsed * 0.7 + i) * 0.18,
          Math.sin(a) * p.radius
        );
        _dummyEuler.set(elapsed * 0.6 + i, elapsed * 0.4, 0);
        _dummyQuat.setFromEuler(_dummyEuler);
        _dummyScale.setScalar(p.scale);
        _dummyMatrix.compose(_dummyPos, _dummyQuat, _dummyScale);
        instancedParticles.setMatrixAt(i, _dummyMatrix);
      }
      instancedParticles.instanceMatrix.needsUpdate = true;

      // Return drag offsets gradually when not dragging
      if (!isDragging) {
        dragYaw = THREE.MathUtils.damp(dragYaw, 0, 1.4, dt);
        dragPitch = THREE.MathUtils.damp(dragPitch, 0, 1.4, dt);
      }

      // Smooth cinematic camera choreography
      const preset = presetRef.current;
      const roleShift = roleRef.current === 'admin' ? 0.55 : -0.25;
      const orbitAngle =
        (autoOrbitRef.current ? Math.sin(elapsed * 0.28) * 0.45 : 0) +
        pointerX * 0.32 +
        dragYaw;
      const verticalOffset = pointerY * -0.25 + dragPitch;

      let baseDist = 8.4;
      let baseElev = 0.85;
      let lookShiftX = isDesktop ? -0.35 : 0;

      if (preset === 'focus') {
        baseDist = 5.4;
        baseElev = 0.45;
        lookShiftX = isDesktop ? -1.45 : 0;
      } else if (preset === 'wide') {
        baseDist = 10.6;
        baseElev = 1.65;
        lookShiftX = isDesktop ? -0.25 : 0;
      }

      const orbitRadius = baseDist;
      const camX =
        heroGroup.position.x * 0.35 +
        Math.sin(orbitAngle + roleShift * 0.35) * orbitRadius * 0.42;
      const camY =
        heroGroup.position.y +
        baseElev +
        verticalOffset +
        Math.cos(elapsed * 0.32) * 0.16 * motionScale;
      const camZ = Math.cos(orbitAngle) * orbitRadius;

      _desiredCamPos.set(camX, camY, camZ);
      _desiredLookAt.set(
        lookShiftX + pointerX * 0.18,
        heroGroup.position.y + 0.05,
        0
      );

      camera.position.x = THREE.MathUtils.damp(
        camera.position.x,
        _desiredCamPos.x,
        3.2,
        dt
      );
      camera.position.y = THREE.MathUtils.damp(
        camera.position.y,
        _desiredCamPos.y,
        3.2,
        dt
      );
      camera.position.z = THREE.MathUtils.damp(
        camera.position.z,
        _desiredCamPos.z,
        3.2,
        dt
      );

      _currentLookAt.x = THREE.MathUtils.damp(
        _currentLookAt.x,
        _desiredLookAt.x,
        3.8,
        dt
      );
      _currentLookAt.y = THREE.MathUtils.damp(
        _currentLookAt.y,
        _desiredLookAt.y,
        3.8,
        dt
      );
      _currentLookAt.z = THREE.MathUtils.damp(
        _currentLookAt.z,
        _desiredLookAt.z,
        3.8,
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
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost
      );
      renderer.domElement.removeEventListener(
        'webglcontextrestored',
        handleContextRestored
      );

      anitsImg.onload = null;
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
      className="fixed inset-0 z-[1] overflow-hidden cursor-grab active:cursor-grabbing"
    />
  );
}
