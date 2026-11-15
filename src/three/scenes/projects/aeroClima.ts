/*
 * AeroClima: o ESP32 lê os sensores e entrega os dados em três destinos, sem servidor no meio.
 * MQTT pra dashboard a cada leitura, uma linha no Google Sheets a cada 6 leituras (5 s e 30 s no projeto)
 * e o email diário quando o relógio do NTP vira o dia. O tempo é acelerado: cada leitura avança 2 horas.
 */
import {
  AdditiveBlending,
  BoxGeometry,
  CanvasTexture,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  QuadraticBezierCurve3,
  SRGBColorSpace,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { motion } from "../../engine/motion";
import { clamp, damp, outBack, outCubic } from "../../lib/math";
import { materials } from "../../lib/studio";
import { canvasTexture, glowTexture } from "../../lib/textures";
import { createProjectView, type ProjectAnimation } from "./kit";

/** Ordem dos destinos: dashboard (MQTT), planilha (HTTPS) e email (SMTP). */
export type Destination = 0 | 1 | 2;

export interface AeroClimaStatus {
  /** Hora do relógio sincronizado por NTP, em minutos desde 00:00. */
  clock: number;
  /** Destinos recebendo dados neste momento. */
  sending: [boolean, boolean, boolean];
}

export interface AeroClimaOptions {
  onStatus(status: AeroClimaStatus): void;
}

const TICK = 1;
const HOURS_PER_TICK = 2;
const SHEETS_EVERY = 6;
const FLIGHT = 0.7;
const START_HOUR = 14;

/* Painéis e envelope ficam virados pra câmera, que olha de frente e um pouco de lado. */
const FACE_CAMERA = Math.atan2(1, 1.15);
/* ESP32 à esquerda; os três destinos em arco à direita. */
const STATION_OFFSET = new Vector3(0.25, 0, 0.39);

const FONT = "Inter, system-ui, sans-serif";

function makeCanvas(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return { canvas, texture, g: canvas.getContext("2d")! };
}

/** Painel em pé com a tela desenhada em canvas, virado pra câmera. */
function makePanel(root: Group, w: number, h: number, x: number, z: number, canvasW: number, canvasH: number) {
  const group = new Group();
  group.position.set(x, 0, z);
  group.rotation.y = FACE_CAMERA;
  const stand = new Mesh(new BoxGeometry(0.05, 0.22, 0.05), materials.graphite);
  stand.position.y = 0.11;
  const base = new Mesh(new RoundedBoxGeometry(0.28, 0.03, 0.18, 2, 0.01), materials.graphite);
  base.position.y = 0.015;
  const frame = new Mesh(new RoundedBoxGeometry(w + 0.05, h + 0.05, 0.04, 3, 0.015), materials.graphite);
  frame.position.y = 0.22 + h / 2;
  const screen = makeCanvas(canvasW, canvasH);
  const face = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map: screen.texture, toneMapped: false }));
  face.position.set(0, 0.22 + h / 2, 0.021);
  group.add(stand, base, frame, face);
  root.add(group);
  return { group, screen, inlet: new Vector3(x, 0.22 + h / 2, z) };
}

/** Dashboard do Node-RED: dois gauges e o gráfico histórico, redesenhados a cada mensagem MQTT. */
function drawDashboard(g: CanvasRenderingContext2D, temps: number[], hum: number, flash: number) {
  const w = g.canvas.width;
  const h = g.canvas.height;
  g.fillStyle = "#0b1020";
  g.fillRect(0, 0, w, h);
  g.fillStyle = `rgba(47,107,255,${0.18 + 0.25 * flash})`;
  g.fillRect(0, 0, w, 28);
  g.fillStyle = "#eef2ff";
  g.font = `600 15px ${FONT}`;
  g.fillText("AeroClima", 12, 19);

  const gauge = (cx: number, value: number, max: number, color: string, label: string) => {
    const cy = 92;
    g.lineWidth = 10;
    g.lineCap = "round";
    g.strokeStyle = "#24304f";
    g.beginPath();
    g.arc(cx, cy, 34, Math.PI, 0);
    g.stroke();
    g.strokeStyle = color;
    g.beginPath();
    g.arc(cx, cy, 34, Math.PI, Math.PI + Math.PI * clamp(value / max));
    g.stroke();
    g.fillStyle = "#eef2ff";
    g.font = `600 15px ${FONT}`;
    g.textAlign = "center";
    g.fillText(label, cx, cy + 4);
    g.textAlign = "left";
  };
  const t = temps[temps.length - 1];
  gauge(64, t, 40, "#6b95ff", `${t.toFixed(1).replace(".", ",")}°`);
  gauge(176, hum, 100, "#22d3ee", `${Math.round(hum)}%`);

  /* gráfico histórico com as últimas leituras de temperatura */
  const top = 122;
  const bottom = h - 12;
  g.strokeStyle = "#24304f";
  g.lineWidth = 1;
  g.strokeRect(12, top, w - 24, bottom - top);
  g.strokeStyle = "#6b95ff";
  g.lineWidth = 2;
  g.beginPath();
  temps.forEach((v, i) => {
    const x = 16 + (i / Math.max(1, temps.length - 1)) * (w - 32);
    const y = bottom - 4 - ((v - 18) / 16) * (bottom - top - 8);
    if (i) g.lineTo(x, y);
    else g.moveTo(x, y);
  });
  g.stroke();
}

