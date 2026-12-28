import { Inject, Injectable } from "@nestjs/common";
import {
  GAME_TOPIC,
  type GameEvent,
  type PlayerProfile,
} from "../../domain/events/game-events.js";
import { EventBusService } from "../event-bus/event-bus.service.js";
import {
  inferProfile,
  observe,
  type ProfileResult,
} from "../../domain/profiler/infer-profile.js";
import { DEFAULT_GAME_SLUG } from "../../domain/games/game-definition.js";

interface ProfileSnapshot {
  profile: PlayerProfile;
  confidence: number;
  signals: string[];
  game: string;
}

/**
 * Assina a telemetria no construtor, agrega os sinais da sessão (por jogo
 * e sessão) e publica `game/profile_changed` — na primeira inferência
 * (após o bootstrap) e em mudanças. As regras de inferência são puras
 * (`domain/profiler`) e as mesmas para qualquer jogo: saída não-normal é
 * segredo/coleta e `inventory_opened` com `collect` é coleta.
 */
@Injectable()
export class PlayerProfilerService {
  private readonly sessions = new Map<string, GameEvent[]>();
  private readonly inferred = new Map<string, ProfileSnapshot>();

  constructor(
    @Inject(EventBusService) private readonly bus: EventBusService,
  ) {
    this.bus.subscribe(GAME_TOPIC.areaEntered, (e) => this.onTelemetry(e));
    this.bus.subscribe(GAME_TOPIC.levelStarted, (e) => this.onTelemetry(e));
    this.bus.subscribe(GAME_TOPIC.levelCompleted, (e) => this.onTelemetry(e));
    this.bus.subscribe(GAME_TOPIC.inventoryOpened, (e) => this.onTelemetry(e));
    this.bus.subscribe(GAME_TOPIC.bossEngaged, (e) => this.onTelemetry(e));
  }

  private onTelemetry(event: GameEvent): void {
    const game = event.game ?? DEFAULT_GAME_SLUG;
    const key = `${game}:${event.sessionId}`;
    const state = this.sessions.get(key) ?? [];
    const next = observe(state, event);
    this.sessions.set(key, next);

    const result: ProfileResult | undefined = inferProfile(next);
    if (!result) return;

    const previous = this.inferred.get(key);
    if (previous?.profile === result.profile) return;

    const snapshot: ProfileSnapshot = {
      profile: result.profile,
      confidence: result.confidence,
      signals: result.signals,
      game,
    };
    this.inferred.set(key, snapshot);
    this.bus.publish({
      type: GAME_TOPIC.profileChanged,
      sessionId: event.sessionId,
      ts: event.ts,
      game,
      data: snapshot,
    });
  }
}
