/* Projetos do portfólio, na ordem em que aparecem */

/** Cena 3D que acompanha o projeto. */
export type ProjectScene = "pipeline" | "forecast" | "blintec" | "aeroclima" | "campus" | "tempguard" | "estufas";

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
    id: "previsao-consumo-estoque",
    scene: "forecast",
    kind: "Projeto de estudo",
    title: "Previsão de Consumo de Estoque",
    note: "Feito pra estudar análise de dados e modelos preditivos. Os dados são sintéticos, gerados pra simular um item de estoque.",
    summary:
      "Análise exploratória de 180 dias de consumo de um item, com tendência de alta e sazonalidade semanal, e um modelo de regressão linear que prevê os últimos 14 dias. O erro médio ficou em 2,82 unidades, e o notebook discute por que a reta não pega a sazonalidade e o que testar depois.",
    tech: ["Python", "pandas", "numpy", "scikit-learn", "matplotlib", "Jupyter"],
    sceneDescription:
      "Animação: as barras do consumo diário sobem uma a uma, a reta da regressão atravessa o gráfico seguindo a tendência e, no fim, as barras azuis mostram os dias que o modelo prevê.",
    repos: [{ label: "Código no GitHub", url: "https://github.com/andredx12/previsao-consumo-estoque" }],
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
  }
];

export const projectAnchor = (id: string) => `projeto-${id}`;
