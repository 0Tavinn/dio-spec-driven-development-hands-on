import { Inject, Injectable } from "@nestjs/common";
import {
  GAME_TOPIC,
  type PlayerProfile,
} from "../../domain/events/game-events.js";
import { EventBusService } from "../event-bus/event-bus.service.js";
import {
  emptyWorldState,
  nextGoalArea,
  observeWorld,
  progressionRecommendation,
  type PlayerWorldState,
  type ProgressionRecommendation,
} from "../../domain/progression/progression-rules.js";
import {
  DEFAULT_GAME_SLUG,
  gameDefinitionFor,
  type GameDefinition,
} from "../../domain/games/game-definition.js";
import {
  KNOWLEDGE_INDEXES,
  type KnowledgeIndex,
} from "../../domain/knowledge/knowledge-index.js";

interface GameContext {
  index: KnowledgeIndex;
  definition: GameDefinition;
}

/**
 * Assina a telemetria e o perfil, roteia cada sessão para o
 * KnowledgeIndex do jogo dela (`event.game`; ausente = jogo padrão) e
 * publica `game/recommendations` — no máximo 1 recomendação por gatilho,
 * prioridade gating > power-up > segredo faltante > objetivo. Mario e
 * Sonic rodam lado a lado no mesmo processo, com o mesmo motor de regras;
 * telemetria de jogo sem wiki carregada é ignorada (falha fechada).
 */
@Injectable()
export class ProgressionAdvisorService {
  private readonly games = new Map<string, GameContext>();
  private readonly states = new Map<string, PlayerWorldState>();
  private readonly lastMessage = new Map<string, string>();

  constructor(
    @Inject(EventBusService) private readonly bus: EventBusService,
    @Inject(KNOWLEDGE_INDEXES)
    indexes: KnowledgeIndex | readonly KnowledgeIndex[],
  ) {
    const list = Array.isArray(indexes) ? indexes : [indexes];
    for (const index of list) {
      this.games.set(index.game, {
        index,
        definition: gameDefinitionFor(index),
      });
    }
    this.bus.subscribe(GAME_TOPIC.areaEntered, (e) => this.onTelemetry(e));
    this.bus.subscribe(GAME_TOPIC.levelStarted, (e) => this.onTelemetry(e));
    this.bus.subscribe(GAME_TOPIC.levelCompleted, (e) => this.onTelemetry(e));
    this.bus.subscribe(GAME_TOPIC.inventoryOpened, (e) => this.onTelemetry(e));
    this.bus.subscribe(GAME_TOPIC.bossEngaged, (e) => this.onTelemetry(e));
    this.bus.subscribe(GAME_TOPIC.profileChanged, (e) => this.onProfile(e));
  }

  private contextOf(game: string | undefined): GameContext | undefined {
    return this.games.get(game ?? DEFAULT_GAME_SLUG);
  }

  private stateOf(sessionId: string, context: GameContext): PlayerWorldState {
    const key = `${context.index.game}:${sessionId}`;
    let state = this.states.get(key);
    if (state === undefined) {
      state = emptyWorldState(sessionId, "casual", context.definition);
      this.states.set(key, state);
    }
    return state;
  }

  private onTelemetry(event: {
    sessionId: string;
    ts: number;
    type: string;
    game?: string;
    data: {
      area?: string;
      level?: string;
      exit?: string;
      boss?: string;
      reason?: string;
      game?: string;
    };
  }): void {
    const context = this.contextOf(event.game ?? event.data.game);
    if (context === undefined) return;
    const state = this.stateOf(event.sessionId, context);
    const next = observeWorld(
      state,
      { type: event.type, ts: event.ts, data: event.data },
      context.index,
    );
    this.states.set(`${context.index.game}:${event.sessionId}`, next);
    this.publishIfNew(
      next,
      progressionRecommendation(context.index, next, context.definition),
      event.ts,
    );
  }

  private onProfile(event: {
    sessionId: string;
    ts: number;
    game?: string;
    data: { profile: PlayerProfile; game?: string };
  }): void {
    const context = this.contextOf(event.game ?? event.data.game);
    if (context === undefined) return;
    const state = this.stateOf(event.sessionId, context);
    const updated: PlayerWorldState = { ...state, profile: event.data.profile };
    this.states.set(`${context.index.game}:${event.sessionId}`, updated);
    this.publishIfNew(
      updated,
      progressionRecommendation(context.index, updated, context.definition),
      event.ts,
    );
  }

  private publishIfNew(
    state: PlayerWorldState,
    recommendation: ProgressionRecommendation | undefined,
    ts: number,
  ): void {
    if (recommendation === undefined) return;
    const key = `${recommendation.profile}:${recommendation.message}`;
    const sessionKey = `${state.game}:${state.sessionId}`;
    if (this.lastMessage.get(sessionKey) === key) return;
    this.lastMessage.set(sessionKey, key);
    this.bus.publish({
      type: GAME_TOPIC.recommendations,
      sessionId: state.sessionId,
      ts,
      game: recommendation.game,
      data: {
        source: recommendation.source,
        profile: recommendation.profile,
        message: recommendation.message,
        evidence: recommendation.evidence,
        game: recommendation.game,
      },
    });
  }
}

export { nextGoalArea };
