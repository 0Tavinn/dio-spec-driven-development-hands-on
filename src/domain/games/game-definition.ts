// A fronteira entre o motor de regras (comum) e cada jogo (específico).
//
// O motor (PlayerProfiler + ProgressionAdvisor) não conhece nenhum jogo:
// ele consome o KnowledgeIndex carregado da wiki `openwiki/<game-slug>/` e
// esta definição declarativa — vocabulário das mensagens, área inicial,
// áreas fora do caminho principal e a tag que marca o power-up de boss na
// wiki. Jogo novo = pasta nova na wiki + uma entrada aqui; nenhuma regra
// nova. Ver docs/adr/0003-segundo-jogo-sonic.md.

export interface GameDefinition {
  /** Slug do jogo: pasta da wiki, campo `game` dos eventos e da fita. */
  slug: string;
  /** Nome de exibição usado nas mensagens e na demo. */
  name: string;
  /** Área onde uma sessão começa (estado inicial do advisor). */
  startArea: string;
  /** Áreas fora do caminho principal (ignoradas na regra do próximo objetivo). */
  optionalAreas: readonly string[];
  /** Tag em `recommended-for` do power-up sugerido no `boss_engaged`. */
  bossPowerUpTag: string;
  /** Substantivo da área nas mensagens: "área" (Mario), "zona" (Sonic). */
  areaNoun: string;
  /** Frase do objetivo final da área: "o castelo", "o confronto com o Robotnik em". */
  goalPhrase: string;
  /** Nome da saída não-normal nas mensagens: "saída secreta", "Special Stage". */
  secretExitNoun: string;
}

export const SUPER_MARIO_WORLD: GameDefinition = {
  slug: "super-mario-world",
  name: "Super Mario World",
  startArea: "yoshis-island",
  optionalAreas: ["star-road"],
  bossPowerUpTag: "castelos",
  areaNoun: "área",
  goalPhrase: "o castelo",
  secretExitNoun: "saída secreta",
};

export const SONIC_THE_HEDGEHOG: GameDefinition = {
  slug: "sonic-the-hedgehog",
  name: "Sonic the Hedgehog",
  startArea: "green-hill",
  optionalAreas: [],
  bossPowerUpTag: "boss-acts",
  areaNoun: "zona",
  goalPhrase: "o confronto com o Robotnik em",
  secretExitNoun: "Special Stage (anel gigante)",
};

/** Os jogos que o runtime carrega lado a lado no mesmo processo. */
export const GAME_DEFINITIONS: readonly GameDefinition[] = [
  SUPER_MARIO_WORLD,
  SONIC_THE_HEDGEHOG,
];

export const DEFAULT_GAME_SLUG = SUPER_MARIO_WORLD.slug;

export function findGameDefinition(
  slug: string | undefined,
): GameDefinition | undefined {
  return GAME_DEFINITIONS.find((game) => game.slug === slug);
}

/**
 * A definição de um índice de conhecimento. Jogos registrados usam o
 * vocabulário próprio; um jogo ainda não registrado (o terceiro jogo da
 * prova) cai no vocabulário genérico derivado da própria wiki — área
 * inicial é a de menor `order` e a tag de boss é "boss" — sem tocar no
 * motor de regras.
 */
export function gameDefinitionFor(index: {
  game: string;
  areas: readonly { id: string; order: number }[];
}): GameDefinition {
  const registered = findGameDefinition(index.game);
  if (registered !== undefined) return registered;
  const firstArea = [...index.areas].sort((a, b) => a.order - b.order)[0];
  return {
    slug: index.game,
    name: index.game,
    startArea: firstArea?.id ?? "",
    optionalAreas: [],
    bossPowerUpTag: "boss",
    areaNoun: "área",
    goalPhrase: "a fase do boss",
    secretExitNoun: "saída secreta",
  };
}
