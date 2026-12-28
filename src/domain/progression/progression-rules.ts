import { type PlayerProfile } from "../events/game-events.js";
import {
  gameDefinitionFor,
  SUPER_MARIO_WORLD,
  type GameDefinition,
} from "../games/game-definition.js";
import {
  type KnowledgeIndex,
  type KnowledgeLevel,
} from "../knowledge/knowledge-index.js";

export type AdvisorSource = "progression-advisor";

export interface PlayerWorldState {
  sessionId: string;
  /** Slug do jogo da sessão (pasta da wiki em openwiki/<game-slug>/). */
  game: string;
  profile: PlayerProfile;
  completedLevels: string[];
  secretExitsTaken: string[];
  bossesDefeated: string[];
  currentArea: string;
  bossEngaged?: { boss: string; level: string } | undefined;
}

export function emptyWorldState(
  sessionId: string,
  profile: PlayerProfile,
  game: GameDefinition = SUPER_MARIO_WORLD,
): PlayerWorldState {
  return {
    sessionId,
    game: game.slug,
    profile,
    completedLevels: [],
    secretExitsTaken: [],
    bossesDefeated: [],
    currentArea: game.startArea,
  };
}

export interface ProgressionRecommendation {
  source: AdvisorSource;
  profile: PlayerProfile;
  message: string;
  evidence: { wikiPage: string };
  game: string;
}

/** O estado de progresso da sessão, agregado da telemetria. */
export function observeWorld(
  state: PlayerWorldState,
  event: {
    type: string;
    ts: number;
    data: {
      area?: string;
      level?: string;
      exit?: string;
      boss?: string;
      reason?: string;
    };
  },
  index?: KnowledgeIndex,
): PlayerWorldState {
  const next: PlayerWorldState = { ...state };
  if (event.type === "game/telemetry/area_entered" && event.data.area) {
    next.currentArea = event.data.area;
  }
  if (event.type === "game/telemetry/level_completed" && event.data.level) {
    const level = event.data.level;
    next.completedLevels = state.completedLevels.includes(level)
      ? state.completedLevels
      : [...state.completedLevels, level];
    if (event.data.exit !== undefined && event.data.exit !== "normal") {
      next.secretExitsTaken = state.secretExitsTaken.includes(level)
        ? state.secretExitsTaken
        : [...state.secretExitsTaken, level];
    }
    // Concluir a fase do boss derrota o boss da área: é o que faz a regra
    // do próximo objetivo avançar para a área seguinte.
    const knowledgeLevel = index?.levels.find((l) => l.id === level);
    if (knowledgeLevel?.boss === true) {
      next.bossesDefeated = state.bossesDefeated.includes(level)
        ? state.bossesDefeated
        : [...state.bossesDefeated, level];
      if (next.bossEngaged?.level === level) next.bossEngaged = undefined;
    }
  }
  if (event.type === "game/telemetry/boss_engaged" && event.data.boss) {
    next.bossEngaged = {
      boss: event.data.boss,
      level: event.data.level ?? "",
    };
  }
  return next;
}

/**
 * A primeira área do caminho principal (pela ordem da wiki, fora as
 * opcionais do jogo) cujo boss ainda não foi derrotado.
 */
export function nextGoalArea(
  index: KnowledgeIndex,
  state: PlayerWorldState,
  game: GameDefinition = gameDefinitionFor(index),
): { area: string; bossLevel: KnowledgeLevel } | undefined {
  const order = [...index.areas].sort((a, b) => a.order - b.order);
  for (const area of order) {
    if (game.optionalAreas.includes(area.id)) continue;
    const bossLevel = index.levels.find(
      (level) =>
        level.area === area.id && level.boss && level.kind === "main",
    );
    if (!bossLevel) continue;
    if (state.bossesDefeated.includes(bossLevel.id)) continue;
    return { area: area.id, bossLevel };
  }
  return undefined;
}

