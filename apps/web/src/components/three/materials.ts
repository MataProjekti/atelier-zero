import * as THREE from 'three';
import type { ConfiguratorOptionDto, LightingPreset, ProductDetail } from '@atelier-zero/shared-types';

export interface MaterialPreset {
  color?: string;
  metalness?: number;
  roughness?: number;
  clearcoat?: number;
  clearcoatRoughness?: number;
  emissive?: string;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
}

/**
 * Physical material presets keyed by `modelKey`.
 * Keys without a solid colour (oiled, lacquered) are finish overlays that keep the body colour.
 */
export const MATERIAL_PRESETS: Record<string, MaterialPreset> = {
  aluminium: { color: '#C9CDD2', metalness: 0.92, roughness: 0.28, clearcoat: 0.15, clearcoatRoughness: 0.4 },
  'brushed-steel': { color: '#B7BCC2', metalness: 1.0, roughness: 0.38, clearcoat: 0.1, clearcoatRoughness: 0.4 },
  'matte-black': { color: '#1B1C1F', metalness: 0.5, roughness: 0.58, clearcoat: 0.2, clearcoatRoughness: 0.5 },
  'blackened-steel': { color: '#24262A', metalness: 0.78, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.45 },
  'wood-walnut': { color: '#5C3A24', metalness: 0.0, roughness: 0.46, clearcoat: 0.2, clearcoatRoughness: 0.55 },
  'oak-natural': { color: '#C8A97E', metalness: 0.0, roughness: 0.52, clearcoat: 0.14, clearcoatRoughness: 0.55 },
  'cast-iron': { color: '#2E3033', metalness: 0.55, roughness: 0.66 },
  travertine: { color: '#D8CDBA', metalness: 0.02, roughness: 0.84 },
  // Finish overlays
  'finish-matte': { color: '#1B1C1F', metalness: 0.5, roughness: 0.6, clearcoat: 0.08, clearcoatRoughness: 0.6 },
  'finish-chrome': { color: '#E8ECF0', metalness: 1.0, roughness: 0.06, clearcoat: 1.0, clearcoatRoughness: 0.03 },
  'finish-satin-brass': { color: '#C7A76A', metalness: 0.95, roughness: 0.28, clearcoat: 0.3, clearcoatRoughness: 0.25 },
  'finish-oiled': { metalness: 0.0, roughness: 0.54, clearcoat: 0.12, clearcoatRoughness: 0.58 },
  'finish-lacquered': { roughness: 0.2, clearcoat: 0.65, clearcoatRoughness: 0.12 },
  // Accents
  'accent-bone': { color: '#EDE8DC', metalness: 0.25, roughness: 0.38, clearcoat: 0.25 },
  'accent-signal-blue': { color: '#1F4BFF', metalness: 0.35, roughness: 0.3, clearcoat: 0.55, clearcoatRoughness: 0.2 },
  'accent-oxide': { color: '#A4472E', metalness: 0.35, roughness: 0.42, clearcoat: 0.3 },
  'accent-blackened': { color: '#24262A', metalness: 0.65, roughness: 0.42 },
  'accent-brass': { color: '#B08D57', metalness: 0.95, roughness: 0.3, clearcoat: 0.3 },
};

/** Short, human descriptions shown in material popovers. */
export const MATERIAL_INFO: Record<string, string> = {
  aluminium: 'Bead-blasted, anodised aluminium with a soft metallic grain. Light and precise.',
  'brushed-steel': 'Hand-brushed stainless steel, satin in one direction. Bright, honest, slow to show wear.',
  'matte-black': 'Powder-coated matte black. Absorbs light and sharpens the silhouette.',
  'finish-chrome': 'Mirror-polished chrome. Reflects the room and the piece around it.',
  'finish-satin-brass': 'Satin brass, hand-finished, gathers a warm patina over the years.',
  'wood-walnut': 'Solid European walnut, hand-oiled three times for a deep umber glow.',
  'oak-natural': 'Quarter-sawn oak, oiled to a pale honey tone.',
  'blackened-steel': 'Hot-blackened steel with a velvety matte surface.',
  'cast-iron': 'Sand-cast iron with a fine, tactile grain. Weighted to stay still.',
  'finish-oiled': 'Hand-oiled finish. Feeds the timber and keeps the grain soft to the touch.',
  'finish-lacquered': 'Satin lacquer. A protective sheen that resists daily marks.',
  'accent-bone': 'Bone-white lacquer for a quiet, warm contrast.',
  'accent-signal-blue': 'Signal blue — one electric accent, used sparingly.',
  'accent-oxide': 'Oxide red, drawn from fired clay and iron.',
  'accent-blackened': 'Blackened metal hardware for a calm, architectural line.',
  'accent-brass': 'Aged brass hardware, waxed by hand.',
  'accent-cedar': 'Cedar-toned underside for a warm reflected light.',
};

