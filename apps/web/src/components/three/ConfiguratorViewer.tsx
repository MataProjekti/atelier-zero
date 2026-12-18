'use client';

import { Component, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { ContactShadows, Environment, Html, Lightformer, OrbitControls, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import {
  Camera,
  Check,
  Layers,
  MapPin,
  Maximize2,
  Minimize2,
  Move,
  Rotate3d,
  RotateCcw,
  X,
} from 'lucide-react';
import type {
  ConfiguratorOptionDto,
  ConfigurationDimensions,
  ConfigurationSelection,
  LightingPreset,
  ProductDetail,
} from '@atelier-zero/shared-types';
import {
  LIGHTING_CONFIG,
  MATERIAL_INFO,
  animateConfiguredMaterials,
  buildConfiguredScene,
  collectMaterialTargets,
  disposeConfiguredScene,
  modelOffsetY,
  registerSourceScene,
  type MaterialState,
} from './materials';
import { cn } from '@/lib/format';

export interface ConfiguratorViewerProps {
  product: ProductDetail;
  selections: ConfigurationSelection;
  dimensions: ConfigurationDimensions;
  lightingPreset: LightingPreset;
  interactive?: boolean;
  className?: string;
  onReady?: () => void;
  onSelectOption?: (optionKey: string) => void;
}

type PresetId = 'overview' | 'front' | 'detail' | 'base';
type Tool = 'orbit' | 'pan';

interface CameraPreset {
  id: PresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

interface HotspotData {
  key: string;
  label: string;
  selectedLabel: string;
  description: string | null;
  info: string | null;
  basePrice: number | null;
  position: [number, number, number];
  isOption: boolean;
}

interface BuiltModel {
  group: THREE.Group;
  parts: { node: THREE.Object3D; baseY: number; offset: number }[];
}

/* ── View presets ───────────────────────────────────────────────────────── */

function cameraPresets(product: ProductDetail): CameraPreset[] {
  const slug = product.slug;
  if (slug.includes('pendant')) {
    return [
      { id: 'overview', label: 'Overview', position: [0, 0.55, 6.8], target: [0, 0.35, 0] },
      { id: 'front', label: 'Front view', position: [0, 0.4, 5.7], target: [0, 0.3, 0] },
      { id: 'detail', label: 'Shade detail', position: [1.9, 0.85, 3.1], target: [0, 0.2, 0] },
      { id: 'base', label: 'Canopy detail', position: [1.5, 1.65, 2.7], target: [0, 1.5, 0] },
    ];
  }
  if (slug.includes('console')) {
    return [
      { id: 'overview', label: 'Overview', position: [0, 0.95, 6.8], target: [0, 0.12, 0] },
      { id: 'front', label: 'Front view', position: [0, 0.5, 5.8], target: [0, 0.1, 0] },
      { id: 'detail', label: 'Top detail', position: [2.3, 1.3, 2.9], target: [0, 0.35, 0] },
      { id: 'base', label: 'Plinth detail', position: [2.0, 0.15, 2.8], target: [0, -0.1, 0] },
    ];
  }
  if (slug.includes('chair')) {
    return [
      { id: 'overview', label: 'Overview', position: [0, 0.35, 5.6], target: [0, -0.05, 0] },
      { id: 'front', label: 'Front view', position: [0, 0.3, 4.9], target: [0, -0.05, 0] },
      { id: 'detail', label: 'Seat detail', position: [1.6, 0.5, 2.6], target: [0, 0.0, 0.1] },
      { id: 'base', label: 'Frame detail', position: [1.6, -0.4, 2.5], target: [0, -0.5, 0] },
    ];
  }
  return [
    { id: 'overview', label: 'Overview', position: [0, 0.35, 6.4], target: [0, -0.05, 0] },
    { id: 'front', label: 'Front view', position: [0, 0.2, 5.8], target: [0, -0.05, 0] },
    { id: 'detail', label: 'Shade detail', position: [1.5, 1.2, 2.8], target: [0, 0.8, 0] },
    { id: 'base', label: 'Base detail', position: [1.5, -0.3, 2.6], target: [0, -1.18, 0] },
  ];
}

/* ── Exploded view offsets (world units along Y) ────────────────────────── */

function explodeOffset(name: string): number {
  if (!name || name.startsWith('configured')) return 0;
  if (name.startsWith('comp-uplight')) return 1.05;
  if (name.startsWith('comp-diffuser')) return 0.8;
  if (name.startsWith('comp-drawer')) return 0.48;
  if (name.startsWith('comp-')) return 0.4;
  if (name.startsWith('shade') || name.startsWith('globe')) return 0.56;
  if (name.startsWith('collar')) return 0.28;
  if (name.startsWith('accent')) return 0.32;
  if (name.startsWith('canopy')) return 0.72;
  if (name.startsWith('cable')) return 0.34;
  if (name.startsWith('base')) return -0.3;
  if (name.startsWith('body-top')) return 0.22;
  if (name.startsWith('body-carcass')) return 0;
  if (name.startsWith('body') || name.startsWith('stem')) return 0.04;
  return 0;
}

/* ── Part → option mapping ──────────────────────────────────────────────── */

const PSEUDO_PARTS: Record<string, { label: string; description: string; info: string }> = {
  shade: {
    label: 'Opal glass shade',
    description: 'Acid-etched opal glass diffuser, hand-blown and set on a spun aluminium rim.',
    info: 'Softens every diode into a continuous, glare-free glow. Clean with a soft dry cloth.',
  },
};

function optionKeyForNode(name: string, product: ProductDetail): string | null {
  const has = (key: string) => product.options.some((option) => option.key === key);
  if (!name) return null;
  if (name.startsWith('comp-')) return has('components') ? 'components' : null;
  if (name.startsWith('shade') || name.startsWith('globe')) return has('shade') ? 'shade' : 'shade';
  if (name.startsWith('base') || name.startsWith('plinth')) return has('base') ? 'base' : null;
  if (name.startsWith('accent')) return has('accent') ? 'accent' : null;
  if (name.startsWith('collar')) return has('finish') ? 'finish' : has('surface') ? 'surface' : has('body') ? 'body' : null;
  if (name.startsWith('body') || name.startsWith('stem')) return has('body') ? 'body' : null;
  return null;
}

function nodeCenter(group: THREE.Group, names: string[]): [number, number, number] | null {
  group.updateMatrixWorld(true);
  for (const name of names) {
    const node = group.getObjectByName(name);
    if (!node || !node.visible) continue;
    const box = new THREE.Box3().setFromObject(node);
    if (box.isEmpty()) continue;
    const center = box.getCenter(new THREE.Vector3());
    return [center.x, center.y, center.z];
  }
  return null;
}

function anchorForOption(group: THREE.Group, optionKey: string): [number, number, number] | null {
  switch (optionKey) {
    case 'body':
      return nodeCenter(group, ['body', 'body-carcass', 'body-top', 'stem']);
    case 'finish':
    case 'surface':
      return nodeCenter(group, ['collar', 'body-top', 'body']);
    case 'base':
      return nodeCenter(group, ['base', 'body-carcass', 'plinth']);
    case 'accent':
      return nodeCenter(group, ['accent']);
    case 'shade':
      return nodeCenter(group, ['shade', 'globe']);
    case 'components': {
      const nodes: THREE.Object3D[] = [];
      group.traverse((object) => {
        if (object.name.startsWith('comp-') && object.visible) nodes.push(object);
      });
      if (nodes.length === 0) return null;
      const box = new THREE.Box3();
      nodes.forEach((node) => box.expandByObject(node));
      if (box.isEmpty()) return null;
      const center = box.getCenter(new THREE.Vector3());
      return [center.x, center.y, center.z];
    }
    default:
      return nodeCenter(group, [optionKey]);
  }
}

function selectedValueLabels(option: ConfiguratorOptionDto, values: Record<string, string | string[] | null>): string {
  const raw = values[option.key];
  const keys = Array.isArray(raw) ? raw : typeof raw === 'string' ? [raw] : [];
  const labels = keys.map((key) => option.values.find((entry) => entry.key === key)?.label).filter(Boolean) as string[];
  return labels.length > 0 ? labels.join(' + ') : 'None';
}

function selectedInfo(option: ConfiguratorOptionDto, values: Record<string, string | string[] | null>): string | null {
  const raw = values[option.key];
  const keys = Array.isArray(raw) ? raw : typeof raw === 'string' ? [raw] : [];
  for (const key of keys) {
    const value = option.values.find((entry) => entry.key === key);
    if (value?.modelKey && MATERIAL_INFO[value.modelKey]) return MATERIAL_INFO[value.modelKey];
  }
  return null;
}

/* ── Configured model ───────────────────────────────────────────────────── */

function ConfiguredModel({
  product,
  selections,
  dimensions,
  exploded,
  lightingPreset,
  activeHotspot,
  showHotspots,
  transitionsRef,
  onReady,
  onHotspot,
  onCloseHotspot,
  onPartClick,
}: {
  product: ProductDetail;
  selections: ConfigurationSelection;
  dimensions: ConfigurationDimensions;
  exploded: boolean;
  lightingPreset: LightingPreset;
  activeHotspot: string | null;
  showHotspots: boolean;
  transitionsRef: React.MutableRefObject<Record<string, MaterialState>>;
  onReady?: () => void;
  onHotspot: (key: string) => void;
  onCloseHotspot: () => void;
  onPartClick: (key: string) => void;
}) {
  const url = product.modelUrl || '/models/lamp.glb';
  const gltf = useGLTF(url, true, true);
  const source = gltf.scene as unknown as THREE.Group;
  const transitionSource = useRef(transitionsRef.current);

  useMemo(() => registerSourceScene(url, source), [url, source]);

  const built = useMemo<BuiltModel>(() => {
    const group = buildConfiguredScene(
      product,
      { values: selections.values, lightingPreset: selections.lightingPreset, dimensions },
      { transitions: transitionSource.current },
    );
    const parts: BuiltModel['parts'] = [];
    group.traverse((object) => {
      const offset = explodeOffset(object.name);
      if (offset !== 0 && object.parent) parts.push({ node: object, baseY: object.position.y, offset });
    });
    group.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });
    return { group, parts };
  }, [product, selections.values, selections.lightingPreset, dimensions]);

  // Snapshot targets for the next rebuild, dispose the previous clone's materials.
  useEffect(() => {
    transitionsRef.current = collectMaterialTargets(built.group);
    onReady?.();
    return () => disposeConfiguredScene(built.group);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [built]);

  const hotspots = useMemo<HotspotData[]>(() => {
    const values = selections.values ?? {};
    const list: HotspotData[] = [];
    const seen = new Set<string>();
    for (const option of product.options) {
      if (seen.has(option.key)) continue;
      const position = anchorForOption(built.group, option.key);
      if (!position) continue;
      seen.add(option.key);
      const raw = values[option.key];
      const keys = Array.isArray(raw) ? raw : typeof raw === 'string' ? [raw] : [];
      const modifier = option.values
        .filter((value) => keys.includes(value.key))
        .reduce((sum, value) => sum + value.priceModifier, 0);
      list.push({
        key: option.key,
        label: option.label,
        selectedLabel: selectedValueLabels(option, values),
        description: option.description,
        info: selectedInfo(option, values),
        basePrice: modifier,
        position,
        isOption: true,
      });
    }
    if (!product.options.some((option) => option.key === 'shade')) {
      const position = nodeCenter(built.group, ['shade']);
      if (position) {
        const pseudo = PSEUDO_PARTS.shade;
        list.push({
          key: 'shade',
          label: pseudo.label,
          selectedLabel: 'Hand-blown opal glass',
          description: pseudo.description,
          info: pseudo.info,
          basePrice: null,
          position,
          isOption: false,
        });
      }
    }
    return list;
  }, [built, product.options, selections.values]);

  const handleClick = useCallback(
    (event: ThreeEvent<MouseEvent>) => {
      event.stopPropagation();
      let current: THREE.Object3D | null = event.object;
      while (current && current !== built.group) {
        const key = optionKeyForNode(current.name, product);
        if (key) {
          onPartClick(key);
          return;
        }
        current = current.parent;
      }
    },
    [built.group, onPartClick, product],
  );

  useFrame((_, delta) => {
    animateConfiguredMaterials(built.group, delta);
    if (exploded) {
      const step = 1 - Math.exp(-Math.min(0.1, delta) * 5.5);
      for (const part of built.parts) {
        part.node.position.y += (part.baseY + part.offset - part.node.position.y) * step;
      }
    }
  });

  const offsetY = modelOffsetY(product.slug);
  const isDark = lightingPreset === 'dramatic';

  return (
    <group position={[0, offsetY, 0]}>
      <primitive object={built.group} onClick={handleClick} />

      {showHotspots &&
        !exploded &&
        hotspots.map((hotspot) => {
          const active = activeHotspot === hotspot.key;
          return (
            <Html key={hotspot.key} position={hotspot.position} center zIndexRange={[40, 0]} style={{ pointerEvents: 'none' }}>
              <div className="relative" style={{ pointerEvents: 'auto' }}>
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onHotspot(hotspot.key);
                  }}
                  aria-label={`Inspect ${hotspot.label}`}
                  aria-expanded={active}
                  className={cn(
                    'group relative flex h-6 w-6 items-center justify-center rounded-full transition-transform duration-300 hover:scale-110',
                    active ? 'scale-110' : '',
                  )}
                >
                  <span
                    className={cn(
                      'absolute inset-0 rounded-full',
                      active ? 'bg-electric' : 'bg-electric/70',
                    )}
                    style={{ animation: active ? undefined : 'hotspot-ping 2.4s cubic-bezier(0.22,1,0.36,1) infinite' }}
                  />
                  <span
                    className={cn(
                      'relative flex h-5 w-5 items-center justify-center rounded-full border-2 text-white shadow-[0_4px_14px_-4px_rgba(17,18,20,0.5)] transition-colors',
                      active ? 'border-white bg-electric' : 'border-white/90 bg-graphite/85 group-hover:bg-electric',
                    )}
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-white" />
                  </span>
                  <span
                    className={cn(
                      'pointer-events-none absolute left-1/2 top-full mt-1.5 -translate-x-1/2 whitespace-nowrap rounded-full px-2.5 py-1 text-[9px] font-semibold uppercase tracking-wide2 opacity-0 shadow-sm transition-all duration-300 group-hover:opacity-100',
                      active && 'opacity-100',
                      isDark ? 'bg-paper text-graphite' : 'bg-graphite text-paper',
                    )}
                  >
                    {hotspot.label}
                  </span>
                </button>

                {active && (
                  <div
                    className={cn(
                      'absolute left-1/2 top-8 z-50 w-64 -translate-x-1/2 border p-4 text-left shadow-lift backdrop-blur-md',
                      isDark ? 'border-white/15 bg-[#15171b]/95 text-paper' : 'border-graphite/12 bg-paper/95 text-graphite',
                    )}
                    role="dialog"
                    aria-label={hotspot.label}
                  >
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        onCloseHotspot();
                      }}
                      className={cn(
                        'absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full transition',
                        isDark ? 'text-paper/50 hover:bg-white/10 hover:text-paper' : 'text-graphite/45 hover:bg-graphite/5 hover:text-graphite',
                      )}
                      aria-label="Close material information"
                    >
                      <X className="h-3 w-3" />
                    </button>
                    <p className="text-[9px] font-bold uppercase tracking-wide2 text-electric">
                      {hotspot.isOption ? 'Selection' : 'Material'}
                    </p>
                    <p className="mt-1.5 pr-5 text-[14px] font-semibold leading-snug tracking-[-0.01em]">{hotspot.label}</p>
                    <p className={cn('mt-1 text-[11px] font-medium', isDark ? 'text-electric-soft' : 'text-electric')}>{hotspot.selectedLabel}</p>
                    {hotspot.description && (
                      <p className={cn('mt-2.5 text-[11px] leading-relaxed', isDark ? 'text-paper/60' : 'text-graphite/55')}>{hotspot.description}</p>
                    )}
                    {hotspot.info && (
                      <p className={cn('mt-2 border-t pt-2 text-[11px] leading-relaxed', isDark ? 'border-white/10 text-paper/55' : 'border-graphite/10 text-graphite/55')}>
                        {hotspot.info}
                      </p>
                    )}
                    {hotspot.isOption && (
                      <p className={cn('mt-3 text-[9px] font-semibold uppercase tracking-wide2', isDark ? 'text-paper/40' : 'text-graphite/40')}>
                        Adjust it in the panel →
                      </p>
                    )}
                  </div>
                )}
              </div>
            </Html>
          );
        })}
    </group>
  );
}