/** Planilha do Google Sheets: cabeçalho e uma linha nova a cada gravação. */
function drawSheet(g: CanvasRenderingContext2D, rows: string[][], fresh: number) {
  const w = g.canvas.width;
  const h = g.canvas.height;
  g.fillStyle = "#f4f6fb";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#1e7f4f";
  g.fillRect(0, 0, w, 26);
  g.fillStyle = "#fff";
  g.font = `600 14px ${FONT}`;
  g.fillText("Leituras", 10, 18);
  const cols = [10, 78, 150];
  const rowH = 22;
  g.font = `600 12px ${FONT}`;
  g.fillStyle = "#334155";
  ["Hora", "Temp.", "Umid."].forEach((c, i) => g.fillText(c, cols[i], 44));
  g.font = `12px ${FONT}`;
  rows.forEach((row, r) => {
    const y = 52 + r * rowH;
    if (r === rows.length - 1 && fresh > 0) {
      g.fillStyle = `rgba(34,197,94,${0.35 * fresh})`;
      g.fillRect(4, y, w - 8, rowH);
    }
    g.fillStyle = "#0f172a";
    row.forEach((cell, i) => g.fillText(cell, cols[i], y + 15));
    g.strokeStyle = "#d5dbe7";
    g.beginPath();
    g.moveTo(4, y + rowH);
    g.lineTo(w - 4, y + rowH);
    g.stroke();
  });
}

function makeEnvelope(root: Group, x: number, z: number) {
  const group = new Group();
  group.position.set(x, 0, z);
  group.rotation.y = FACE_CAMERA;
  const paper = new MeshStandardMaterial({ color: 0xe6ebf4, roughness: 0.7 });
  const body = new Mesh(new RoundedBoxGeometry(0.56, 0.36, 0.03, 2, 0.01), paper);
  const flapShape = new Shape();
  flapShape.moveTo(-0.28, 0);
  flapShape.lineTo(0.28, 0);
  flapShape.lineTo(0, -0.2);
  flapShape.closePath();
  const flap = new Mesh(new ShapeGeometry(flapShape), new MeshStandardMaterial({ color: 0xc9d2e4, roughness: 0.7, side: DoubleSide }));
  const hinge = new Group();
  hinge.position.set(0, 0.18, 0.017);
  hinge.add(flap);
  const seal = new Mesh(new CylinderGeometry(0.03, 0.03, 0.01, 20), materials.electric);
  seal.rotation.x = Math.PI / 2;
  seal.position.set(0, -0.01, 0.022);
  const holder = new Group();
  holder.position.y = 0.3;
  holder.add(body, hinge, seal);
  group.add(holder);
  root.add(group);
  return { holder, hinge, inlet: new Vector3(x, 0.3, z) };
}

