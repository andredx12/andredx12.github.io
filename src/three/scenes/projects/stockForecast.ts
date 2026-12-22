/* Previsão de Consumo de Estoque: as barras do consumo diário sobem, a reta da regressão aparece e prevê os últimos dias */
import {
  AdditiveBlending,
  BoxGeometry,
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
  Vector3,
} from "three";
import { motion } from "../../engine/motion";
import { clamp, outBack, outCubic } from "../../lib/math";
import { materials } from "../../lib/studio";
import { glowTexture } from "../../lib/textures";
import { createProjectView, type ProjectAnimation } from "./kit";

/** Erro médio da previsão nos últimos 14 dias, igual ao do notebook. */
export const MAE = 2.82;

export interface ForecastStatus {
  /** 0 histórico, 1 reta ajustada, 2 previsão pronta */
  phase: number;
  /** Dia mostrado no eixo, de 1 a DAYS. */
  day: number;
}

export interface StockForecastOptions {
  onStatus(status: ForecastStatus): void;
}

/* Uma barra por dia: histórico e, no fim, os dias que o modelo prevê */
const DAYS = 28;
const FORECAST = 7;
const HISTORY = DAYS - FORECAST;
/* Momentos da animação, em segundos */
const BARS_END = 3;
const LINE_START = 3.1;
const LINE_END = 4.3;
const FORECAST_START = 4.4;
const DURATION = 6.4;
const REPLAY_FROM = 0.2;

const WIDTH = 2.0;
const STEP = WIDTH / DAYS;
const X0 = -WIDTH / 2 + STEP / 2;

/** Consumo sintético: tendência de alta e sazonalidade semanal, como no projeto. */
const consumption = Array.from({ length: DAYS }, (_, d) => 0.3 + d * 0.012 + 0.09 * Math.sin((d / 7) * Math.PI * 2) + ((d * 37) % 11) * 0.006);
/** Reta da regressão: pega a tendência e ignora a sazonalidade. */
const trend = (d: number) => 0.33 + d * 0.012;

function buildForecast(root: Group, { onStatus }: StockForecastOptions): ProjectAnimation {
  const chart = new Group();
  /* de frente pra câmera, que olha de cima e de lado */
  chart.rotation.y = Math.atan2(1, 1.15);
  root.add(chart);

  /* base do gráfico */
  const base = new Mesh(new BoxGeometry(WIDTH + 0.14, 0.04, 0.34), materials.graphite);
  base.position.y = 0.02;
  chart.add(base);

  const history = new InstancedMesh(new BoxGeometry(STEP * 0.62, 1, 0.16), new MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0.25 }), HISTORY);
  const forecastMat = new MeshStandardMaterial({ color: 0x2f6bff, roughness: 0.3, metalness: 0.5, emissive: 0x2f6bff, emissiveIntensity: 0.35, transparent: true, opacity: 0.85 });
  const forecast = new InstancedMesh(new BoxGeometry(STEP * 0.62, 1, 0.16), forecastMat, FORECAST);
  chart.add(history, forecast);

  /* a reta da regressão, feita de um cilindro fino esticado entre o primeiro e o último dia */
  const start = new Vector3(X0, trend(0) + 0.06, 0.12);
  const end = new Vector3(X0 + (DAYS - 1) * STEP, trend(DAYS - 1) + 0.06, 0.12);
  const dir = end.clone().sub(start);
  const length = dir.length();
  const line = new Mesh(new CylinderGeometry(0.012, 0.012, 1, 12), materials.electric);
  const lineQuat = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir.clone().normalize());
  line.quaternion.copy(lineQuat);
  chart.add(line);

  const tip = new Sprite(new SpriteMaterial({ map: glowTexture, color: 0x6b95ff, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
  tip.scale.setScalar(0.32);
  chart.add(tip);

  const m4 = new Matrix4();
  const q = new Quaternion();
  const pos = new Vector3();
  const scale = new Vector3();
  const lit = new Color(0x6b95ff);
  const dim = new Color(0x5d6680);
  const tint = new Color();

  let shown = "";
  function report(phase: number, day: number) {
    const key = `${phase}-${day}`;
    if (key === shown) return;
    shown = key;
    onStatus({ phase, day });
  }

  function pose(t: number) {
    const reduced = motion.reduced;
    let day = 0;
    for (let d = 0; d < HISTORY; d++) {
      const appear = reduced ? 1 : outBack(clamp((t - (d / HISTORY) * (BARS_END - 0.4)) / 0.4));
      if (appear > 0.5) day = d + 1;
      const h = Math.max(0.001, consumption[d] * appear);
      pos.set(X0 + d * STEP, 0.04 + h / 2, 0);
      scale.set(1, h, 1);
      history.setMatrixAt(d, m4.compose(pos, q, scale));
      /* as barras acendem quando a reta passa por cima delas */
      const passed = clamp(((t - LINE_START) / (LINE_END - LINE_START)) * DAYS - d);
      history.setColorAt(d, tint.copy(dim).lerp(lit, passed * 0.2));
    }
    history.instanceMatrix.needsUpdate = true;
    if (history.instanceColor) history.instanceColor.needsUpdate = true;

    const grow = reduced ? 1 : outCubic(clamp((t - LINE_START) / (LINE_END - LINE_START)));
    const visibleLength = Math.max(0.001, length * grow);
    line.scale.set(1, visibleLength, 1);
    line.position.copy(start).addScaledVector(dir, (grow * 0.5));
    line.visible = grow > 0.002;
    tip.position.copy(start).addScaledVector(dir, grow);
    tip.material.opacity = grow > 0 && grow < 1 ? 0.9 : 0;

    for (let k = 0; k < FORECAST; k++) {
      const d = HISTORY + k;
      const appear = reduced ? 1 : outBack(clamp((t - FORECAST_START - k * 0.16) / 0.35));
      if (appear > 0.5) day = d + 1;
      const h = Math.max(0.001, trend(d) * appear);
      pos.set(X0 + d * STEP, 0.04 + h / 2, 0);
      scale.set(1, h, 1);
      forecast.setMatrixAt(k, m4.compose(pos, q, scale));
    }
    forecast.instanceMatrix.needsUpdate = true;

    const phase = t < LINE_START ? 0 : t < FORECAST_START ? 1 : 2;
    report(phase, Math.max(1, day));
  }
  pose(0);

  let elapsed = 99;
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
      pose(Math.min(elapsed, DURATION));
    },
  };
}

export const createStockForecastScene = (viewport: HTMLElement, options: StockForecastOptions) =>
  createProjectView("Previsão de Consumo", viewport, { distance: 3.9, look: [0, 0.36, 0] }, (root) => buildForecast(root, options));
