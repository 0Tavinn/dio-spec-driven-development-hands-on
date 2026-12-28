import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  GAME_TOPIC,
  type GameEvent,
} from "../src/domain/events/game-events.js";
import {
  areasInOrder,
  levelById,
  type KnowledgeIndex,
} from "../src/domain/knowledge/knowledge-index.js";
import {
  emptyWorldState,
  progressionRecommendation,
} from "../src/domain/progression/progression-rules.js";
import { loadKnowledge } from "../src/infrastructure/knowledge/knowledge-loader.js";
import { EventBusService } from "../src/application/event-bus/event-bus.service.js";
import { PlayerProfilerService } from "../src/application/profiler/player-profiler.service.js";
import { ProgressionAdvisorService } from "../src/application/advisor/progression-advisor.service.js";
import { parseFita, runPlaythrough } from "../src/game/playthrough-runner.js";
import { EventBusDouble } from "./helpers/event-bus-double.js";

const MARIO = loadKnowledge("super-mario-world", "openwiki");
const SONIC = loadKnowledge("sonic-the-hedgehog", "openwiki");

function fitaJson(jogo: string, nome: string): string {
  return readFileSync(`src/game/fitas/${jogo}/${nome}.json`, "utf8");
}

interface RecommendationView {
  profile: string;
  message: string;
  game?: string;
  evidence: { wikiPage: string };
}

async function rodarFita(
  jogo: string,
  nome: string,
): Promise<{ profiles: string[]; recommendations: RecommendationView[] }> {
  const bus: EventBusService = new EventBusDouble();
  new PlayerProfilerService(bus);
  new ProgressionAdvisorService(bus, [MARIO, SONIC]);
  const profiles: string[] = [];
  const recommendations: RecommendationView[] = [];
  bus.subscribe(GAME_TOPIC.profileChanged, (e) => {
    profiles.push((e.data as { profile: string }).profile);
  });
  bus.subscribe(GAME_TOPIC.recommendations, (e) => {
    recommendations.push(e.data as unknown as RecommendationView);
  });
  await runPlaythrough(parseFita(fitaJson(jogo, nome)), bus, { speed: 0 });
  return { profiles, recommendations };
}

describe("loadKnowledge — Sonic the Hedgehog (segundo jogo)", () => {
  it("carrega o mundo curado completo do Sonic", () => {
    expect(SONIC.game).toBe("sonic-the-hedgehog");
    expect(SONIC.areas).toHaveLength(7);
    expect(SONIC.levels).toHaveLength(19);
    expect(SONIC.powerUps).toHaveLength(5);
    expect(SONIC.bosses).toHaveLength(7);
    expect(SONIC.unlocks).toHaveLength(2);
    expect(SONIC.unlocks.every((u) => u.kind === "special-stage")).toBe(true);
  });

  it("ordena as zonas pelo caminho principal", () => {
    const ordem = areasInOrder(SONIC).map((a) => a.id);
    expect(ordem[0]).toBe("green-hill");
    expect(ordem.at(-1)).toBe("final-zone");
  });

  it("responde o gating de coleta: anel gigante com 50 anéis, só até Star Light", () => {
    const gh1 = levelById(SONIC, "green-hill-act-1");
    const special = gh1?.exits.find((e) => e.kind === "special-stage");
    expect(special?.goesTo).toBe("special-stage");
    expect(special?.requirement).toContain("50 anéis");
    expect(gh1?.rewards).toContain("chaos-emerald");

    const scrapBrain = SONIC.levels.filter((l) => l.area === "scrap-brain");
    expect(
      scrapBrain.every((l) => l.exits.every((e) => e.kind === "normal")),
    ).toBe(true);
    const atos3 = SONIC.levels.filter((l) => l.id.endsWith("-act-3"));
    expect(
      atos3.every((l) => l.exits.every((e) => e.kind === "normal")),
    ).toBe(true);
  });

  it("boss do Sonic usa arena (Ato 3), não castelo", () => {
    const robotnik = SONIC.bosses.find((b) => b.id === "robotnik-green-hill");
    expect(robotnik?.arena).toBe("green-hill-act-3");
    expect(robotnik?.defeatedUnlocks).toEqual(["marble"]);
  });
});