/* ── Camera rig ─────────────────────────────────────────────────────────── */

function CameraRig({
  controlsRef,
  presets,
  view,
  interactive,
  reduceMotion,
  onTweenEnd,
}: {
  controlsRef: React.MutableRefObject<any>;
  presets: CameraPreset[];
  view: { preset: CameraPreset | null; nonce: number };
  interactive: boolean;
  reduceMotion: boolean;
  onTweenEnd: () => void;
}) {
  const { camera } = useThree();
  const anim = useRef<{ active: boolean; position: THREE.Vector3; target: THREE.Vector3 }>({
    active: false,
    position: new THREE.Vector3(...presets[0].position),
    target: new THREE.Vector3(...presets[0].target),
  });

  useEffect(() => {
    if (!view.preset) {
      anim.current.active = false;
      return;
    }
    anim.current.position.set(...view.preset.position);
    anim.current.target.set(...view.preset.target);
    const controls = controlsRef.current;
    if (reduceMotion && controls) {
      camera.position.copy(anim.current.position);
      controls.target.copy(anim.current.target);
      controls.update?.();
      anim.current.active = false;
      onTweenEnd();
      return;
    }
    anim.current.active = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.nonce, view.preset]);

  useFrame((state, delta) => {
    const controls = controlsRef.current;
    if (interactive && controls) {
      // Keep the subject inside the stage when panning.
      controls.target.x = THREE.MathUtils.clamp(controls.target.x, -1.7, 1.7);
      controls.target.y = THREE.MathUtils.clamp(controls.target.y, -1.7, 1.7);
      controls.target.z = THREE.MathUtils.clamp(controls.target.z, -1.0, 1.0);
    }

    if (anim.current.active && controls) {
      const step = reduceMotion ? 1 : 1 - Math.exp(-delta * 5.2);
      camera.position.lerp(anim.current.position, step);
      controls.target.lerp(anim.current.target, step);
      controls.update?.();
      if (
        camera.position.distanceTo(anim.current.position) < 0.02 &&
        controls.target.distanceTo(anim.current.target) < 0.02
      ) {
        anim.current.active = false;
        onTweenEnd();
      }
      return;
    }

    if (!interactive) {
      const t = state.clock.elapsedTime;
      camera.position.x = THREE.MathUtils.lerp(camera.position.x, Math.sin(t * 0.22) * 0.35, delta * 1.5);
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, 0.28 + Math.sin(t * 0.17) * 0.06, delta * 1.5);
      camera.lookAt(0, 0.05, 0);
    }
  });

  return null;
}

