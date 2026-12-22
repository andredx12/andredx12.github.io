import { projects } from "../../data/projects";
import { ProjectCard } from "./ProjectCard";
import "./projetos.css";

export function Projetos() {
  return (
    <section className="section" id="projetos" aria-labelledby="proj-titulo">
      <div className="wrap section-head">
        <h2 id="proj-titulo">Projetos</h2>
        <p>Cada cena mostra o que o projeto faz e começa quando o bloco aparece na tela. Passe o mouse (ou toque) pra repetir ou interagir.</p>
      </div>
      <div className="wrap projects">
        {projects.map((project, i) => (
          <ProjectCard key={project.id} project={project} flip={i % 2 === 1} />
        ))}
      </div>
      <p className="wrap proj-more">
        Também fiz projetos de IoT com coleta de dados de sensores:{" "}
        <a href="https://github.com/andredx12/aeroclima-esp32">AeroClima</a>,{" "}
        <a href="https://github.com/andredx12/estufas-iot-esp32">Estufas IoT</a> e{" "}
        <a href="https://github.com/andredx12/TempGuard">TempGuard</a>.
      </p>
    </section>
  );
}