/**
 * O motor de regras — o mesmo para qualquer jogo. Ele só lê o
 * KnowledgeIndex (frontmatter da wiki) e a GameDefinition (vocabulário);
 * nenhuma regra cita Mario ou Sonic. Prioridade: gating (loop) > power-up
 * de boss > segredo faltante do completionist > próximo objetivo.
 */
export function progressionRecommendation(
  index: KnowledgeIndex,
  state: PlayerWorldState,
  game: GameDefinition = gameDefinitionFor(index),
): ProgressionRecommendation | undefined {
  const base = {
    source: "progression-advisor" as AdvisorSource,
    profile: state.profile,
    game: index.game,
  };

  // 1. O gating: nível cuja saída normal aponta para si mesmo (o loop da
  // Forest of Illusion) — o progresso exige a saída não-normal daquele nível.
  const looped = state.completedLevels.find((levelId) => {
    const level = index.levels.find((l) => l.id === levelId);
    const normal = level?.exits.find((exit) => exit.kind === "normal");
    return normal !== undefined && normal.goesTo === levelId;
  });
  if (looped !== undefined) {
    const level = index.levels.find((l) => l.id === looped);
    const secret = level?.exits.find((exit) => exit.kind !== "normal");
    if (level !== undefined && secret !== undefined) {
      return {
        ...base,
        message: `A saída normal de ${level.name} não progride — o caminho é a ${game.secretExitNoun}, que leva a ${secret.goesTo}.`,
        evidence: { wikiPage: `openwiki/${index.game}/levels/${looped}.md` },
      };
    }
  }

  // 2. O power-up: o boss engajado sem o power-up recomendado do contexto
  // (tag da wiki: "castelos" no Mario, "boss-acts" no Sonic).
  if (state.bossEngaged !== undefined) {
    const arena = index.levels.find(
      (level) => level.id === state.bossEngaged?.level,
    );
    const powerUp = index.powerUps.find(
      (p) => p.recommendedFor.includes(game.bossPowerUpTag) && arena !== undefined,
    );
    if (powerUp !== undefined) {
      return {
        ...base,
        message: `Boss em ${arena?.name ?? state.bossEngaged.level}: leve ${powerUp.name} — ${powerUp.effect}.`,
        evidence: {
          wikiPage: `openwiki/${index.game}/power-ups/${powerUp.id}.md`,
        },
      };
    }
  }

  // 3. O segredo faltante: completionist numa área com saída não-normal
  // ainda não tomada (secret exit no Mario, anel gigante no Sonic).
  if (state.profile === "completionist") {
    const missing = index.levels.find(
      (level) =>
        level.area === state.currentArea &&
        level.exits.some((exit) => exit.kind !== "normal") &&
        !state.secretExitsTaken.includes(level.id),
    );
    if (missing !== undefined) {
      const secret = missing.exits.find((exit) => exit.kind !== "normal");
      const requisito =
        secret?.requirement !== undefined
          ? ` (requisito: ${secret.requirement})`
          : "";
      return {
        ...base,
        message: `Falta a ${game.secretExitNoun} de ${missing.name}${requisito} — é o que falta coletar nesta ${game.areaNoun}.`,
        evidence: {
          wikiPage: `openwiki/${index.game}/levels/${missing.id}.md`,
        },
      };
    }
  }

  // 4. O próximo objetivo: a primeira área sem o boss derrotado.
  const goal = nextGoalArea(index, state, game);
  if (goal !== undefined) {
    const areaName =
      index.areas.find((area) => area.id === goal.area)?.name ?? goal.area;
    return {
      ...base,
      message: `Próximo objetivo: progredir na ${game.areaNoun} ${areaName} até ${game.goalPhrase} ${goal.bossLevel.name}.`,
      evidence: { wikiPage: `openwiki/${index.game}/areas/${goal.area}.md` },
    };
  }
  return undefined;
}

export function levelWithSecret(index: KnowledgeIndex, id: string) {
  const level: KnowledgeLevel | undefined = index.levels.find((l) => l.id === id);
  return level;
}
