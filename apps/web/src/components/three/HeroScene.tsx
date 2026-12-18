'use client';

import { Suspense, useMemo, useRef, type MutableRefObject } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Environment, Float, Lightformer, useGLTF } from '@react-three/drei';
import * as THREE from 'three';

export interface HeroRotation {
  yaw: number;
  pitch: number;
}

interface HeroSceneProps {
  progressRef?: MutableRefObject<number>;
  rotationRef?: MutableRefObject<HeroRotation>;
  className?: string;
}

function HeroModel({
  progressRef,
  rotationRef,
}: {
  progressRef?: MutableRefObject<number>;
  rotationRef?: MutableRefObject<HeroRotation>;
}) {
  const gltf = useGLTF('/models/hero.glb', true, true);
  const source = gltf.scene as unknown as THREE.Group;
  const clone = useMemo(() => {
    const next = source.clone(true);
    next.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const material = mesh.material as THREE.MeshStandardMaterial;
        if (material) {
          material.envMapIntensity = 1.55;
          if (object.name.startsWith('ring')) {
            material.metalness = 1;
            material.roughness = 0.24;
            material.color = new THREE.Color('#6c727b');
            material.envMapIntensity = 1.8;
          }
          if (object.name === 'orb') {
            material.color = new THREE.Color('#e9dcc4');
            material.emissiveIntensity = 0.85;
            material.roughness = 0.32;
          }
        }
      }
    });
    return next;
  }, [source]);

  const group = useRef<THREE.Group>(null);
  const rings = useMemo(() => {
    const a = clone.getObjectByName('ring-a');
    const b = clone.getObjectByName('ring-b');
    const c = clone.getObjectByName('ring-c');
    const orb = clone.getObjectByName('orb');
    return { a, b, c, orb };
  }, [clone]);

  useFrame((state, delta) => {
    if (!group.current) return;
    const t = state.clock.elapsedTime;
    const scroll = progressRef?.current ?? 0;
    const drag = rotationRef?.current ?? { yaw: 0, pitch: 0 };
    const targetY = state.pointer.x * 0.42 + scroll * 1.15 + drag.yaw + Math.sin(t * 0.22) * 0.05;
    const targetX = -state.pointer.y * 0.18 + scroll * 0.18 + drag.pitch;
    group.current.rotation.y = THREE.MathUtils.lerp(group.current.rotation.y, targetY, 0.055);
    group.current.rotation.x = THREE.MathUtils.lerp(group.current.rotation.x, targetX, 0.055);
    group.current.position.x = THREE.MathUtils.lerp(group.current.position.x, state.pointer.x * 0.22, 0.04);
    group.current.position.y = THREE.MathUtils.lerp(
      group.current.position.y,
      0.04 - scroll * 0.5 + state.pointer.y * 0.07 + Math.min(0.35, Math.abs(drag.pitch) * 0.4),
      0.04,
    );
    const scale = 0.8 + scroll * 0.12;
    group.current.scale.setScalar(THREE.MathUtils.lerp(group.current.scale.x, scale, 0.08));

    if (rings.a) rings.a.rotation.z += delta * 0.08;
    if (rings.b) rings.b.rotation.x += delta * 0.11;
    if (rings.c) rings.c.rotation.y += delta * 0.16;
    if (rings.orb) {
      const pulse = 1 + Math.sin(t * 1.1) * 0.025;
      rings.orb.scale.setScalar(pulse);
    }
  });

  const cam = useRef<{ z: number }>({ z: 7.0 });
  useFrame((state, delta) => {
    const scroll = progressRef?.current ?? 0;
    const targetZ = 7.0 - scroll * 0.5;
    cam.current.z = THREE.MathUtils.lerp(cam.current.z, targetZ, delta * 2);
    state.camera.position.z = cam.current.z;
    state.camera.position.x = THREE.MathUtils.lerp(state.camera.position.x, state.pointer.x * 0.26, delta * 2.4);
    state.camera.position.y = THREE.MathUtils.lerp(state.camera.position.y, 0.25 - state.pointer.y * 0.14, delta * 2.4);
    state.camera.lookAt(0, -0.02, 0);
  });

  return (
    <group ref={group}>
      <primitive object={clone} />
    </group>
  );
}

export default function HeroScene({ progressRef, rotationRef, className }: HeroSceneProps) {
  return (
    <div className={`h-full w-full ${className ?? ''}`} aria-hidden>
      <Canvas
        shadows
        dpr={[1, 1.7]}
        camera={{ position: [0, 0.25, 7.0], fov: 30, near: 0.1, far: 60 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      >
        <ambientLight intensity={0.5} color="#ffffff" />
        <spotLight color="#ffffff" intensity={170} position={[3.5, 5, 4.5]} angle={0.62} penumbra={0.85} decay={2} castShadow />
        <directionalLight color="#d7e2ff" intensity={1.25} position={[-4, 1.6, -2]} />
        <spotLight color="#ffe0ba" intensity={95} position={[-2.5, 3.2, -4]} angle={0.55} penumbra={0.8} decay={2} />
        <Environment resolution={256} frames={1} environmentIntensity={0.9}>
          <Lightformer form="rect" intensity={2.6} color="#ffffff" position={[0, 5, 2]} scale={[9, 4, 1]} target={[0, 0, 0]} />
          <Lightformer form="rect" intensity={1.6} color="#c4d3ff" position={[-5, 1.5, -2]} scale={[4, 6, 1]} target={[0, 0, 0]} />
          <Lightformer form="rect" intensity={1.3} color="#ffe0c2" position={[5, 0.5, 1]} scale={[3, 5, 1]} target={[0, 0, 0]} />
          <Lightformer form="ring" intensity={1.8} color="#ffffff" position={[0, 1.5, 6]} scale={2.6} target={[0, 0, 0]} />
        </Environment>
        <Suspense fallback={null}>
          <Float speed={1.15} rotationIntensity={0.1} floatIntensity={0.32}>
            <HeroModel progressRef={progressRef} rotationRef={rotationRef} />
          </Float>
        </Suspense>
        <ContactShadows position={[0, -1.55, 0]} opacity={0.32} scale={9} blur={2.8} far={3.4} resolution={512} color="#111214" />
      </Canvas>
    </div>
  );
}