/** Full opal glass for shades that are not configurable. */
const OPAL_SHADE: MaterialPreset = {
  color: '#efe7d9',
  metalness: 0,
  roughness: 0.34,
  clearcoat: 0.3,
  clearcoatRoughness: 0.4,
  emissive: '#ffd39a',
  emissiveIntensity: 0.18,
};

export interface LightingPresetConfig {
  background: string | null;
  environmentIntensity: number;
  ambient: { color: string; intensity: number };
  key: { color: string; intensity: number; position: [number, number, number]; angle: number; penumbra: number };
  fill: { color: string; intensity: number; position: [number, number, number] };
  rim: { color: string; intensity: number; position: [number, number, number]; angle: number };
  shadowOpacity: number;
  shadowColor: string;
  wrapperClass: string;
  label: string;
}

export const LIGHTING_CONFIG: Record<LightingPreset, LightingPresetConfig> = {
  studio: {
    background: null,
    environmentIntensity: 0.9,
    ambient: { color: '#ffffff', intensity: 0.45 },
    key: { color: '#ffffff', intensity: 165, position: [3.5, 5, 4.2], angle: 0.62, penumbra: 0.85 },
    fill: { color: '#dbe5ff', intensity: 1.25, position: [-4, 1.6, -2] },
    rim: { color: '#ffffff', intensity: 90, position: [-2.5, 3.5, -4], angle: 0.55 },
    shadowOpacity: 0.3,
    shadowColor: '#111214',
    wrapperClass: 'bg-[radial-gradient(120%_95%_at_50%_35%,#f9f7f2_0%,#ebe7de_68%,#dcd6ca_100%)]',
    label: 'Studio',
  },
  warm: {
    background: null,
    environmentIntensity: 0.38,
    ambient: { color: '#ffd7b0', intensity: 0.3 },
    key: { color: '#ffb36b', intensity: 185, position: [2.6, 4, 3], angle: 0.56, penumbra: 0.9 },
    fill: { color: '#ff9b5c', intensity: 28, position: [-3, 1.2, -1.6] },
    rim: { color: '#ffd9a8', intensity: 60, position: [-1.5, 3, -4], angle: 0.5 },
    shadowOpacity: 0.3,
    shadowColor: '#3a2414',
    wrapperClass: 'bg-[radial-gradient(120%_95%_at_50%_40%,#f6e7d3_0%,#e9d2b5_55%,#b99672_100%)]',
    label: 'Warm interior',
  },
  dramatic: {
    background: '#0f1013',
    environmentIntensity: 0.26,
    ambient: { color: '#8fa0ff', intensity: 0.1 },
    key: { color: '#ffffff', intensity: 280, position: [4.2, 5, 2.4], angle: 0.34, penumbra: 0.72 },
    fill: { color: '#1f4bff', intensity: 52, position: [-3, 1, -3] },
    rim: { color: '#7a9bff', intensity: 160, position: [-2, 3, -4], angle: 0.42 },
    shadowOpacity: 0.55,
    shadowColor: '#000000',
    wrapperClass: 'bg-[radial-gradient(100%_85%_at_62%_30%,#232631_0%,#111318_55%,#08090b_100%)]',
    label: 'Dramatic',
  },
};

/** A snapshot of a material's animated properties, used to cross-fade between selections. */
export interface MaterialState {
  color: string;
  metalness: number;
  roughness: number;
  clearcoat: number;
  clearcoatRoughness: number;
}

