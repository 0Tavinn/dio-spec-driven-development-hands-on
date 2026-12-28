// Os tokens de DI dos índices de conhecimento (infrastructure fornece,
// domain consulta). KNOWLEDGE_INDEX é o índice do jogo padrão;
// KNOWLEDGE_INDEXES é a lista de todos os jogos carregados lado a lado.
export const KNOWLEDGE_INDEX = Symbol("KnowledgeIndex");
export const KNOWLEDGE_INDEXES = Symbol("KnowledgeIndexes");

// O índice em memória do mundo de um jogo — o que o motor de regras
// consulta. Imutável e consultado sem I/O: as regras de progressão são
// puras sobre ele. O shape é o mesmo para qualquer jogo; o que muda é a
// wiki de onde ele é carregado (openwiki/<game-slug>/).

export interface KnowledgeArea {
  id: string;
  name: string;
  order: number;
  unlocks: string[];
}

export type ExitKind = "normal" | "secret" | "keyhole" | "special-stage";

export interface KnowledgeExit {
  kind: ExitKind;
  goesTo: string;
  requirement?: string;
}

export interface KnowledgeLevel {
  id: string;
  name: string;
  area: string;
  kind: "main" | "side";
  exits: KnowledgeExit[];
  prerequisites: string[];
  rewards: string[];
  boss: boolean;
}

/**
 * Mecanismo de desbloqueio do jogo: Switch Palace no Mario, anel gigante /
 * Special Stage no Sonic. `kind` guarda o vocabulário de cada jogo
 * ("switch-palace", "special-stage"); o motor só enxerga o desbloqueio.
 */
export interface KnowledgeUnlock {
  id: string;
  name: string;
  kind: string;
  unlocks: string[];
}

export interface KnowledgePowerUp {
  id: string;
  name: string;
  effect: string;
  recommendedFor: string[];
}

export interface KnowledgeBoss {
  id: string;
  name: string;
  /** Fase do confronto: castelo no Mario, Ato 3 / Final Zone no Sonic. */
  arena: string;
  defeatedUnlocks: string[];
}

export interface KnowledgeIndex {
  game: string;
  areas: KnowledgeArea[];
  levels: KnowledgeLevel[];
  unlocks: KnowledgeUnlock[];
  powerUps: KnowledgePowerUp[];
  bosses: KnowledgeBoss[];
}

export function levelsByArea(
  index: KnowledgeIndex,
  area: string,
): KnowledgeLevel[] {
  return index.levels.filter((level) => level.area === area);
}

export function levelById(
  index: KnowledgeIndex,
  id: string,
): KnowledgeLevel | undefined {
  return index.levels.find((level) => level.id === id);
}

export function areasInOrder(index: KnowledgeIndex): KnowledgeArea[] {
  return [...index.areas].sort((a, b) => a.order - b.order);
}