function makeStation(root: Group) {
  const pcb = new Mesh(new RoundedBoxGeometry(1.0, 0.04, 0.72, 3, 0.02), new MeshStandardMaterial({ color: 0x0c1631, roughness: 0.45, metalness: 0.25 }));
  pcb.position.set(-0.6, 0.02, 0.05);
  const devkit = new Mesh(new RoundedBoxGeometry(0.28, 0.03, 0.46, 2, 0.01), new MeshStandardMaterial({ color: 0x090c15, roughness: 0.5 }));
  devkit.position.set(-0.6, 0.055, 0.05);
  const shield = new Mesh(new RoundedBoxGeometry(0.2, 0.04, 0.22, 2, 0.008), new MeshStandardMaterial({ color: 0xc7cfdd, metalness: 1, roughness: 0.32 }));
  shield.position.set(-0.6, 0.085, -0.05);
  /* DHT22, LDR, MQ-2 e o display OLED em volta do ESP32 */
  const dht = new Mesh(new RoundedBoxGeometry(0.11, 0.15, 0.05, 2, 0.01), new MeshStandardMaterial({ color: 0xe6ebf4, roughness: 0.55 }));
  dht.position.set(-0.95, 0.115, -0.15);
  const ldr = new Mesh(new CylinderGeometry(0.035, 0.035, 0.02, 20), new MeshStandardMaterial({ color: 0xd9a441, roughness: 0.4 }));
  ldr.position.set(-0.95, 0.05, 0.12);
  const mq2 = new Mesh(new CylinderGeometry(0.06, 0.06, 0.07, 24), new MeshStandardMaterial({ color: 0x8b95a8, metalness: 0.6, roughness: 0.4 }));
  mq2.position.set(-0.95, 0.075, 0.3);
  const oledFrame = new Mesh(new RoundedBoxGeometry(0.22, 0.02, 0.13, 2, 0.006), new MeshStandardMaterial({ color: 0x05070d, roughness: 0.4 }));
  oledFrame.position.set(-0.28, 0.05, 0.25);
  const oledMat = new MeshBasicMaterial({
    map: canvasTexture(128, 72, (g, w, h) => {
      g.fillStyle = "#03060f";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#9fbcff";
      g.font = `600 14px ${FONT}`;
      g.fillText("AeroClima", 8, 20);
      g.fillRect(8, 30, 70, 6);
      g.fillRect(8, 44, 52, 6);
      g.fillRect(8, 58, 86, 6);
    }),
    toneMapped: false,
  });
  const oled = new Mesh(new PlaneGeometry(0.18, 0.1), oledMat);
  oled.rotation.x = -Math.PI / 2;
  oled.position.set(-0.28, 0.0605, 0.25);
  const antenna = new Vector3(-0.6, 0.14, -0.2).add(STATION_OFFSET);
  const ledMat = new MeshBasicMaterial({ color: 0x1b2340, toneMapped: false });
  const led = new Mesh(new SphereGeometry(0.014, 10, 8), ledMat);
  led.position.set(-0.5, 0.078, 0.24);
  const group = new Group();
  group.position.copy(STATION_OFFSET);
  group.add(pcb, devkit, shield, dht, ldr, mq2, oledFrame, oled, led);
  root.add(group);
  return { antenna, ledMat };
}