interface AzMaterialUserData {
  azAnimated?: boolean;
  azOwned?: boolean;
  azRole?: string;
  azTarget?: {
    color: THREE.Color;
    metalness: number;
    roughness: number;
    clearcoat: number;
    clearcoatRoughness: number;
  };
}

function stateFromPreset(preset: MaterialPreset, fallbackColor: string): MaterialState {
  return {
    color: preset.color || fallbackColor,
    metalness: preset.metalness ?? 0.2,
    roughness: preset.roughness ?? 0.5,
    clearcoat: preset.clearcoat ?? 0,
    clearcoatRoughness: preset.clearcoatRoughness ?? 0.3,
  };
}

export function makePhysicalMaterial(
  preset: MaterialPreset,
  fallbackColor = '#C9CDD2',
  role?: string,
  transitions?: Record<string, MaterialState>,
): THREE.MeshPhysicalMaterial {
  const target = stateFromPreset(preset, fallbackColor);
  const start = (role && transitions?.[role]) || target;
  const material = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(start.color),
    metalness: start.metalness,
    roughness: start.roughness,
    clearcoat: start.clearcoat,
    clearcoatRoughness: start.clearcoatRoughness,
    envMapIntensity: 1.25,
    transparent: preset.transparent ?? false,
    opacity: preset.opacity ?? 1,
  });
  if (preset.emissive) {
    material.emissive = new THREE.Color(preset.emissive);
    material.emissiveIntensity = preset.emissiveIntensity ?? 1;
  }
  const data = material.userData as AzMaterialUserData;
  data.azOwned = true;
  if (role) {
    data.azAnimated = true;
    data.azRole = role;
    data.azTarget = {
      color: new THREE.Color(target.color),
      metalness: target.metalness,
      roughness: target.roughness,
      clearcoat: target.clearcoat,
      clearcoatRoughness: target.clearcoatRoughness,
    };
  }
  return material;
}

function mergePresets(base?: MaterialPreset, overlay?: MaterialPreset): MaterialPreset | null {
  if (!base && !overlay) return null;
  const keys: (keyof MaterialPreset)[] = ['color', 'metalness', 'roughness', 'clearcoat', 'clearcoatRoughness', 'emissive', 'emissiveIntensity', 'transparent', 'opacity'];
  const merged: MaterialPreset = {};
  for (const key of keys) {
    const value = overlay?.[key] ?? base?.[key];
    if (value !== undefined) {
      (merged as Record<string, unknown>)[key] = value;
    }
  }
  return merged;
}

function selectedKeys(option: ConfiguratorOptionDto, selections: Record<string, string | string[] | null>): string[] {
  const raw = selections[option.key];
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string' && raw.length > 0) return [raw];
  return [];
}

export function presetForOptionValue(option: ConfiguratorOptionDto, valueKey: string | undefined): MaterialPreset | undefined {
  if (!valueKey) return undefined;
  const value = option.values.find((entry) => entry.key === valueKey);
  if (!value) return undefined;
  const preset = value.modelKey ? MATERIAL_PRESETS[value.modelKey] : undefined;
  if (preset) return preset;
  if (value.swatch) return { color: value.swatch, metalness: 0.25, roughness: 0.5 };
  return undefined;
}

function isDescendantOf(node: THREE.Object3D, ancestor: THREE.Object3D): boolean {
  let current: THREE.Object3D | null = node.parent;
  while (current) {
    if (current === ancestor) return true;
    current = current.parent;
  }
  return false;
}

function findNodes(root: THREE.Object3D, predicate: (name: string) => boolean): THREE.Object3D[] {
  const found: THREE.Object3D[] = [];
  root.traverse((object) => {
    if (!object.name || !predicate(object.name)) return;
    if (found.some((parent) => isDescendantOf(object, parent))) return;
    found.push(object);
  });
  return found;
}

function applyMaterialToNode(node: THREE.Object3D, material: THREE.Material): void {
  node.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) {
      const previous = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      // Dispose any material we created for an earlier build on this clone.
      previous.forEach((entry) => {
        if ((entry?.userData as AzMaterialUserData | undefined)?.azOwned) entry.dispose();
      });
      mesh.material = material;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  });
}

