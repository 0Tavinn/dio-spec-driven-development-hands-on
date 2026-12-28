# GLOSSARY · Game Copilot

Vocabulário canônico do domínio (Super Mario World e Sonic the Hedgehog). Os termos daqui ligam **identificadores em código**, nomes de eventos, páginas da wiki e documentação. A coluna *Avoid* é uma regra de naming: reviewers a aplicam também a nomes de variáveis, tipos e tópicos.

| Termo | Sentido | Uso em código | Avoid |
|---|---|---|---|
| **fita de playthrough** | Sequência de entradas com `delayMs` que simula uma sessão de jogo | `src/game/fitas/<game-slug>/<perfil>.json`, `parseFita`, `runPlaythrough` | "cenario", "script de teste" |
| **telemetria de gameplay** | Eventos publicados pelo jogo (ou pela fita) com `{ type, sessionId, ts, data }` | `GameEvent`, `game/telemetry/*` | "log", "clickstream" |
| **tópico** | Nome do canal MQTT; igual a `event.type` | `GameTopic`, `GAME_TOPIC` | "canal", "rota" |
| **barramento de eventos** | A seam `EventBusService` (`publish` / `subscribe` / `drain`), independente do transporte | `EventBusService`, `MqttEventBus` | "fila", "event emitter" |
| **broker MQTT** | EMQX 5 local, sem credenciais; transporte único do runtime | `compose.yaml`, `MQTT_URL`, `broker:up` | "mensageria enterprise", "Kafka", "RabbitMQ" |
| **drenagem** | Espera pelos acks de publicação e por um curto silêncio nas entregas antes de fechar | `EventBusService.drain()` | "flush manual", "sleep" |
| **perfil de jogador** | Inferência determinística a partir da telemetria: `casual`, `completionist`, `speedrunner` | `PlayerProfile`, `PlayerProfilerService` | "persona", "segmento" |
| **gating** | Pré-requisito que bloqueia o progresso (Switch Palace, saída secreta, keyhole, boss) | `progression-advisor`, frontmatter da wiki | "quest", "missão", "trava de progressão" |
| **saída secreta / keyhole** | Saída alternativa de uma fase; alimenta o perfil completionist e a Star Road | `exit: "secret" \| "keyhole"` | "hidden quest", "easter egg" |
| **Switch Palace** | Ativa blocos "!" que desbloqueiam caminhos no mundo | páginas `switch-palaces/` na wiki | "portal", "checkpoint" |
| **boss_engaged** | Combate contra um boss de castelo/fortaleza | `game/telemetry/boss_engaged` | "batalha" |
| **power-up** | Item que altera a capacidade do jogador (Cape Feather, Fire Flower, Yoshi) | páginas `power-ups/`, recomendações | "equipamento", "buff" |
| **recomendação (recommendation)** | Saída textual do sistema para o jogador: regra determinística ou dica do agente, sempre com `source` e `evidence` | `game/recommendations`, `RecommendationData`, `RecommendationDraft` | "dica solta", "sugestão" |
| **evidência** | Origem da recomendação: `wikiPage` obrigatório (página efetivamente lida) e `events` opcional | `evidence` no payload de `game/recommendations` | "citation", "debug info" |
| **WorldAdvisor** | Consumidor inteligente com LLM: assina só `game/profile_changed`, faz retrieval via MCP e publica recomendação com evidência real — fora do caminho determinístico | `agents/world-advisor/`, `WorldAdvisor`, `game/recommendations` | "agente reativo por evento", "LLM nas regras" |
| **GameDefinition** | Declaração por jogo que separa o motor comum do específico: área inicial, áreas opcionais, tag do power-up de boss e vocabulário das mensagens | `src/domain/games/game-definition.ts`, `GAME_DEFINITIONS` | "config solta", "if por jogo no motor" |
| **zona / ato** | Vocabulário do Sonic para `area`/`level`: 6 zonas de 3 atos + Final Zone | `openwiki/sonic-the-hedgehog/`, `area_entered`, `level_started` | "mundo/fase" falando do Sonic |
| **anel gigante / Special Stage** | Gating de coleta do Sonic: 50 anéis no fim do Ato 1/2 abrem o Special Stage da Chaos Emerald | `exit: "special-stage"`, páginas `unlocks/` | "portal", "fase bônus" |
| **monitor** | Power-up do Sonic (escudo, invencibilidade, tênis, vida extra, 10 anéis), quebrado ao passar | páginas `power-ups/` do Sonic, `inventory_opened` com `collect` | "item de inventário" |
| **double** | Implementação síncrona do contrato usada só nos testes (não é transporte) | `tests/helpers/event-bus-double.ts` | "mock do broker", "fake MQTT" |

Regras vinculantes:

- **Avoid "quest" e "batalha"** — o domínio é Mario e Sonic: `level`, `boss_engaged`, power-ups/monitores.
- O **frontmatter da wiki é a única camada estruturada** de conhecimento — não existe `graph.ts` paralelo.
- `PlayerProfiler` e `ProgressionAdvisor` são regras puras; LLM apenas no `WorldAdvisor`.
- `evidence.wikiPage` só aponta para página efetivamente lida; o `WorldAdvisor` descarta a recomendação se o modelo citar uma página inventada.
