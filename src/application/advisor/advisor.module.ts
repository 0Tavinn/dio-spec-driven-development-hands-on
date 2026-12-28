import { Module } from "@nestjs/common";
import { EventBusModule } from "../event-bus/event-bus.module.js";
import {
  KNOWLEDGE_INDEX,
  KNOWLEDGE_INDEXES,
} from "../../domain/knowledge/knowledge-index.js";
import { GAME_DEFINITIONS } from "../../domain/games/game-definition.js";
import { loadKnowledge } from "../../infrastructure/knowledge/knowledge-loader.js";
import { ProgressionAdvisorService } from "./progression-advisor.service.js";

/**
 * O advisor de progressão: assina a telemetria e o perfil, consulta o
 * KnowledgeIndex do jogo da sessão e publica recomendações. Todos os jogos
 * registrados são carregados da wiki no boot e rodam lado a lado — jogo
 * novo é uma entrada em GAME_DEFINITIONS + a pasta openwiki/<slug>/.
 */
@Module({
  imports: [EventBusModule],
  providers: [
    ProgressionAdvisorService,
    {
      provide: KNOWLEDGE_INDEXES,
      useValue: GAME_DEFINITIONS.map((game) => loadKnowledge(game.slug)),
    },
    {
      provide: KNOWLEDGE_INDEX,
      useValue: loadKnowledge(GAME_DEFINITIONS[0]?.slug ?? "super-mario-world"),
    },
  ],
  exports: [ProgressionAdvisorService],
})
export class AdvisorModule {}
