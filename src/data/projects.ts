/* Projetos do portfólio, na ordem em que aparecem */

/** Cena 3D que acompanha o projeto. */
export type ProjectScene = "pipeline" | "blintec" | "aeroclima" | "campus" | "tempguard" | "estufas";

export interface RepoLink {
  label: string;
  url: string;
  /** Link que não é repositório (ex.: simulação no Wokwi): aparece sem o ícone do GitHub. */
  external?: boolean;
}

export interface Project {
  /** Usado no id do bloco, pra links como #projeto-blintec. */
  id: string;
  scene: ProjectScene;
  kind: string;
  title: string;
  /** Contexto curto: onde foi feito, com quem e em que estado está. */
  note: string;
  summary: string;
  tech: string[];
  /** O que a animação mostra, pra quem usa leitor de tela. */
  sceneDescription: string;
  /** Repositórios públicos do projeto e, se houver, a simulação. */
  repos: RepoLink[];
}

export const projects: Project[] = [
  {
    id: "brazil-fuel-pipeline",
    scene: "pipeline",
    kind: "Projeto individual",
    title: "Brazil Fuel Data Pipeline",
    note: "Projeto pessoal de dados, com o notebook e o dataset tratado publicados no Kaggle.",
    summary:
      "Pipeline ETL com os preços de combustíveis da ANP de 2024 e 2025: 1,7 milhão de coletas, 19.765 postos e 27 UFs. Os dados passam pelas camadas raw, silver e gold, são limpos e validados em Python e viram um modelo estrela em DuckDB, com uma tabela fato e cinco dimensões, consultado em SQL.",
    tech: ["Python", "Pandas", "Parquet", "DuckDB", "SQL", "Modelo estrela", "Kaggle"],
    sceneDescription:
      "Animação: três bancos de dados, raw, silver e gold, sobem do palco. Pacotes de dados saem cinzas e desalinhados da camada raw, ficam azuis na silver e dourados ao chegar na gold, enquanto o contador mostra as coletas carregadas no modelo.",
    repos: [
      { label: "Código no GitHub", url: "https://github.com/andredx12/brazil-fuel-data-pipeline" },
      { label: "Notebook no Kaggle", url: "https://www.kaggle.com/code/andeklekkdk/brazil-fuel-data-pipeline", external: true },
    ],
  },
  {
    id: "blintec",
    scene: "blintec",
    kind: "Projeto de estudo",
    title: "Sistema de Produção Blintec",
    note: "Feito pra estudar e pro portfólio. Não está implantado na fábrica.",
    summary:
      "Planejamento e controle de produção para uma fábrica de coletes balísticos: pedidos, estoque de rolos de tecido, enfesto, produção e um painel com os números do dia a dia.",
    tech: ["Java 21", "Spring Boot", "PostgreSQL", "Flyway", "JWT", "React"],
    sceneDescription: "Animação: rolos de tecido estendem camadas sobre a mesa e formam um enfesto; os moldes de colete são marcados e cortados.",
    repos: [
      { label: "Back-end no GitHub", url: "https://github.com/andredx12/blintec" },
      { label: "Front-end no GitHub", url: "https://github.com/andredx12/blintec-frontend" },
    ],
  },
  {
    id: "aeroclima",
    scene: "aeroclima",
    kind: "Projeto individual",
    title: "AeroClima",
    note: "Estação meteorológica IoT com ESP32. Atividade da disciplina de Internet das Coisas na UMC, simulada no Wokwi.",
    summary:
      "Estação meteorológica em MicroPython no ESP32 que lê sensores, publica via MQTT para uma dashboard no Node-RED, grava as leituras no Google Sheets e envia um relatório diário por email, tudo direto do microcontrolador.",
    tech: ["ESP32", "MicroPython", "Wokwi", "MQTT", "HiveMQ", "Node-RED", "Google Sheets", "Apps Script", "SMTP", "NTP", "OpenWeatherMap API"],
    sceneDescription:
      "Animação: o ESP32 lê os sensores e envia os dados em três caminhos, por MQTT para a dashboard a cada leitura, por HTTPS para a planilha a cada seis leituras e por email quando o relógio do NTP vira o dia.",
    repos: [
      { label: "Código no GitHub", url: "https://github.com/andredx12/aeroclima-esp32" },
      { label: "Simulação no Wokwi", url: "https://wokwi.com/projects/479254361197393921", external: true },
    ],
  },
  {
    id: "emprestacampus",
    scene: "campus",
    kind: "Projeto em grupo",
    title: "EmprestaCampus",
    note: "Projeto Integrador do 7º semestre, feito em três pessoas e apresentado no UMC Summit.",
    summary:
      "Sistema web para emprestar equipamentos da faculdade, com foco em segurança e LGPD. Minha parte foi o back-end em Django e DRF: papéis de usuário, TLS, criptografia em repouso, logs e 2FA.",
    tech: ["Python", "Django", "DRF", "PostgreSQL", "pytest"],
    sceneDescription: "Animação: notebook abre, pede o código de verificação e o cadeado destrava.",
    repos: [{ label: "Código no GitHub", url: "https://github.com/carlosvbr/EmprestaCampus" }],
  },
  {
    id: "tempguard",
    scene: "tempguard",
    kind: "Projeto pessoal",
    title: "TempGuard",
    note: "Simulado no Wokwi, sem hardware físico.",
    summary:
      "Monitor de temperatura e umidade com alertas visuais e sonoros. Um ESP32 lê o sensor DHT22 e aciona LEDs verde, amarelo e vermelho e um buzzer quando os valores saem da faixa.",
    tech: ["ESP32", "MicroPython", "DHT22", "Wokwi"],
    sceneDescription: "Animação: placa ESP32 lê o sensor DHT22 e acende LEDs verde, amarelo e vermelho conforme a temperatura sobe.",
    repos: [{ label: "Código no GitHub", url: "https://github.com/andredx12/TempGuard" }],
  },
  {
    id: "estufas",
    scene: "estufas",
    kind: "Projeto em grupo",
    title: "Estufas IoT",
    note: "Trabalho da disciplina de Internet das Coisas na UMC, feito em três pessoas. Simulado no Wokwi.",
    summary:
      "Controlador automático para duas estufas, uma de alface e outra de repolho. Um ESP32 lê temperatura, umidade do ar, umidade do solo e luminosidade, e liga por relés a irrigação, a ventilação e a iluminação conforme os limites de cada cultura.",
    tech: ["ESP32", "MicroPython", "DHT22", "Relés", "Wokwi"],
    sceneDescription:
      "Animação: numa estufa, o ESP32 lê os sensores e liga a irrigação quando o solo seca, o exaustor quando esquenta e a lâmpada quando escurece. O botão troca a cultura entre alface e repolho.",
    repos: [{ label: "Código no GitHub", url: "https://github.com/andredx12/estufas-iot-esp32" }],
  },
];

export const projectAnchor = (id: string) => `projeto-${id}`;