function buildAeroClima(root: Group, { onStatus }: AeroClimaOptions) {
  const station = makeStation(root);
  const dashboard = makePanel(root, 0.8, 0.59, -0.38, -0.73, 256, 190);
  const sheet = makePanel(root, 0.65, 0.59, 0.41, -0.82, 210, 190);
  const envelope = makeEnvelope(root, 0.9, -0.19);
  const inlets = [dashboard.inlet, sheet.inlet, envelope.inlet];
  const colors = [0x6b95ff, 0x22c55e, 0xfacc15];

  /* um pacote por destino, voando em arco do ESP32 até ele */
  const routes = inlets.map((to) => {
    const mid = station.antenna.clone().add(to).multiplyScalar(0.5);
    mid.y += 0.55;
    return new QuadraticBezierCurve3(station.antenna, mid, to);
  });
  const packets = colors.map((color) => {
    const sprite = new Sprite(new SpriteMaterial({ map: glowTexture, color, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
    sprite.scale.setScalar(0.16);
    const core = new Mesh(new SphereGeometry(0.022, 12, 10), new MeshBasicMaterial({ color, toneMapped: false }));
    const g = new Group();
    g.add(sprite, core);
    g.visible = false;
    root.add(g);
    return g;
  });

  const temps = [24.2, 24.6, 25.1, 25.4, 25.2, 24.8];
  const rows: string[][] = [];
  let humidity = 58;
  let running = false;
  let elapsed = 0;
  /* começa no meio do intervalo da planilha, pra a primeira gravação não demorar */
  let ticks = SHEETS_EVERY / 2;
  let clock = START_HOUR * 60;
  const flights = [-1, -1, -1];
  const arrived = [0, 0, 0];
  let shownKey = "";
  const sending: [boolean, boolean, boolean] = [false, false, false];

  const hhmm = (minutes: number) => `${String(Math.floor(minutes / 60) % 24).padStart(2, "0")}:00`;

  function redrawDashboard() {
    drawDashboard(dashboard.screen.g, temps, humidity, arrived[0]);
    dashboard.screen.texture.needsUpdate = true;
  }
  function redrawSheet() {
    drawSheet(sheet.screen.g, rows, arrived[1]);
    sheet.screen.texture.needsUpdate = true;
  }
  redrawDashboard();
  redrawSheet();

  function send(target: Destination) {
    flights[target] = 0;
  }

  /** Uma leitura: publica por MQTT, grava na planilha a cada 6 e manda o email quando vira o dia. */
  function tick() {
    ticks++;
    const before = clock;
    clock = (clock + HOURS_PER_TICK * 60) % (24 * 60);
    const hour = clock / 60;
    const next = 22 + 4 * Math.sin(((hour - 9) / 24) * Math.PI * 2) + (Math.random() - 0.5) * 0.4;
    temps.push(+next.toFixed(1));
    if (temps.length > 12) temps.shift();
    humidity = 55 + 12 * Math.cos(((hour - 9) / 24) * Math.PI * 2);
    send(0);
    if (ticks % SHEETS_EVERY === 0) send(1);
    if (clock < before) send(2);
  }

  function land(target: Destination) {
    arrived[target] = 1;
    if (target === 0) redrawDashboard();
    if (target === 1) {
      rows.push([hhmm(clock), `${temps[temps.length - 1].toFixed(1).replace(".", ",")} °C`, `${Math.round(humidity)}%`]);
      if (rows.length > 5) rows.shift();
      redrawSheet();
    }
  }

  const animation: ProjectAnimation = {
    play() {
      running = true;
      elapsed = 0;
      ticks = SHEETS_EVERY / 2;
      clock = START_HOUR * 60;
    },
    hover(on) {
      if (on && !running) running = true;
    },
    tap() {
      running = true;
    },
    update(t, dt) {
      const reduced = motion.reduced;
      if (running) {
        elapsed += dt;
        while (elapsed >= TICK) {
          elapsed -= TICK;
          tick();
        }
      }

      for (let i = 0; i < 3; i++) {
        const target = i as Destination;
        if (flights[i] >= 0) {
          flights[i] += dt / FLIGHT;
          if (flights[i] >= 1 || reduced) {
            flights[i] = -1;
            land(target);
          }
        }
        const p = packets[i];
        p.visible = flights[i] >= 0;
        if (p.visible) p.position.copy(routes[i].getPoint(outCubic(flights[i])));
        sending[i] = flights[i] >= 0 || arrived[i] > 0.5;
        const before = arrived[i];
        arrived[i] = damp(arrived[i], 0, 3, dt);
        if (i === 0 && before > 0.02) redrawDashboard();
        if (i === 1 && before > 0.02) redrawSheet();
      }

      /* o envelope se fecha e sobe um pouco quando o email sai */
      const mail = arrived[2];
      envelope.hinge.rotation.x = -Math.PI * 0.9 * (1 - outBack(clamp(mail * 1.4)));
      envelope.holder.position.y = 0.3 + (reduced ? 0 : mail * 0.08);

      station.ledMat.color.setHex(flights.some((f) => f >= 0) || (running && Math.sin(t * 6) > 0.6) ? 0x6b95ff : 0x1b2340);

      const key = `${clock}|${sending.join()}`;
      if (key !== shownKey) {
        shownKey = key;
        onStatus({ clock, sending: [...sending] });
      }
    },
  };
  return animation;
}

export const createAeroClimaScene = (viewport: HTMLElement, options: AeroClimaOptions) =>
  createProjectView("AeroClima", viewport, { distance: 3.9, look: [-0.02, 0.36, -0.12] }, (root) => buildAeroClima(root, options));