describe("motor de regras — o mesmo para os dois jogos", () => {
  it("fita casual do Sonic: perfil casual e escudo para o Robotnik da Labyrinth", async () => {
    const { profiles, recommendations } = await rodarFita(
      "sonic-the-hedgehog",
      "casual",
    );
    expect(profiles.at(-1)).toBe("casual");
    const ultima = recommendations.at(-1);
    expect(ultima?.game).toBe("sonic-the-hedgehog");
    expect(ultima?.message).toContain("Monitor de Escudo");
    expect(ultima?.evidence.wikiPage).toBe(
      "openwiki/sonic-the-hedgehog/power-ups/shield-monitor.md",
    );
    // O objetivo avançou depois de derrotar o Robotnik de Green Hill.
    expect(
      recommendations.some((r) => r.message.includes("zona Marble")),
    ).toBe(true);
  });

  it("fita completionist do Sonic: aponta a Special Stage que falta em Marble", async () => {
    const { profiles, recommendations } = await rodarFita(
      "sonic-the-hedgehog",
      "completionist",
    );
    expect(profiles.at(-1)).toBe("completionist");
    const faltante = recommendations.find((r) =>
      r.message.includes("Marble Zone Act 1"),
    );
    expect(faltante?.message).toContain("Special Stage");
    expect(faltante?.message).toContain("50 anéis");
    expect(faltante?.evidence.wikiPage).toBe(
      "openwiki/sonic-the-hedgehog/levels/marble-act-1.md",
    );
  });

  it("fita speedrunner do Sonic: perfil speedrunner sem segredos", async () => {
    const { profiles, recommendations } = await rodarFita(
      "sonic-the-hedgehog",
      "speedrunner",
    );
    expect(profiles.at(-1)).toBe("speedrunner");
    expect(
      recommendations.every((r) => r.game === "sonic-the-hedgehog"),
    ).toBe(true);
  });

  it("fita casual do Mario continua igual, lado a lado com o Sonic", async () => {
    const { profiles, recommendations } = await rodarFita(
      "super-mario-world",
      "casual",
    );
    expect(profiles.at(-1)).toBe("casual");
    const gating = recommendations.at(-1);
    expect(gating?.game).toBe("super-mario-world");
    expect(gating?.message).toContain("não progride");
    expect(gating?.evidence.wikiPage).toBe(
      "openwiki/super-mario-world/levels/forest-of-illusion-4.md",
    );
  });

  it("mesma sessão nos dois jogos não mistura estado", async () => {
    const bus: EventBusService = new EventBusDouble();
    new ProgressionAdvisorService(bus, [MARIO, SONIC]);
    const recommendations: RecommendationView[] = [];
    bus.subscribe(GAME_TOPIC.recommendations, (e) => {
      recommendations.push(e.data as unknown as RecommendationView);
    });
    const evento = (
      game: string,
      area: string,
    ): GameEvent<"game/telemetry/area_entered"> =>
      ({
        type: GAME_TOPIC.areaEntered,
        sessionId: "mesma-sessao",
        ts: 1,
        game,
        data: { area },
      }) as GameEvent<"game/telemetry/area_entered">;
    bus.publish(evento("sonic-the-hedgehog", "green-hill"));
    bus.publish(evento("super-mario-world", "yoshis-island"));
    expect(recommendations.map((r) => r.game)).toEqual([
      "sonic-the-hedgehog",
      "super-mario-world",
    ]);
    expect(recommendations[0]?.message).toContain("Green Hill");
    expect(recommendations[1]?.message).toContain("Yoshi's Island");
  });

  it("telemetria de jogo sem wiki carregada é ignorada (falha fechada)", async () => {
    const bus: EventBusService = new EventBusDouble();
    new ProgressionAdvisorService(bus, [MARIO, SONIC]);
    const recommendations: RecommendationView[] = [];
    bus.subscribe(GAME_TOPIC.recommendations, (e) => {
      recommendations.push(e.data as unknown as RecommendationView);
    });
    bus.publish({
      type: GAME_TOPIC.areaEntered,
      sessionId: "s1",
      ts: 1,
      game: "jogo-sem-wiki",
      data: { area: "qualquer" },
    } as GameEvent<"game/telemetry/area_entered">);
    expect(recommendations).toHaveLength(0);
  });
});