/* ── Scene ──────────────────────────────────────────────────────────────── */

function SceneContent({
  product,
  selections,
  dimensions,
  lightingPreset,
  interactive,
  className,
  onReady,
  onSelectOption,
}: ConfiguratorViewerProps) {
  const light = LIGHTING_CONFIG[lightingPreset] ?? LIGHTING_CONFIG.studio;
  const presets = useMemo(() => cameraPresets(product), [product]);
  const controlsRef = useRef<any>(null);
  const transitionsRef = useRef<Record<string, MaterialState>>({});
  const [tool, setTool] = useState<Tool>('orbit');
  const [exploded, setExploded] = useState(false);
  const [showHotspots, setShowHotspots] = useState(true);
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [activePreset, setActivePreset] = useState<PresetId | null>('overview');
  const [view, setView] = useState<{ preset: CameraPreset | null; nonce: number }>({ preset: null, nonce: 0 });
  const [activeHotspot, setActiveHotspot] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [pseudoFull, setPseudoFull] = useState(false);
  const [running, setRunning] = useState(true);
  const [webgl, setWebgl] = useState(true);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useMemo(
    () => (typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false),
    [],
  );

  /* WebGL capability check */
  useEffect(() => {
    try {
      const probe = document.createElement('canvas');
      const ok = Boolean(window.WebGLRenderingContext && (probe.getContext('webgl2') || probe.getContext('webgl')));
      setWebgl(ok);
    } catch {
      setWebgl(false);
    }
  }, []);

  /* Pause rendering when the viewer is off screen or the tab is hidden */
  useEffect(() => {
    const element = wrapperRef.current;
    let inView = true;
    let pageVisible = !document.hidden;
    const sync = () => setRunning(inView && pageVisible);
    const observer = element ? new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; sync(); }, { threshold: 0.04 }) : null;
    if (element && observer) observer.observe(element);
    const onVisibility = () => { pageVisible = !document.hidden; sync(); };
    document.addEventListener('visibilitychange', onVisibility);
    sync();
    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  /* Fullscreen (native, with a CSS fallback for browsers that block it) */
  useEffect(() => {
    const onChange = () => {
      const active = document.fullscreenElement === wrapperRef.current;
      setFullscreen(active);
      if (active) setPseudoFull(false);
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  useEffect(() => {
    if (!pseudoFull) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPseudoFull(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [pseudoFull]);

  const toggleFullscreen = async () => {
    if (fullscreen) {
      await document.exitFullscreen?.().catch(() => undefined);
      return;
    }
    if (pseudoFull) {
      setPseudoFull(false);
      return;
    }
    if (wrapperRef.current?.requestFullscreen) {
      try {
        await wrapperRef.current.requestFullscreen();
        return;
      } catch {
        // Fall through to the CSS fullscreen mode.
      }
    }
    setPseudoFull(true);
  };

  /* OrbitControls mouse mapping follows the active tool */
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    controls.mouseButtons = {
      LEFT: tool === 'pan' ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: tool === 'pan' ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN,
    };
    controls.touches = {
      ONE: tool === 'pan' ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
  }, [tool, webgl]);

  const applyPreset = useCallback(
    (preset: CameraPreset) => {
      setView({ preset, nonce: performance.now() });
      setActivePreset(preset.id);
      setPresetsOpen(false);
    },
    [],
  );

  const resetView = useCallback(() => {
    setTool('orbit');
    setExploded(false);
    setActiveHotspot(null);
    setPresetsOpen(false);
    applyPreset(presets[0]);
  }, [applyPreset, presets]);

  const handleHotspot = useCallback(
    (key: string) => {
      setActiveHotspot((current) => (current === key ? null : key));
      const option = product.options.find((entry) => entry.key === key);
      if (option) onSelectOption?.(key);
    },
    [onSelectOption, product.options],
  );

  const handlePartClick = useCallback(
    (key: string) => {
      setActiveHotspot(key);
      const option = product.options.find((entry) => entry.key === key);
      if (option) onSelectOption?.(key);
    },
    [onSelectOption, product.options],
  );

  const isDark = lightingPreset === 'dramatic';
  const full = fullscreen || pseudoFull;
  const toolButton = (active: boolean) =>
    cn(
      'flex h-9 w-9 items-center justify-center rounded-full transition-all duration-300',
      active
        ? isDark
          ? 'bg-paper text-graphite'
          : 'bg-graphite text-paper'
        : isDark
          ? 'text-paper/65 hover:bg-white/10 hover:text-paper'
          : 'text-graphite/60 hover:bg-graphite/[0.06] hover:text-graphite',
    );
  const toolbarShell = cn(
    'pointer-events-auto flex flex-col items-center gap-0.5 rounded-full border p-1 shadow-[0_16px_40px_-20px_rgba(17,18,20,0.45)] backdrop-blur-xl',
    isDark ? 'border-white/15 bg-black/40' : 'border-graphite/12 bg-paper/85',
  );

  const fallback = (
    <div className="flex h-full w-full flex-col items-center justify-center gap-5 p-8 text-center">
      <img src={product.imageUrl || '/images/halo-floor-lamp.jpg'} alt={product.name} className="max-h-[55%] w-auto object-contain opacity-90" />
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wide2 text-graphite/60">3D preview is not available on this device</p>
        <p className="mx-auto mt-2 max-w-xs text-[12px] leading-relaxed text-graphite/45">
          The studio still calculates every valid configuration. Choose options in the panel to update the price.
        </p>
      </div>
    </div>
  );

  return (
    <div
      ref={wrapperRef}
      className={cn('relative h-full w-full overflow-hidden', light.wrapperClass, full && 'fixed inset-0 z-[9450] h-screen w-screen', className)}
      data-cursor="drag"
    >
      {!webgl ? (
        fallback
      ) : (
        <ViewerBoundary fallback={fallback}>
          <Canvas
            shadows
            frameloop={running ? 'always' : 'never'}
            dpr={typeof window !== 'undefined' && (window.navigator.hardwareConcurrency ?? 8) <= 4 ? [1, 1.25] : [1, 1.8]}
            camera={{ position: presets[0].position, fov: 32, near: 0.1, far: 60 }}
            gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
            style={{ touchAction: interactive ? 'none' : 'auto' }}
          >
            {light.background && <color attach="background" args={[light.background]} />}
            <ambientLight color={light.ambient.color} intensity={light.ambient.intensity} />
            <spotLight
              color={light.key.color}
              intensity={light.key.intensity}
              position={light.key.position}
              angle={light.key.angle}
              penumbra={light.key.penumbra}
              decay={2}
              castShadow
              shadow-mapSize={[1024, 1024]}
              shadow-bias={-0.0002}
            />
            {lightingPreset === 'warm' ? (
              <pointLight color={light.fill.color} intensity={light.fill.intensity} position={light.fill.position} distance={12} decay={2} />
            ) : (
              <directionalLight color={light.fill.color} intensity={light.fill.intensity} position={light.fill.position} />
            )}
            <spotLight
              color={light.rim.color}
              intensity={light.rim.intensity}
              position={light.rim.position}
              angle={light.rim.angle}
              penumbra={0.8}
              decay={2}
            />

            <Environment resolution={256} frames={1} environmentIntensity={light.environmentIntensity}>
              <Lightformer form="rect" intensity={lightingPreset === 'dramatic' ? 1.2 : 2.6} color="#ffffff" position={[0, 5, 2]} scale={[8, 4, 1]} target={[0, 0, 0]} />
              <Lightformer form="rect" intensity={lightingPreset === 'warm' ? 3 : 1.5} color={lightingPreset === 'warm' ? '#ffb36b' : '#bcd0ff'} position={[-5, 1.5, -2]} scale={[4, 6, 1]} target={[0, 0, 0]} />
              <Lightformer form="rect" intensity={lightingPreset === 'dramatic' ? 2.6 : 1.3} color={lightingPreset === 'dramatic' ? '#6b8cff' : '#ffe0c2'} position={[5, 0.5, 1]} scale={[3, 5, 1]} target={[0, 0, 0]} />
              <Lightformer form="ring" intensity={lightingPreset === 'studio' ? 1.8 : 0.9} color="#ffffff" position={[0, 1.5, 6]} scale={2.4} target={[0, 0, 0]} />
              <Lightformer form="rect" intensity={0.8} color="#ffffff" position={[0, -3, 1]} scale={[10, 3, 1]} target={[0, 0, 0]} />
            </Environment>

            <Suspense fallback={null}>
              <ConfiguredModel
                product={product}
                selections={selections}
                dimensions={dimensions}
                exploded={exploded}
                lightingPreset={lightingPreset}
                activeHotspot={activeHotspot}
                showHotspots={showHotspots && interactive !== false}
                transitionsRef={transitionsRef}
                onReady={onReady}
                onHotspot={handleHotspot}
                onCloseHotspot={() => setActiveHotspot(null)}
                onPartClick={handlePartClick}
              />
            </Suspense>

            <ContactShadows
              position={[0, -1.52, 0]}
              opacity={light.shadowOpacity}
              scale={9}
              blur={2.6}
              far={3.2}
              resolution={512}
              color={light.shadowColor}
            />

            {interactive !== false && (
              <OrbitControls
                ref={controlsRef}
                makeDefault
                enablePan
                enableDamping
                dampingFactor={0.075}
                rotateSpeed={0.72}
                zoomSpeed={0.78}
                panSpeed={0.7}
                screenSpacePanning
                minDistance={2.1}
                maxDistance={11}
                minPolarAngle={Math.PI * 0.12}
                maxPolarAngle={Math.PI * 0.86}
                target={presets[0].target}
                onStart={() => {
                  // The user takes over: stop any running camera tween.
                  setActivePreset(null);
                  setActiveHotspot(null);
                  setView((current) => ({ preset: null, nonce: current.nonce }));
                }}
              />
            )}
            <CameraRig
              controlsRef={controlsRef}
              presets={presets}
              view={view}
              interactive={interactive !== false}
              reduceMotion={reduceMotion}
              onTweenEnd={() => undefined}
            />
          </Canvas>
        </ViewerBoundary>
      )}

      {/* Viewer toolbar */}
      {interactive !== false && webgl && (
        <div className="pointer-events-none absolute inset-0 z-30">
          <div className={cn('absolute right-3 top-1/2 -translate-y-1/2 md:right-4', full && 'right-5')}>
            <div className={toolbarShell} role="toolbar" aria-label="3D view controls">
              <div className="flex flex-col gap-0.5 border-b border-current/10 pb-1" role="group" aria-label="Drag tool">
                <button
                  type="button"
                  onClick={() => setTool('orbit')}
                  className={toolButton(tool === 'orbit')}
                  aria-label="Rotate mode — drag to orbit"
                  aria-pressed={tool === 'orbit'}
                  title="Rotate: drag to orbit"
                >
                  <Rotate3d className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setTool('pan')}
                  className={toolButton(tool === 'pan')}
                  aria-label="Position mode — drag to move the view"
                  aria-pressed={tool === 'pan'}
                  title="Position: drag to move the object in view"
                >
                  <Move className="h-4 w-4" />
                </button>
              </div>

              <button type="button" onClick={resetView} className={toolButton(false)} aria-label="Reset camera and view" title="Reset view">
                <RotateCcw className="h-4 w-4" />
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setPresetsOpen((open) => !open)}
                  className={toolButton(presetsOpen)}
                  aria-label="Camera presets"
                  aria-expanded={presetsOpen}
                  title="Camera presets"
                >
                  <Camera className="h-4 w-4" />
                </button>
                {presetsOpen && (
                  <div
                    className={cn(
                      'pointer-events-auto absolute right-full top-1/2 mr-2 w-44 -translate-y-1/2 border p-1.5 shadow-lift backdrop-blur-xl',
                      isDark ? 'border-white/15 bg-[#15171b]/95 text-paper' : 'border-graphite/12 bg-paper/95 text-graphite',
                    )}
                    role="menu"
                    aria-label="Camera presets"
                  >
                    {presets.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        role="menuitem"
                        onClick={() => applyPreset(preset)}
                        className={cn(
                          'flex w-full items-center justify-between gap-3 px-2.5 py-2 text-left text-[10px] font-semibold uppercase tracking-wide2 transition-colors',
                          activePreset === preset.id
                            ? isDark ? 'bg-white/10 text-paper' : 'bg-graphite/[0.06] text-graphite'
                            : isDark ? 'text-paper/60 hover:bg-white/5 hover:text-paper' : 'text-graphite/55 hover:bg-graphite/[0.04] hover:text-graphite',
                        )}
                      >
                        {preset.label}
                        {activePreset === preset.id && <Check className="h-3 w-3 text-electric" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setExploded((value) => !value)}
                className={toolButton(exploded)}
                aria-label="Exploded view"
                aria-pressed={exploded}
                title="Exploded view: separate the parts"
              >
                <Layers className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => setShowHotspots((value) => !value)}
                className={toolButton(showHotspots)}
                aria-label="Component hotspots"
                aria-pressed={showHotspots}
                title="Show or hide component hotspots"
              >
                <MapPin className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                className={toolButton(full)}
                aria-label={full ? 'Exit fullscreen inspection' : 'Fullscreen inspection'}
                title={full ? 'Exit fullscreen' : 'Inspect fullscreen'}
              >
                {full ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Mode caption */}
          <div
            className={cn(
              'absolute bottom-4 left-4 hidden items-center gap-2 rounded-full border px-3 py-1.5 text-[9px] font-semibold uppercase tracking-wide2 backdrop-blur-md transition-opacity duration-300 sm:flex md:bottom-5 md:left-5',
              isDark ? 'border-white/15 bg-black/35 text-paper/70' : 'border-graphite/10 bg-paper/80 text-graphite/60',
              !exploded && tool === 'orbit' && !full && 'opacity-0',
            )}
            aria-live="polite"
          >
            {exploded ? <Layers className="h-3 w-3 text-electric" /> : <Move className="h-3 w-3 text-electric" />}
            {exploded ? 'Exploded view · parts separated' : 'Position mode · drag to move the object'}
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Error boundary and default export ──────────────────────────────────── */

class ViewerBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export default function ConfiguratorViewer(props: ConfiguratorViewerProps) {
  return <SceneContent {...props} />;
}
