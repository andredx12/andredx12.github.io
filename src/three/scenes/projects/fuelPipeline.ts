/* Brazil Fuel Data Pipeline: as coletas da ANP saem da camada raw, passam pela silver e chegam na gold */
import {
  AdditiveBlending,
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
  Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { motion } from "../../engine/motion";
import { clamp, damp, lerp, outBack, outCubic } from "../../lib/math";
import { materials } from "../../lib/studio";
import { glowTexture } from "../../lib/textures";
import { createProjectView, type ProjectAnimation } from "./kit";

/** Camadas da arquitetura medalhão, na ordem do fluxo. */
export const LAYERS = ["raw", "silver", "gold"] as const;
export type Layer = (typeof LAYERS)[number];

/** Total de coletas no modelo final, igual ao da tabela fato. */
export const TOTAL_ROWS = 1_703_139;

export interface PipelineStatus {
  rows: number;
  active: number;
}

export interface FuelPipelineOptions {
  onStatus(status: PipelineStatus): void;
}

const PACKETS = 18;
/* Momentos da animação, em segundos */
const BUILD = 1.2;
const LOAD_END = 6.2;
const DURATION = 7;
const REPLAY_FROM = 1.2;

/* Posição de cada camada sobre o palco, em diagonal */
const SPOTS = [new Vector3(-0.78, 0, 0.36), new Vector3(0, 0, 0), new Vector3(0.78, 0, -0.36)];
const HEIGHTS = [0.42, 0.52, 0.62];

function makeLayer(root: Group, i: number) {
  const group = new Group();
  group.position.copy(SPOTS[i]);
  const mats = [
    materials.graphite,
    new MeshStandardMaterial({ color: 0xc3cad8, metalness: 0.9, roughness: 0.28 }),
    new MeshStandardMaterial({ color: 0xf2c14e, metalness: 0.85, roughness: 0.3, emissive: 0x6b4a00, emissiveIntensity: 0.15 }),
  ];
  const h = HEIGHTS[i];
  /* banco em discos empilhados, como o ícone de banco de dados */
  const disks = 3;
  for (let d = 0; d < disks; d++) {
    const disk = new Mesh(new CylinderGeometry(0.26, 0.26, h / disks - 0.02, 48), mats[i]);
    disk.position.y = (d + 0.5) * (h / disks);
    group.add(disk);
  }
  const rim = new Mesh(new TorusGeometry(0.262, 0.008, 8, 64), materials.electric);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = h + 0.002;
  group.add(rim);

  const glow = new Sprite(new SpriteMaterial({ map: glowTexture, color: i === 2 ? 0xf2c14e : 0x6b95ff, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
  glow.scale.setScalar(0.9);
  glow.position.y = h + 0.12;
  glow.material.opacity = 0;
  group.add(glow);
  root.add(group);
  return { group, glow, h, level: 0 };
}

function buildPipeline(root: Group, { onStatus }: FuelPipelineOptions): ProjectAnimation {
  const layers = [0, 1, 2].map((i) => makeLayer(root, i));

  /* pacotes de dados: começam cinzas e bagunçados e saem azuis e alinhados */
  const packetMat = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0.3 });
  const packets = new InstancedMesh(new RoundedBoxGeometry(0.075, 0.05, 0.075, 2, 0.012), packetMat, PACKETS);
  root.add(packets);
  const raw = new Color(0x7b849c);
  const clean = new Color(0x6b95ff);
  const gold = new Color(0xf2c14e);
  const tint = new Color();
  const m4 = new Matrix4();
  const q = new Quaternion();
  const pos = new Vector3();
  const scale = new Vector3();
  const axis = new Vector3(0.3, 1, 0.2).normalize();

  /** Ponto no caminho raw → silver → gold, com arco por cima de cada camada. */
  function along(p: number, out: Vector3) {
    const seg = Math.min(1, Math.floor(p * 2));
    const f = p * 2 - seg;
    const a = SPOTS[seg];
    const b = SPOTS[seg + 1];
    const ya = HEIGHTS[seg] + 0.08;
    const yb = HEIGHTS[seg + 1] + 0.08;
    out.set(lerp(a.x, b.x, f), lerp(ya, yb, f) + Math.sin(f * Math.PI) * 0.32, lerp(a.z, b.z, f));
    return out;
  }

  let shown = "";
  function report(rows: number, active: number) {
    const key = `${rows}-${active}`;
    if (key === shown) return;
    shown = key;
    onStatus({ rows, active });
  }

  function pose(t: number, clock: number) {
    const reduced = motion.reduced;
    layers.forEach((layer, i) => {
      const grow = outBack(clamp((t - i * 0.25) / 0.6));
      layer.group.scale.set(1, Math.max(0.001, grow), 1);
      layer.group.visible = grow > 0.002;
    });

    const flowing = t > BUILD && !reduced;
    const progress = clamp((t - BUILD) / (LOAD_END - BUILD));
    for (let k = 0; k < PACKETS; k++) {
      const p = (clock * 0.22 + k / PACKETS) % 1;
      along(p, pos);
      const jitter = (1 - clamp(p * 2)) * 0.05;
      pos.x += Math.sin(k * 12.9) * jitter;
      pos.z += Math.cos(k * 7.3) * jitter;
      q.setFromAxisAngle(axis, (1 - clamp(p * 2)) * (k % 5) * 0.6);
      const edge = Math.min(p, 1 - p) * 12;
      const s = flowing ? clamp(edge) : 0;
      scale.setScalar(Math.max(0.001, s));
      packets.setMatrixAt(k, m4.compose(pos, q, scale));
      if (p < 0.5) tint.copy(raw).lerp(clean, clamp((p - 0.35) / 0.15));
      else tint.copy(clean).lerp(gold, clamp((p - 0.85) / 0.15));
      packets.setColorAt(k, tint);
    }
    packets.instanceMatrix.needsUpdate = true;
    if (packets.instanceColor) packets.instanceColor.needsUpdate = true;

    const rows = reduced ? TOTAL_ROWS : Math.round(outCubic(progress) * TOTAL_ROWS);
    const active = t < BUILD ? 0 : progress < 1 ? Math.min(2, Math.floor((clock * 0.22 * 3) % 3)) : 2;
    report(rows, active);
    return active;
  }

  let elapsed = 99;
  let clock = 0;
  pose(0, 0);

  return {
    play() {
      elapsed = motion.reduced ? DURATION : 0;
    },
    hover(on) {
      if (on && elapsed > DURATION) elapsed = REPLAY_FROM;
    },
    tap() {
      if (elapsed > DURATION) elapsed = REPLAY_FROM;
    },
    update(_t, dt) {
      if (elapsed < 90) elapsed += dt;
      clock += dt;
      const t = Math.min(elapsed, DURATION);
      const active = pose(t, clock);
      layers.forEach((layer, i) => {
        layer.level = damp(layer.level, t > BUILD && i === active ? 1 : 0, 8, dt);
        layer.glow.material.opacity = layer.level * 0.55;
      });
    },
  };
}

export const createFuelPipelineScene = (viewport: HTMLElement, options: FuelPipelineOptions) =>
  createProjectView("Brazil Fuel Data Pipeline", viewport, { distance: 4.5, look: [0, 0.32, 0] }, (root) => buildPipeline(root, options));
