/* Uma cena por projeto. As de IoT mostram por cima as leituras que a cena simula. */
import { useRef, useState } from "react";
import type { AeroClimaStatus } from "../../three/scenes/projects/aeroClima";
import type { PipelineStatus } from "../../three/scenes/projects/fuelPipeline";
import type { ForecastStatus } from "../../three/scenes/projects/stockForecast";
import type { Crop, GreenhouseReadings, createEstufasScene } from "../../three/scenes/projects/estufas";
import type { AlertLevel } from "../../three/scenes/projects/tempGuard";
import { ProjectStage } from "./ProjectStage";

export interface SceneProps {
  description: string;
}

const LEVEL_COLORS = ["#22c55e", "#facc15", "#ef4444"] as const;
const formatTemp = (value: number) => `${value.toFixed(1).replace(".", ",")} °C`;
const formatLux = (value: number) => value.toLocaleString("pt-BR");

const LAYER_NAMES = ["raw", "silver", "gold"] as const;

export function FuelPipelineScene({ description }: SceneProps) {
  const [status, setStatus] = useState<PipelineStatus>({ rows: 0, active: 0 });

  return (
    <ProjectStage
      description={description}
      create={(three, viewport) => three.createFuelPipelineScene(viewport, { onStatus: setStatus })}
    >
      <div className="gh-read">
        <span className="chip-s">
          <b>{status.rows.toLocaleString("pt-BR")}</b> coletas
        </span>
      </div>
      <div className="gh-relays" aria-hidden="true">
        {LAYER_NAMES.map((name, i) => (
          <span key={name} className={status.active === i ? "on" : undefined}>
            <i />
            {name}
          </span>
        ))}
      </div>
    </ProjectStage>
  );
}

const FORECAST_STEPS = ["Histórico", "Regressão", "Previsão"] as const;

export function StockForecastScene({ description }: SceneProps) {
  const [status, setStatus] = useState<ForecastStatus>({ phase: 0, day: 1 });

  return (
    <ProjectStage
      description={description}
      create={(three, viewport) => three.createStockForecastScene(viewport, { onStatus: setStatus })}
    >
      <div className="gh-read">
        <span className="chip-s">
          <b>dia {status.day}</b>
        </span>
        {status.phase === 2 && (
          <span className="chip-s">
            <b>MAE 2,82</b> un.
          </span>
        )}
      </div>
      <div className="gh-relays" aria-hidden="true">
        {FORECAST_STEPS.map((name, i) => (
          <span key={name} className={status.phase === i ? "on" : undefined}>
            <i />
            {name}
          </span>
        ))}
      </div>
    </ProjectStage>
  );
}

export function BlintecScene({ description }: SceneProps) {
  return <ProjectStage description={description} create={(three, viewport) => three.createBlintecScene(viewport)} />;
}

const DESTINATIONS = ["MQTT para o Node-RED", "Google Sheets", "Email diário"] as const;
const formatClock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:00`;

export function AeroClimaScene({ description }: SceneProps) {
  const [status, setStatus] = useState<AeroClimaStatus>({ clock: 14 * 60, sending: [false, false, false] });

  return (
    <ProjectStage
      description={description}
      create={(three, viewport) => three.createAeroClimaScene(viewport, { onStatus: setStatus })}
    >
      <div className="gh-read">
        <span className="chip-s">
          <b>{formatClock(status.clock)}</b> NTP
        </span>
      </div>
      <div className="gh-relays" aria-hidden="true">
        {DESTINATIONS.map((name, i) => (
          <span key={name} className={status.sending[i] ? "on" : undefined}>
            <i />
            {name}
          </span>
        ))}
      </div>
    </ProjectStage>
  );
}

export function CampusScene({ description }: SceneProps) {
  return <ProjectStage description={description} create={(three, viewport) => three.createCampusScene(viewport)} />;
}

export function TempGuardScene({ description }: SceneProps) {
  const [reading, setReading] = useState<{ temp: number; level: AlertLevel }>({ temp: 24, level: 0 });

  return (
    <ProjectStage
      description={description}
      create={(three, viewport) => three.createTempGuardScene(viewport, { onReading: (temp, level) => setReading({ temp, level }) })}
    >
      <span className="chip">
        <i style={{ background: LEVEL_COLORS[reading.level] }} />
        <span>{formatTemp(reading.temp)}</span>
      </span>
    </ProjectStage>
  );
}

const RELAY_NAMES = ["Irrigação", "Ventilação", "Iluminação"] as const;
const INITIAL_READINGS: GreenhouseReadings = { temperature: 22, soil: 68, lux: 9000, relays: [false, false, false] };

export function EstufasScene({ description }: SceneProps) {
  const [readings, setReadings] = useState(INITIAL_READINGS);
  const [crop, setCrop] = useState<Crop>("alface");
  const cropRef = useRef(crop);
  const sceneRef = useRef<ReturnType<typeof createEstufasScene> | null>(null);

  const toggleCrop = () => {
    const next: Crop = cropRef.current === "alface" ? "repolho" : "alface";
    cropRef.current = next;
    setCrop(next);
    sceneRef.current?.setCrop(next);
  };

  return (
    <ProjectStage
      description={description}
      showReplay={false}
      sceneRef={sceneRef}
      create={(three, viewport) => {
        const scene = three.createEstufasScene(viewport, { onReadings: setReadings });
        if (cropRef.current !== "alface") scene.setCrop(cropRef.current);
        /* no celular, tocar na estufa também troca a cultura */
        return { ...scene, tap: toggleCrop };
      }}
    >
      <div className="gh-read">
        <span className="chip-s">
          <b>{formatTemp(readings.temperature)}</b> ar
        </span>
        <span className="chip-s">
          <b>{readings.soil}%</b> solo
        </span>
        <span className="chip-s">
          <b>{formatLux(readings.lux)}</b> lux
        </span>
      </div>
      <div className="gh-relays" aria-hidden="true">
        {RELAY_NAMES.map((name, i) => (
          <span key={name} className={readings.relays[i] ? "on" : undefined}>
            <i />
            {name}
          </span>
        ))}
      </div>
      <button className="crop" type="button" aria-pressed={crop === "repolho"} onClick={toggleCrop}>
        Cultura: <b>{crop}</b>
      </button>
    </ProjectStage>
  );
}