export interface BuildSceneOptions {
  /** Previous material targets, keyed by role. Lets new materials fade from the old look. */
  transitions?: Record<string, MaterialState>;
}

/**
 * Clone a GLB scene, apply the selected materials/finishes/components and return
 * a ready-to-render group. Also handles the product's dimension scaling.
 */
export function buildConfiguredScene(
  product: ProductDetail,
  selections: ProductConfigSelections,
  options: BuildSceneOptions = {},
): THREE.Group {
  const url = product.modelUrl || '/models/lamp.glb';
  const transitions = options.transitions;
  const clone = cachedScenes.get(url)?.clone(true) ?? new THREE.Group();
  const values = selections.values ?? {};
  const bodyOption = product.options.find((option) => option.key === 'body');
  const finishOption = product.options.find((option) => ['finish', 'surface'].includes(option.key) || option.optionType === 'FINISH');

  // ── Components: hide everything, then reveal selected ones ───────────────
  const componentOptions = product.options.filter((option) => option.multiple || option.optionType === 'COMPONENT');
  const componentOptionKeys = new Set(componentOptions.map((option) => option.key));
  clone.traverse((object) => {
    if (object.name.startsWith('comp-')) object.visible = false;
  });
  for (const option of componentOptions) {
    const active = new Set(selectedKeys(option, values));
    for (const value of option.values) {
      if (!value.modelKey) continue;
      const target = clone.getObjectByName(value.modelKey);
      if (target) target.visible = active.has(value.key);
    }
  }

  // ── Opal shade: keep it luminous and readable on light backgrounds ──────
  const hasShadeOption = product.options.some((option) => option.key === 'shade');
  if (!hasShadeOption) {
    const shadeNode = clone.getObjectByName('shade');
    if (shadeNode) {
      applyMaterialToNode(shadeNode, makePhysicalMaterial(OPAL_SHADE, '#efe7d9', 'shade', transitions));
    }
  }

  // ── Body + finish compose into one physical material ─────────────────────
  const bodyKey = bodyOption ? selectedKeys(bodyOption, values)[0] : undefined;
  const finishKey = finishOption ? selectedKeys(finishOption, values)[0] : undefined;
  const bodyPreset = bodyOption ? presetForOptionValue(bodyOption, bodyKey) : undefined;
  const finishPreset = finishOption ? presetForOptionValue(finishOption, finishKey) : undefined;
  const bodyFinal = mergePresets(bodyPreset, finishPreset);
  if (bodyFinal) {
    const material = makePhysicalMaterial(bodyFinal, '#C9CDD2', 'body', transitions);
    for (const node of findNodes(clone, (name) => name === 'body' || name.startsWith('body-'))) {
      applyMaterialToNode(node, material);
    }
  }

  // ── Remaining single-choice options (base, accent, shade, ...) ────────────
  for (const option of product.options) {
    if (option === bodyOption || option === finishOption) continue;
    if (componentOptionKeys.has(option.key)) continue;
    if (option.multiple) continue;
    const key = selectedKeys(option, values)[0];
    const preset = presetForOptionValue(option, key);
    if (!preset) continue;
    let targets = findNodes(clone, (name) => name === option.key || name.startsWith(`${option.key}-`));
    if (targets.length === 0 && key) {
      const value = option.values.find((entry) => entry.key === key);
      if (value?.modelKey) targets = findNodes(clone, (name) => name === value.modelKey);
    }
    if (targets.length === 0) continue;
    const material = makePhysicalMaterial(preset, '#C9CDD2', option.key, transitions);
    targets.forEach((node) => applyMaterialToNode(node, material));
  }

  // ── Dimension-driven scale ────────────────────────────────────────────────
  const scale = dimensionScale(product, selections.dimensions ?? {});
  clone.scale.set(scale[0], scale[1], scale[2]);

  const wrapper = new THREE.Group();
  wrapper.add(clone);
  wrapper.name = 'configured-object';
  return wrapper;
}

