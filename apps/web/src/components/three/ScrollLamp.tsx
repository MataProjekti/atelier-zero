'use client';

import { Suspense, useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, useGLTF } from '@react-three/drei';
import * as THREE from 'three';

interface ScrollLampProps {
  progressRef: MutableRefObject<number>;
  className?: string;
}

function easeInOut(value: number): number {
  return value < 0.5 ? 2 * value * value : 1 - Math.pow(-2 * value + 2, 2) / 2;
}

function ExplodedLamp({ progressRef }: { progressRef: MutableRefObject<number> }) {
  const gltf = useGLTF('/models/lamp.glb', true, true);
  const source = gltf.scene as unknown as THREE.Group;
  const clone = useMemo(() => {
    const next = source.clone(true);
    next.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const material = mesh.material as THREE.MeshStandardMaterial;
      if (material) material.envMapIntensity = 1.5;
      if (object.name.startsWith('comp-')) object.visible = false;
    });
    return next;
  }, [source]);

  const parts = useMemo(
    () => ({
      base: clone.getObjectByName('base'),
      body: clone.getObjectByName('body'),
      collar: clone.getObjectByName('collar'),
      shade: clone.getObjectByName('shade'),
      accent: clone.getObjectByName('accent'),
      root: clone,
    }),
    [clone],
  );

  const group = useRef<THREE.Group>(null);

  useEffect(() => {
    if (!parts.base || !parts.body || !parts.collar || !parts.shade || !parts.accent) return;
    parts.base.userData.origin = parts.base.position.clone();
    parts.body.userData.origin = parts.body.position.clone();
    parts.collar.userData.origin = parts.collar.position.clone();
    parts.shade.userData.origin = parts.shade.position.clone();
    parts.accent.userData.origin = parts.accent.position.clone();
    parts.root.scale.set(0.92, 0.92, 0.92);
    parts.root.position.y = 0.02;
  }, [parts]);

  useFrame((state, delta) => {
    if (!group.current || !parts.base || !parts.body || !parts.collar || !parts.shade || !parts.accent) return;
    const raw = THREE.MathUtils.clamp(progressRef.current, 0, 1);
    const p = easeInOut(raw);
    const t = state.clock.elapsedTime;

    const targetRotY = -0.62 + p * 2.15 + state.pointer.x * 0.1;
    group.current.rotation.y = THREE.MathUtils.lerp(group.current.rotation.y, targetRotY, 0.07);
    group.current.rotation.x = THREE.MathUtils.lerp(group.current.rotation.x, -0.04 + p * 0.14 - state.pointer.y * 0.05, 0.07);

    const lerp = (current: number, target: number) => THREE.MathUtils.lerp(current, target, Math.min(1, delta * 5));

    // Components drift apart like an architectural exploded drawing.
    parts.shade.position.y = lerp(parts.shade.position.y, (parts.shade.userData.origin?.y ?? 0.78) + p * 0.42 + Math.sin(t * 0.9) * 0.018 * p);
    parts.collar.position.y = lerp(parts.collar.position.y, (parts.collar.userData.origin?.y ?? 0.105) + p * 0.18);
    parts.accent.position.y = lerp(parts.accent.position.y, (parts.accent.userData.origin?.y ?? 0.155) + p * 0.2);
    parts.body.position.y = lerp(parts.body.position.y, (parts.body.userData.origin?.y ?? -1.25) - p * 0.04);
    parts.base.position.y = lerp(parts.base.position.y, (parts.base.userData.origin?.y ?? -1.3) - p * 0.24);

    const targetScale = 0.92 + p * 0.1;
    parts.root.scale.setScalar(lerp(parts.root.scale.x, targetScale));
    parts.root.position.y = lerp(parts.root.position.y, 0.02 + p * 0.02);

    const camera = state.camera;
    camera.position.z = lerp(camera.position.z, 6.5 - p * 1.55);
    camera.position.x = lerp(camera.position.x, state.pointer.x * 0.22);
    camera.position.y = lerp(camera.position.y, 0.32 + p * 0.05 - state.pointer.y * 0.12);
    camera.lookAt(0, 0.06 + p * 0.05, 0);
  });

  return (
    <group ref={group}>
      <primitive object={clone} />
    </group>
  );
}

export default function ScrollLamp({ progressRef, className }: ScrollLampProps) {
  return (
    <div className={`h-full w-full ${className ?? ''}`} style={{ touchAction: 'pan-y' }} data-cursor="drag">
      <Canvas
        shadows
        dpr={[1, 1.7]}
        camera={{ position: [0, 0.32, 6.5], fov: 31, near: 0.1, far: 60 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      >
        <ambientLight intensity={0.36} color="#e8edff" />
        <spotLight color="#ffffff" intensity={200} position={[3.8, 5.2, 3.8]} angle={0.5} penumbra={0.85} decay={2} castShadow />
        <directionalLight color="#9db4ff" intensity={1.5} position={[-4, 1.8, -1]} />
        <spotLight color="#1f4bff" intensity={150} position={[-3.2, 2.4, -3.6]} angle={0.6} penumbra={0.9} decay={2} />
        <Environment resolution={256} frames={1} environmentIntensity={0.55}>
          <Lightformer form="rect" intensity={2.2} color="#ffffff" position={[0, 5, 2]} scale={[8, 4, 1]} target={[0, 0, 0]} />
          <Lightformer form="rect" intensity={2.2} color="#4d70ff" position={[-5, 1.5, -2]} scale={[4, 6, 1]} target={[0, 0, 0]} />
          <Lightformer form="rect" intensity={1.4} color="#ffe0c2" position={[5, 0.5, 1]} scale={[3, 5, 1]} target={[0, 0, 0]} />
          <Lightformer form="ring" intensity={1.6} color="#ffffff" position={[0, 1.5, 6]} scale={2.2} target={[0, 0, 0]} />
        </Environment>
        <Suspense fallback={null}>
          <ExplodedLamp progressRef={progressRef} />
        </Suspense>
        <ContactShadows position={[0, -1.6, 0]} opacity={0.34} scale={8} blur={2.6} far={3.2} resolution={512} color="#101114" />
      </Canvas>
    </div>
  );
}
