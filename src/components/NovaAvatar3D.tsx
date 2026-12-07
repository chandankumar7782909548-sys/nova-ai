import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

export type AvatarExpression = "idle" | "listening" | "thinking" | "speaking" | "error";

interface NovaAvatar3DProps {
  expression: AvatarExpression;
  amplitude: number;
  theme: "dark" | "light";
  onAvatarTap?: () => void;
}

const isSoftwareGl = (() => {
  if (typeof document === "undefined") return false;
  const gl = document.createElement("canvas").getContext("webgl2");
  if (!gl) return true;
  const ext = gl.getExtension("WEBGL_debug_renderer_info");
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
})();

const _targetColor = new THREE.Color();
const _targetEmissive = new THREE.Color();
const _dummy = new THREE.Object3D();

export function NovaAvatar3D({
  expression,
  amplitude,
  theme,
  onAvatarTap,
}: NovaAvatar3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({ expression, amplitude, theme });
  const tapCallbackRef = useRef(onAvatarTap);
  const pointerRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    stateRef.current = { expression, amplitude, theme };
  }, [expression, amplitude, theme]);

  useEffect(() => {
    tapCallbackRef.current = onAvatarTap;
  }, [onAvatarTap]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 420;
    const height = container.clientHeight || 360;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    camera.position.set(0, 1.32, 3.35);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: "high-performance",
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.12, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.minPolarAngle = Math.PI * 0.34;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.minAzimuthAngle = -Math.PI * 0.28;
    controls.maxAzimuthAngle = Math.PI * 0.28;
    controls.update();

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Studio three-point + holographic under-glow lighting
    const keyLight = new THREE.DirectionalLight(0xfff1e6, 2.2);
    keyLight.position.set(2.4, 3.6, 3.2);
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight(0xcffafe, 0x0f172a, 1.15);
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight(0x22d3ee, 2.1);
    rimLight.position.set(-2.5, 2.2, -2.5);
    scene.add(rimLight);

    const holoUpLight = new THREE.PointLight(0x06b6d4, 2.4, 6);
    holoUpLight.position.set(0, 0.25, 0.8);
    scene.add(holoUpLight);

    // Materials
    const skinMat = new THREE.MeshPhysicalMaterial({
      color: 0xf6d5c3,
      roughness: 0.42,
      metalness: 0.02,
      clearcoat: 0.12,
      clearcoatRoughness: 0.55,
      sheen: 0.35,
      sheenColor: new THREE.Color(0xffd7c2),
    });

    const hairMat = new THREE.MeshPhysicalMaterial({
      color: 0x111827,
      roughness: 0.32,
      metalness: 0.25,
      clearcoat: 0.45,
      clearcoatRoughness: 0.28,
      anisotropy: 0.65,
    });

    const suitMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      roughness: 0.28,
      metalness: 0.65,
      clearcoat: 0.65,
      clearcoatRoughness: 0.18,
    });

    const suitTrimMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.4,
      roughness: 0.2,
      metalness: 0.5,
    });

    const neonHaloMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.5,
      roughness: 0.15,
      metalness: 0.4,
      transparent: true,
      opacity: 0.88,
    });

    const lipMat = new THREE.MeshPhysicalMaterial({
      color: 0xd97383,
      roughness: 0.28,
      metalness: 0.05,
      clearcoat: 0.5,
    });

    const scleraMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.18,
      metalness: 0.0,
    });

    const irisMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x0891b2,
      emissiveIntensity: 0.9,
      roughness: 0.15,
      metalness: 0.2,
    });

    const darkFeatureMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.4,
      metalness: 0.1,
    });

    // Root Avatar Rig
    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // 1. Hologram Emitter Pedestal & Beam
    const pedestalGeo = new THREE.CylinderGeometry(0.92, 1.05, 0.08, 48);
    const pedestalMesh = new THREE.Mesh(pedestalGeo, suitMat);
    pedestalMesh.position.y = 0.04;
    rootGroup.add(pedestalMesh);

    const holoBaseRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.018, 16, 72),
      neonHaloMat
    );
    holoBaseRing.rotation.x = Math.PI / 2;
    holoBaseRing.position.y = 0.09;
    rootGroup.add(holoBaseRing);

    const holoBeamGeo = new THREE.CylinderGeometry(0.75, 0.9, 1.7, 40, 1, true);
    const holoBeamMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.06,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const holoBeam = new THREE.Mesh(holoBeamGeo, holoBeamMat);
    holoBeam.position.y = 0.92;
    rootGroup.add(holoBeam);

    // 2. Character Body Group (Breathing & Posture)
    const characterGroup = new THREE.Group();
    rootGroup.add(characterGroup);

    // Sculpted Upper Torso (Lathe profile for natural feminine futuristic silhouette)
    const torsoProfile = [
      new THREE.Vector2(0.0, 0.08),
      new THREE.Vector2(0.36, 0.1),
      new THREE.Vector2(0.28, 0.34),
      new THREE.Vector2(0.24, 0.5),
      new THREE.Vector2(0.34, 0.72),
      new THREE.Vector2(0.14, 0.85),
      new THREE.Vector2(0.09, 0.94),
    ];
    const torsoGeo = new THREE.LatheGeometry(torsoProfile, 36);
    const torsoMesh = new THREE.Mesh(torsoGeo, suitMat);
    torsoMesh.scale.set(1.06, 1.0, 0.74);
    torsoMesh.position.y = 0.14;
    characterGroup.add(torsoMesh);

    // Glowing Futuristic Collar & Chest Core
    const collarRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.16, 0.015, 14, 48),
      suitTrimMat
    );
    collarRing.rotation.x = Math.PI * 0.44;
    collarRing.position.set(0, 0.95, 0.02);
    characterGroup.add(collarRing);

    const chestCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.048, 1),
      suitTrimMat
    );
    chestCore.position.set(0, 0.76, 0.25);
    chestCore.scale.set(0.85, 1.25, 0.5);
    characterGroup.add(chestCore);

    // Shoulder Pauldrons & Upper Arms
    const armGeo = new THREE.CapsuleGeometry(0.072, 0.42, 8, 16);
    const leftArm = new THREE.Mesh(armGeo, suitMat);
    leftArm.position.set(-0.37, 0.64, 0.01);
    leftArm.rotation.z = 0.16;
    characterGroup.add(leftArm);

    const rightArm = new THREE.Mesh(armGeo, suitMat);
    rightArm.position.set(0.37, 0.64, 0.01);
    rightArm.rotation.z = -0.16;
    characterGroup.add(rightArm);

    // Neck
    const neckGeo = new THREE.CylinderGeometry(0.075, 0.09, 0.2, 24);
    const neckMesh = new THREE.Mesh(neckGeo, skinMat);
    neckMesh.position.y = 1.05;
    characterGroup.add(neckMesh);

    // 3. Head & Expressive Face Rig
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.26, 0.02);
    characterGroup.add(headGroup);

    // Sculpted Head Geometry (soft oval jawline)
    const headGeo = new THREE.SphereGeometry(0.24, 36, 36);
    const posAttr = headGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vy = posAttr.getY(i);
      const vz = posAttr.getZ(i);
      // Taper chin slightly and elongate vertically
      const chinTaper = vy < 0 ? 1.0 + vy * 0.65 : 1.0;
      posAttr.setXYZ(i, vx * 0.88 * chinTaper, vy * 1.12, vz * 0.94 * (vy < -0.05 ? 0.92 : 1.0));
    }
    headGeo.computeVertexNormals();
    const headMesh = new THREE.Mesh(headGeo, skinMat);
    headGroup.add(headMesh);

    // Delicate Nose Bridge
    const noseGeo = new THREE.ConeGeometry(0.022, 0.068, 12);
    const noseMesh = new THREE.Mesh(noseGeo, skinMat);
    noseMesh.position.set(0, -0.015, 0.228);
    noseMesh.rotation.x = Math.PI * 0.14;
    headGroup.add(noseMesh);

    // Eyes (Left & Right with Eyelids for Blinking + Iris Gaze)
    const createEye = (side: -1 | 1) => {
      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(side * 0.084, 0.028, 0.188);

      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.036, 20, 20), scleraMat);
      sclera.scale.set(1.08, 0.92, 0.72);
      eyeGroup.add(sclera);

      const irisGroup = new THREE.Group();
      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.022, 18, 18), irisMat);
      iris.position.z = 0.018;
      iris.scale.set(1, 1, 0.45);
      irisGroup.add(iris);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.011, 12, 12), darkFeatureMat);
      pupil.position.z = 0.024;
      pupil.scale.set(1, 1, 0.4);
      irisGroup.add(pupil);

      const catchlight = new THREE.Mesh(
        new THREE.SphereGeometry(0.0045, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      catchlight.position.set(0.008, 0.008, 0.028);
      irisGroup.add(catchlight);

      eyeGroup.add(irisGroup);

      // Upper Eyelid (rotates down to blink!)
      const upperLid = new THREE.Mesh(
        new THREE.SphereGeometry(0.039, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
        skinMat
      );
      upperLid.scale.set(1.12, 0.98, 0.78);
      upperLid.rotation.x = -0.78;
      eyeGroup.add(upperLid);

      // Eyelash liner accent
      const lash = new THREE.Mesh(
        new THREE.TorusGeometry(0.036, 0.004, 8, 24, Math.PI),
        darkFeatureMat
      );
      lash.position.set(0, 0.008, 0.018);
      lash.rotation.z = 0;
      eyeGroup.add(lash);

      headGroup.add(eyeGroup);
      return { eyeGroup, irisGroup, upperLid };
    };

    const leftEye = createEye(-1);
    const rightEye = createEye(1);

    // Expressive Eyebrows
    const browGeo = new THREE.CapsuleGeometry(0.007, 0.052, 4, 8);
    const leftBrow = new THREE.Mesh(browGeo, hairMat);
    leftBrow.position.set(-0.084, 0.088, 0.198);
    leftBrow.rotation.z = Math.PI / 2 - 0.08;
    headGroup.add(leftBrow);

    const rightBrow = new THREE.Mesh(browGeo, hairMat);
    rightBrow.position.set(0.084, 0.088, 0.198);
    rightBrow.rotation.z = Math.PI / 2 + 0.08;
    headGroup.add(rightBrow);

    // Lip-Sync Mouth Rig
    const mouthGroup = new THREE.Group();
    mouthGroup.position.set(0, -0.105, 0.196);
    headGroup.add(mouthGroup);

    const upperLip = new THREE.Mesh(
      new THREE.TorusGeometry(0.036, 0.008, 10, 24, Math.PI),
      lipMat
    );
    upperLip.rotation.z = Math.PI;
    upperLip.scale.set(1.1, 0.45, 0.7);
    upperLip.position.y = 0.004;
    mouthGroup.add(upperLip);

    const lowerLip = new THREE.Mesh(
      new THREE.TorusGeometry(0.034, 0.009, 10, 24, Math.PI),
      lipMat
    );
    lowerLip.scale.set(1.05, 0.55, 0.7);
    lowerLip.position.y = -0.004;
    mouthGroup.add(lowerLip);

    const mouthCavity = new THREE.Mesh(
      new THREE.SphereGeometry(0.024, 16, 12),
      darkFeatureMat
    );
    mouthCavity.scale.set(1.2, 0.15, 0.4);
    mouthCavity.position.z = -0.005;
    mouthGroup.add(mouthCavity);

    // Stylized Futuristic Hair & Flowing Side Locks
    const hairCrown = new THREE.Mesh(
      new THREE.SphereGeometry(0.258, 32, 32, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat
    );
    hairCrown.position.set(0, 0.025, -0.015);
    hairCrown.rotation.x = -0.22;
    headGroup.add(hairCrown);

    const backHair = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.18, 0.26, 12, 20),
      hairMat
    );
    backHair.position.set(0, -0.08, -0.11);
    backHair.rotation.x = 0.14;
    headGroup.add(backHair);

    const createHairLock = (side: -1 | 1) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.14, 0.16, 0.1),
        new THREE.Vector3(side * 0.24, 0.04, 0.08),
        new THREE.Vector3(side * 0.25, -0.14, 0.04),
        new THREE.Vector3(side * 0.2, -0.31, 0.06),
      ]);
      return new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.046, 10, false), hairMat);
    };
    headGroup.add(createHairLock(-1));
    headGroup.add(createHairLock(1));

    // Futuristic Cyber Headset & Glowing Ear Nodes
    const headsetBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.255, 0.012, 12, 40, Math.PI),
      suitMat
    );
    headsetBand.position.set(0, 0.04, 0);
    headGroup.add(headsetBand);

    const leftEarNode = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.024, 24), suitTrimMat);
    leftEarNode.rotation.z = Math.PI / 2;
    leftEarNode.position.set(-0.245, 0.01, 0);
    headGroup.add(leftEarNode);

    const rightEarNode = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.024, 24), suitTrimMat);
    rightEarNode.rotation.z = Math.PI / 2;
    rightEarNode.position.set(0.245, 0.01, 0);
    headGroup.add(rightEarNode);

    // 4. Surrounding Holographic Orbital Rings & Rising Data Motes
    const holoRing1 = new THREE.Mesh(
      new THREE.TorusGeometry(0.76, 0.009, 12, 80),
      neonHaloMat
    );
    holoRing1.position.y = 1.05;
    holoRing1.rotation.x = Math.PI * 0.42;
    rootGroup.add(holoRing1);

    const holoRing2 = new THREE.Mesh(
      new THREE.TorusGeometry(0.92, 0.007, 12, 80),
      suitTrimMat
    );
    holoRing2.position.y = 0.88;
    holoRing2.rotation.x = -Math.PI * 0.36;
    rootGroup.add(holoRing2);

    const moteCount = 36;
    const moteGeo = new THREE.OctahedronGeometry(0.016, 0);
    const moteMesh = new THREE.InstancedMesh(moteGeo, suitTrimMat, moteCount);
    moteMesh.frustumCulled = false;
    const moteSeeds = Array.from({ length: moteCount }, (_, i) => ({
      angle: (i / moteCount) * Math.PI * 2,
      radius: 0.58 + (i % 5) * 0.11,
      speed: 0.35 + (i % 4) * 0.14,
      yOffset: (i / moteCount) * 1.65,
    }));
    for (let i = 0; i < moteCount; i++) {
      const s = moteSeeds[i];
      _dummy.position.set(Math.cos(s.angle) * s.radius, 0.15 + s.yOffset, Math.sin(s.angle) * s.radius);
      _dummy.updateMatrix();
      moteMesh.setMatrixAt(i, _dummy.matrix);
    }
    moteMesh.computeBoundingSphere();
    rootGroup.add(moteMesh);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Pointer interaction for natural eye/head gaze tracking
    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
      pointerRef.current.x = THREE.MathUtils.clamp(nx, -1, 1);
      pointerRef.current.y = THREE.MathUtils.clamp(ny, -1, 1);
    };
    const onClick = () => {
      tapCallbackRef.current?.();
    };
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("click", onClick);

    const clock = new THREE.Clock();
    let smoothedAmp = 0;
    let blinkAmount = 0;
    let nextBlinkAt = 2.2;
    let blinkTimer = 0;
    let frameId = 0;
    let disposed = false;

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
    };
    renderer.domElement.addEventListener("webglcontextlost", handleContextLost);

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();
      const { expression: expr, amplitude: rawAmp } = stateRef.current;

      smoothedAmp = THREE.MathUtils.damp(smoothedAmp, rawAmp, 12, delta);

      // 1. Natural Periodic Blinking
      blinkTimer += delta;
      if (blinkTimer >= nextBlinkAt) {
        blinkTimer = 0;
        nextBlinkAt = 2.4 + Math.random() * 2.8;
      }
      const inBlink = blinkTimer < 0.16;
      const targetBlink = inBlink ? Math.sin((blinkTimer / 0.16) * Math.PI) : 0;
      blinkAmount = THREE.MathUtils.damp(blinkAmount, targetBlink, 24, delta);

      const lidOpenAngle = expr === "listening" ? -0.92 : expr === "thinking" ? -0.72 : -0.82;
      const lidAngle = THREE.MathUtils.lerp(lidOpenAngle, 0.12, blinkAmount);
      leftEye.upperLid.rotation.x = lidAngle;
      rightEye.upperLid.rotation.x = lidAngle;

      // 2. Eye Gaze Tracking (Looks upward/side when thinking, tracks Boss Chandan otherwise)
      const targetGazeX = expr === "thinking" ? 0.008 : pointerRef.current.x * 0.008;
      const targetGazeY = expr === "thinking" ? 0.007 : pointerRef.current.y * 0.005;
      leftEye.irisGroup.position.x = THREE.MathUtils.damp(leftEye.irisGroup.position.x, targetGazeX, 8, delta);
      leftEye.irisGroup.position.y = THREE.MathUtils.damp(leftEye.irisGroup.position.y, targetGazeY, 8, delta);
      rightEye.irisGroup.position.x = leftEye.irisGroup.position.x;
      rightEye.irisGroup.position.y = leftEye.irisGroup.position.y;

      // 3. Facial Expressions (Eyebrows & Head Posture)
      const targetHeadPitch =
        expr === "listening"
          ? 0.06
          : expr === "thinking"
            ? -0.1
            : expr === "speaking"
              ? Math.sin(elapsed * 3.4) * 0.045
              : Math.sin(elapsed * 0.9) * 0.025;
      const targetHeadRoll =
        expr === "listening"
          ? 0.09
          : expr === "thinking"
            ? -0.11
            : expr === "speaking"
              ? Math.cos(elapsed * 2.1) * 0.05
              : Math.sin(elapsed * 0.65) * 0.025;
      const targetHeadYaw =
        pointerRef.current.x * 0.14 + (expr === "thinking" ? 0.12 : 0);

      headGroup.rotation.x = THREE.MathUtils.damp(headGroup.rotation.x, targetHeadPitch, 6, delta);
      headGroup.rotation.z = THREE.MathUtils.damp(headGroup.rotation.z, targetHeadRoll, 6, delta);
      headGroup.rotation.y = THREE.MathUtils.damp(headGroup.rotation.y, targetHeadYaw, 6, delta);

      const browOffset =
        expr === "listening" ? 0.012 : expr === "thinking" ? 0.009 : expr === "speaking" ? smoothedAmp * 0.014 : 0;
      const browTilt = expr === "error" ? -0.18 : expr === "thinking" ? 0.12 : 0;
      leftBrow.position.y = THREE.MathUtils.damp(leftBrow.position.y, 0.088 + browOffset, 10, delta);
      rightBrow.position.y = leftBrow.position.y;
      leftBrow.rotation.z = THREE.MathUtils.damp(leftBrow.rotation.z, Math.PI / 2 - 0.08 + browTilt, 10, delta);
      rightBrow.rotation.z = THREE.MathUtils.damp(rightBrow.rotation.z, Math.PI / 2 + 0.08 - browTilt, 10, delta);

      // 4. Lip-Sync Animation
      const syllableMod = 0.55 + 0.45 * Math.abs(Math.sin(elapsed * 16));
      const mouthOpen =
        expr === "speaking"
          ? Math.min(1, Math.max(0.14, smoothedAmp * 2.2) * syllableMod)
          : 0.02;

      lowerLip.position.y = THREE.MathUtils.damp(lowerLip.position.y, -0.004 - mouthOpen * 0.024, 20, delta);
      upperLip.position.y = THREE.MathUtils.damp(upperLip.position.y, 0.004 + mouthOpen * 0.007, 20, delta);
      mouthCavity.scale.y = THREE.MathUtils.damp(mouthCavity.scale.y, 0.1 + mouthOpen * 0.85, 20, delta);

      // 5. Idle Breathing & Body Language
      const breath = Math.sin(elapsed * 1.8) * 0.012;
      characterGroup.position.y = breath;
      characterGroup.rotation.x = THREE.MathUtils.damp(
        characterGroup.rotation.x,
        expr === "listening" ? 0.05 : 0,
        5,
        delta
      );
      leftArm.rotation.z = 0.16 + Math.sin(elapsed * 1.8) * 0.015 + (expr === "speaking" ? smoothedAmp * 0.06 : 0);
      rightArm.rotation.z = -0.16 - Math.sin(elapsed * 1.8) * 0.015 - (expr === "speaking" ? smoothedAmp * 0.06 : 0);

      // 6. Holographic Neon Color & Orbital Animation
      if (expr === "speaking") {
        _targetColor.setHex(0x38bdf8);
        _targetEmissive.setHex(0x0284c7);
      } else if (expr === "listening") {
        _targetColor.setHex(0x22d3ee);
        _targetEmissive.setHex(0x0891b2);
      } else if (expr === "thinking") {
        _targetColor.setHex(0xf59e0b);
        _targetEmissive.setHex(0xd97706);
      } else if (expr === "error") {
        _targetColor.setHex(0xef4444);
        _targetEmissive.setHex(0xb91c1c);
      } else {
        _targetColor.setHex(0x06b6d4);
        _targetEmissive.setHex(0x0e7490);
      }

      suitTrimMat.color.lerp(_targetColor, Math.min(1, delta * 5));
      suitTrimMat.emissive.lerp(_targetEmissive, Math.min(1, delta * 5));
      suitTrimMat.emissiveIntensity = 1.1 + smoothedAmp * 1.8;
      neonHaloMat.color.copy(suitTrimMat.color);
      neonHaloMat.emissive.copy(suitTrimMat.emissive);
      holoUpLight.color.copy(suitTrimMat.color);
      holoUpLight.intensity = 1.8 + smoothedAmp * 2.2;

      const ringSpeed = expr === "speaking" ? 1.8 : expr === "thinking" ? 1.5 : 0.7;
      holoRing1.rotation.z += delta * 0.45 * ringSpeed;
      holoRing2.rotation.z -= delta * 0.35 * ringSpeed;
      chestCore.rotation.y += delta * 1.2;

      for (let i = 0; i < moteCount; i++) {
        const s = moteSeeds[i];
        const y = 0.14 + ((s.yOffset + elapsed * s.speed * 0.25) % 1.65);
        const a = s.angle + elapsed * s.speed * 0.5;
        _dummy.position.set(Math.cos(a) * s.radius, y, Math.sin(a) * s.radius);
        _dummy.rotation.set(elapsed, a, 0);
        const pulse = 0.75 + smoothedAmp * 0.9;
        _dummy.scale.setScalar(pulse);
        _dummy.updateMatrix();
        moteMesh.setMatrixAt(i, _dummy.matrix);
      }
      moteMesh.instanceMatrix.needsUpdate = true;

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    tick();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 420;
      const h = container.clientHeight || 360;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener("resize", handleResize);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("click", onClick);
      renderer.domElement.removeEventListener("webglcontextlost", handleContextLost);
      controls.dispose();
      pedestalGeo.dispose();
      holoBeamGeo.dispose();
      holoBeamMat.dispose();
      torsoGeo.dispose();
      armGeo.dispose();
      neckGeo.dispose();
      headGeo.dispose();
      noseGeo.dispose();
      browGeo.dispose();
      moteGeo.dispose();
      skinMat.dispose();
      hairMat.dispose();
      suitMat.dispose();
      suitTrimMat.dispose();
      neonHaloMat.dispose();
      lipMat.dispose();
      scleraMat.dispose();
      irisMat.dispose();
      darkFeatureMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      aria-label="Interactive 3D AI Girl Avatar NOVA"
      className="w-full h-[340px] sm:h-[370px] relative select-none cursor-pointer"
    />
  );
}