describe("terceiro jogo — só wiki nova, motor intacto", () => {
  const TERCEIRO: KnowledgeIndex = {
    game: "jogo-terceiro",
    areas: [
      { id: "vila", name: "Vila Inicial", order: 1, unlocks: ["floresta"] },
      { id: "floresta", name: "Floresta", order: 2, unlocks: [] },
    ],
    levels: [
      {
        id: "vila-1",
        name: "Vila 1",
        area: "vila",
        kind: "main",
        exits: [{ kind: "normal", goesTo: "vila-boss" }],
        prerequisites: [],
        rewards: [],
        boss: false,
      },
      {
        id: "vila-boss",
        name: "Guardião da Vila",
        area: "vila",
        kind: "main",
        exits: [{ kind: "normal", goesTo: "floresta-1" }],
        prerequisites: ["vila-1"],
        rewards: [],
        boss: true,
      },
    ],
    unlocks: [],
    powerUps: [
      {
        id: "pocao",
        name: "Poção",
        effect: "recupera vida",
        recommendedFor: ["boss"],
      },
    ],
    bosses: [
      {
        id: "guardiao",
        name: "Guardião",
        arena: "vila-boss",
        defeatedUnlocks: ["floresta"],
      },
    ],
  };

  it("recomenda objetivo e power-up com vocabulário genérico e evidência do jogo", () => {
    const estado = emptyWorldState("s1", "casual", {
      slug: "jogo-terceiro",
      name: "Jogo Terceiro",
      startArea: "vila",
      optionalAreas: [],
      bossPowerUpTag: "boss",
      areaNoun: "área",
      goalPhrase: "a fase do boss",
      secretExitNoun: "saída secreta",
    });
    const objetivo = progressionRecommendation(TERCEIRO, estado);
    expect(objetivo?.message).toContain("Vila Inicial");
    expect(objetivo?.evidence.wikiPage).toBe(
      "openwiki/jogo-terceiro/areas/vila.md",
    );

    const noBoss = {
      ...estado,
      bossEngaged: { boss: "guardiao", level: "vila-boss" },
    };
    const powerUp = progressionRecommendation(TERCEIRO, noBoss);
    expect(powerUp?.message).toContain("Poção");
    expect(powerUp?.evidence.wikiPage).toBe(
      "openwiki/jogo-terceiro/power-ups/pocao.md",
    );
  });
});

describe("parseFita — o jogo da fita", () => {
  it("fita sem campo game é do Mario (compatibilidade)", () => {
    const fita = parseFita(
      JSON.stringify({ sessionId: "s1", entries: [] }),
    );
    expect(fita.game).toBe("super-mario-world");
  });

  it("fita do Sonic carimba o jogo nos eventos publicados", async () => {
    const fita = parseFita(fitaJson("sonic-the-hedgehog", "casual"));
    expect(fita.game).toBe("sonic-the-hedgehog");
    const bus = new EventBusDouble();
    const publicados: GameEvent[] = [];
    bus.subscribe(GAME_TOPIC.areaEntered, (e) => publicados.push(e));
    await runPlaythrough(fita, bus, { speed: 0 });
    expect(publicados.length).toBeGreaterThan(0);
    expect(publicados.every((e) => e.game === "sonic-the-hedgehog")).toBe(
      true,
    );
  });
});
