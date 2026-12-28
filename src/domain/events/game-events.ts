// Tipos canônicos de telemetria — o contrato comum a todos os jogos.
// Os 7 tópicos não mudam por jogo: o envelope carrega `game` (slug da wiki
// em openwiki/<game-slug>/) e cada jogo mapeia seu vocabulário nos mesmos
// eventos (ver docs/adr/0003-segundo-jogo-sonic.md). *Avoid* "quest" e
// "batalha" (são level e boss_engaged).

export const GAME_TOPIC = {
  areaEntered: "game/telemetry/area_entered",
  levelStarted: "game/telemetry/level_started",
  levelCompleted: "game/telemetry/level_completed",
  inventoryOpened: "game/telemetry/inventory_opened",
  bossEngaged: "game/telemetry/boss_engaged",
  profileChanged: "game/profile_changed",
  recommendations: "game/recommendations",
} as const;

export type GameTopic = (typeof GAME_TOPIC)[keyof typeof GAME_TOPIC];

/** Áreas do Super Mario World (o jogo original). */
export type MarioAreaId =
  | "yoshis-island"
  | "donut-plains"
  | "forest-of-illusion"
  | "chocolate-island"
  | "valley-of-bowser"
  | "star-road";

/**
 * Id de área/zona do jogo da sessão. É string porque o conjunto válido
 * vive na wiki de cada jogo (openwiki/<game-slug>/areas/), não no código:
 * o motor valida contra o KnowledgeIndex, não contra uma união de tipos.
 */
export type AreaId = string;

/**
 * Saídas de uma fase. "normal" é o caminho principal; qualquer outra é o
 * sinal de coleta/segredo do profiler — "secret"/"keyhole" no Mario,
 * "special-stage" (anel gigante → Chaos Emerald) no Sonic.
 */
export type ExitKind = "normal" | "secret" | "keyhole" | "special-stage";

export type PlayerProfile = "casual" | "completionist" | "speedrunner";

export interface AreaEnteredData {
  area: AreaId;
}

export interface LevelStartedData {
  level: string;
}

export interface LevelCompletedData {
  level: string;
  exit: ExitKind;
  durationMs: number;
}

export interface InventoryOpenedData {
  reason: "check" | "collect";
}

export interface BossEngagedData {
  boss: string;
  level: string;
}

export interface ProfileChangedData {
  profile: PlayerProfile;
  confidence: number;
  signals: string[];
  /** Slug do jogo da sessão; ausente = super-mario-world (fitas antigas). */
  game?: string;
}

export interface RecommendationData {
  source: "progression-advisor" | "world-advisor";
  profile: PlayerProfile;
  message: string;
  evidence: { wikiPage: string; events?: string[] };
  /** Slug do jogo da sessão; ausente = super-mario-world (fitas antigas). */
  game?: string;
}

export interface GameEventBase<T extends GameTopic> {
  sessionId: string;
  ts: number;
}

export type EventPayload<T extends GameTopic> = T extends typeof GAME_TOPIC.areaEntered
  ? AreaEnteredData
  : T extends typeof GAME_TOPIC.levelStarted
    ? LevelStartedData
    : T extends typeof GAME_TOPIC.levelCompleted
      ? LevelCompletedData
      : T extends typeof GAME_TOPIC.inventoryOpened
        ? InventoryOpenedData
        : T extends typeof GAME_TOPIC.bossEngaged
          ? BossEngagedData
          : T extends typeof GAME_TOPIC.profileChanged
            ? ProfileChangedData
            : T extends typeof GAME_TOPIC.recommendations
              ? RecommendationData
              : never;

export type GameEvent<T extends GameTopic = GameTopic> = T extends GameTopic
  ? {
      type: T;
      sessionId: string;
      ts: number;
      /** Slug do jogo da sessão; ausente = super-mario-world (fitas antigas). */
      game?: string;
      data: EventPayload<T>;
    }
  : never;