/** Snapshot the targets of every animated material so the next build can fade from them. */
export function collectMaterialTargets(root: THREE.Object3D): Record<string, MaterialState> {
  const states: Record<string, MaterialState> = {};
  const seen = new Set<THREE.Material>();
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of list) {
      if (!material || seen.has(material)) continue;
      seen.add(material);
      const data = material.userData as AzMaterialUserData;
      if (!data.azAnimated || !data.azRole || !data.azTarget) continue;
      states[data.azRole] = {
        color: `#${data.azTarget.color.getHexString()}`,
        metalness: data.azTarget.metalness,
        roughness: data.azTarget.roughness,
        clearcoat: data.azTarget.clearcoat,
        clearcoatRoughness: data.azTarget.clearcoatRoughness,
      };
    }
  });
  return states;
}

/** Ease animated materials toward their target values. Call once per frame. */
export function animateConfiguredMaterials(root: THREE.Object3D, delta: number): void {
  const factor = 1 - Math.exp(-Math.min(0.1, delta) * 8);
  const seen = new Set<THREE.Material>();
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const raw of list) {
      const material = raw as THREE.MeshPhysicalMaterial;
      if (!material || seen.has(material)) continue;
      seen.add(material);
      const data = material.userData as AzMaterialUserData;
      if (!data.azAnimated || !data.azTarget) continue;
      const target = data.azTarget;
      material.color.lerp(target.color, factor);
      material.metalness += (target.metalness - material.metalness) * factor;
      material.roughness += (target.roughness - material.roughness) * factor;
      material.clearcoat += (target.clearcoat - material.clearcoat) * factor;
      material.clearcoatRoughness += (target.clearcoatRoughness - material.clearcoatRoughness) * factor;
    }
  });
}

/** Dispose materials that were created for a configured clone (shared geometry stays intact). */
export function disposeConfiguredScene(root: THREE.Object3D): void {
  const disposed = new Set<THREE.Material>();
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const raw of list) {
      const material = raw as THREE.Material;
      if (!material || disposed.has(material)) continue;
      const data = material.userData as AzMaterialUserData;
      if (data.azOwned) {
        disposed.add(material);
        material.dispose();
      }
    }
  });
}

function dimensionScale(product: ProductDetail, dimensions: Record<string, number>): [number, number, number] {
  const rule = (keys: string[]) => product.dimensionRules.find((entry) => keys.includes(entry.key.toLowerCase()));
  const ratio = (keys: string[], factor = 1) => {
    const entry = rule(keys);
    if (!entry || !dimensions[entry.key]) return 1;
    const raw = Math.min(1.35, Math.max(0.72, dimensions[entry.key] / entry.defaultValue));
    return 1 + (raw - 1) * factor;
  };
  const slug = product.slug;
  if (slug.includes('pendant')) {
    const width = ratio(['width', 'diameter'], 0.9);
    const drop = ratio(['drop', 'height'], 0.35);
    return [width, drop, width];
  }
  if (slug.includes('console')) {
    return [ratio(['width'], 1), ratio(['height'], 0.5), ratio(['depth'], 1)];
  }
  if (slug.includes('lamp')) {
    const diameter = ratio(['diameter', 'width'], 0.85);
    return [diameter, ratio(['height'], 0.6), diameter];
  }
  return [1, 1, 1];
}

export type ProductConfigSelections = {
  values: Record<string, string | string[] | null>;
  lightingPreset?: LightingPreset;
  dimensions?: Record<string, number>;
};

// Cached raw GLTF scenes keyed by URL; populated by the viewer after useGLTF resolves.
const cachedScenes = new Map<string, THREE.Group>();

export function registerSourceScene(url: string, scene: THREE.Group): void {
  if (!cachedScenes.has(url)) cachedScenes.set(url, scene);
}

/** Vertical framing offset per model so each object sits well in the 3D frame. */
export function modelOffsetY(slug: string): number {
  if (slug.includes('pendant')) return -0.1;
  if (slug.includes('console')) return -0.12;
  if (slug.includes('chair')) return 0.05;
  if (slug.includes('table')) return 0.06;
  return 0;
}
