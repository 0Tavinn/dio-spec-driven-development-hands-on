# Game Copilot

Assistente de gameplay: **telemetria de gameplay → barramento de eventos → motor de regras determinístico → recomendações no console**. Desenvolvido em estágios, um por ticket, cada um passando pelo ciclo das Skills do Matt Pocock (`@grill-with-docs` → `@to-spec` → `@to-tickets` → `@implement`/`@tdd`/`@code-review` → `@retro`).

## Minha entrega — segundo jogo: Sonic the Hedgehog

Fork de [thpoiani/dio-spec-driven-development-hands-on](https://github.com/thpoiani/dio-spec-driven-development-hands-on) evoluído pelo mesmo ciclo: o Game Copilot, que só conhecia Super Mario World, agora recomenda também para **Sonic the Hedgehog (1991, Mega Drive)** — os dois jogos rodando lado a lado no mesmo processo, sem duplicar o motor de regras. A spec e os tickets estão nas Issues deste repositório; as decisões, com o que ficou de fora, estão no [ADR-0003](./docs/adr/0003-segundo-jogo-sonic.md).

**O jogo escolhido e as decisões da spec.** O Sonic é o contraste certo: o Mario tem gating de caminho (secret exits que destravam o mapa) e o Sonic tem gating de coleta (anel gigante com 50 anéis → Special Stage → Chaos Emerald, sem bloquear o avanço). Os 7 tópicos de evento não mudam — o envelope ganha o campo `game` e o vocabulário do Sonic mapeia nos mesmos eventos (zona = `area_entered`, ato = `level_*`, confronto com o Robotnik = `boss_engaged`, monitor quebrado = `inventory_opened` com `collect`, saída do anel gigante = `exit: "special-stage"`). Perfis e thresholds são os mesmos. A wiki do Sonic nasceu do detonado convertido para OpenWiki em [`openwiki/sonic-the-hedgehog/`](./openwiki/sonic-the-hedgehog/) (7 zonas, 19 atos, 5 monitores, 7 confrontos, anel gigante e Special Stage — fontes em [`knowledge/sources/sonic-the-hedgehog-detonado.md`](./knowledge/sources/sonic-the-hedgehog-detonado.md)). Fora de escopo: captura real de gameplay, Super Sonic/Tails e um terceiro jogo na wiki (a prova do terceiro jogo é um teste com índice sintético).

**Como o motor separa o comum do específico.** O comum é o motor: `PlayerProfiler` e `ProgressionAdvisor` leem só o `KnowledgeIndex` (frontmatter da wiki, mesmo shape para qualquer jogo) e uma declaração por jogo, a `GameDefinition` em [`src/domain/games/game-definition.ts`](./src/domain/games/game-definition.ts) — área inicial, áreas fora do caminho principal, tag do power-up de boss (`castelos` no Mario, `boss-acts` no Sonic) e o vocabulário das mensagens (área/zona, castelo/confronto, saída secreta/Special Stage). O específico de cada jogo é dado: a pasta `openwiki/<game-slug>/`, as fitas em `src/game/fitas/<game-slug>/` e uma entrada em `GAME_DEFINITIONS`. O advisor roteia cada sessão pelo `game` do evento; o WorldAdvisor restringe o retrieval à wiki do jogo da sessão. Jogo novo não pede regra nova.

**Como rodar a demo do jogo novo:**

```bash
npm install
npm run demo -- jogo=sonic-the-hedgehog fita=casual speed=2
npm run demo -- jogo=sonic-the-hedgehog fita=completionist
npm run demo -- jogo=sonic-the-hedgehog fita=speedrunner
npm run demo -- jogo=super-mario-world fita=casual   # o Mario continua igual
```

Saída real do console (captura completa das quatro fitas em [`docs/evidencias/demo-dois-jogos.txt`](./docs/evidencias/demo-dois-jogos.txt)):

```text
$ npm run demo -- jogo=sonic-the-hedgehog fita=completionist speed=20
[1500ms] [progression-advisor] (perfil: completionist · jogo: sonic-the-hedgehog)
  Falta a Special Stage (anel gigante) de Marble Zone Act 1 (requisito: 50 anéis ao passar pela placa) — é o que falta coletar nesta zona.
  evidência: openwiki/sonic-the-hedgehog/levels/marble-act-1.md

$ npm run demo -- jogo=sonic-the-hedgehog fita=casual speed=20
[3700ms] [progression-advisor] (perfil: casual · jogo: sonic-the-hedgehog)
  Boss em Labyrinth Zone Act 3: leve Monitor de Escudo (Shield) — escudo que absorve um dano sem perder os anéis.
  evidência: openwiki/sonic-the-hedgehog/power-ups/shield-monitor.md
```

Qualidade: `npm test` (48 testes), `npm run typecheck` e `npm run check:wiki` (79 páginas dos dois jogos) verdes; suíte Python do WorldAdvisor com 20 testes.

> Curso: [Spec-Driven Development (DIO)](https://github.com/thpoiani/dio-spec-driven-development) · Slides desta aula: [Spec-Driven Development: da spec ao produto](https://thpoiani.github.io/dio-spec-driven-development-hands-on/).

## Como executar

Requisitos: **Node 22+**, npm e **Podman com `podman compose`** (broker MQTT na porta 1883).

```bash
npm install
```

### Demo (o momento canônico)

O comando sobe o EMQX, espera o MQTTX CLI confirmar a subscrição em `game/#`, publica a fita no broker e imprime as recomendações no console enquanto os eventos aparecem no MQTTX — tudo sem comandos extras:

```bash
npm run demo
```

Uma fita específica, acelerada (o recomendado para ver o loop do casual na Forest of Illusion):

```bash
npm run demo -- fita=casual speed=2
```

O jogo é escolhido com `jogo=<slug>` (padrão `super-mario-world`); as fitas moram em `src/game/fitas/<game-slug>/<perfil>.json`, três por jogo:

O broker também pode ser controlado à parte:

```bash
npm run broker:up     # podman compose up -d
npm run broker:down   # podman compose down
```

### App Nest

Microserviço MQTT puro (sem HTTP); exige broker já rodando:

```bash
npm run broker:up
npm start
```

A URL do broker é configurável por `MQTT_URL` (padrão: `mqtt://127.0.0.1:1883`). O broker é stock, sem usuário/senha — somente a porta 1883 é publicada. Ver [ADR-0001](./docs/adr/0001-mqtt-emqx.md).

### Qualidade

```bash
npm test             # suíte (vitest)
npm run test:watch   # suíte em watch
npm run typecheck    # tsc --noEmit
npm run check:wiki   # valida o schema da wiki OpenWiki
```

### Wiki visual (grafo do conhecimento)

A base de conhecimento (`openwiki/`) pode ser explorada como grafo interativo com leitor Markdown lado a lado:

```bash
npm install -g openwiki   # CLI (uma vez; Node 22.22+)
openwiki visualize        # abre o navegador (loopback, padrão porta 4321)
```

O grafo é construído dos links Markdown entre as páginas (`## Conexões` em cada conceito) e atualiza ao vivo conforme a wiki é editada. Opções úteis:

```bash
openwiki visualize --port 4400 --no-open    # porta específica, sem abrir o browser
openwiki visualize openwiki --export site/graph   # export estático (hospedável)
```

## O que roda hoje (`v0.9` — dois jogos)

| Componente | O que faz |
|---|---|
| **MqttEventBus** | contrato `EventBusService` sobre `@nestjs/microservices`: `ClientProxy.emit` com QoS 1, ponte `@EventPattern('game/#')`, `drain()` com ack antes de fechar |
| **EMQX + MQTTX CLI** | broker local sem credenciais (`compose.yaml`) e observador aberto automaticamente pela demo |
| **PlayerProfiler** | infere o perfil (`casual`, `completionist`, `speedrunner`) pela agregação dos eventos com timestamps, por `(game, sessionId)` |
| **ProgressionAdvisor** | gating (o loop da Forest of Illusion), power-up por contexto, segredo faltante do completionist (secret exit / anel gigante), objetivo da área/zona — com `source`, `game` e `evidence` da wiki do jogo da sessão |
| **knowledge-loader** | wiki OpenWiki (OKF) → `KnowledgeIndex`, fail fast por arquivo/campo |
| **WorldAdvisor** | agente Python separado: assina `game/profile_changed`, lê a prosa da wiki do jogo da sessão via MCP e publica dica em pt-BR com `evidence.wikiPage` real — [como rodar](./agents/world-advisor/README.md) |
| **Console UI** | imprime perfis e recomendações com a origem e a evidência |

O contrato de eventos (7 tópicos, payloads tipados, envelope com `game`) está em `src/domain/events/game-events.ts` e documentado no [ARCHITECTURE.md](./ARCHITECTURE.md). A fronteira entre motor e jogo é a `GameDefinition` em `src/domain/games/game-definition.ts` ([ADR-0003](./docs/adr/0003-segundo-jogo-sonic.md)).

## Estrutura

```text
src/
├── domain/          # puro, sem Nest: tipos de evento, regras do profiler, KnowledgeIndex
├── application/     # serviços Nest: EventBus, profiler, advisor
├── infrastructure/  # adapters: knowledge-loader + mqtt (config e lifecycle do broker)
├── presentation/    # console-ui
└── game/            # fitas de playthrough (JSON), runner e demo
```

O transporte in-memory (`@nestjs/event-emitter`) foi removido; os testes usam um double síncrono do contrato em `tests/helpers/`.

## Documentação

| Documento | Conteúdo |
|---|---|
| [SCOPE.md](./SCOPE.md) | Escopo, decisões, non-goals, estágios |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | Arquitetura, componentes, contratos (eventos, perfis), fitas de demo |
| [GLOSSARY.md](./GLOSSARY.md) | Vocabulário canônico e lista de *Avoid* (naming) |
| [ADR-0001](./docs/adr/0001-mqtt-emqx.md) | Decisão do transporte MQTT/EMQX |
| [ADR-0003](./docs/adr/0003-segundo-jogo-sonic.md) | Segundo jogo (Sonic): entrevista da spec, fronteira motor/jogo e fora de escopo |
| [slides/outline.md](./slides/outline.md) | Esqueleto da apresentação (skill dio-slides) |
| [AGENTS.md](./AGENTS.md) | Guia para sessões de agente: estado, fluxo, decisões vinculantes |

## Como acompanhar

- **Issues**: specs e tickets de cada estágio (issue-pai + sub-issues com dependências nativas) — labels `ready-for-agent` / `ready-for-human`.
- **Pull Requests**: um PR por ticket, merged em ordem — os PRs merged são a evolução do projeto (as branches são removidas após o merge).
- **Wiki**: `openwiki/` (OpenWiki, formato OKF) — a base de conhecimento dos jogos, uma pasta por jogo (`super-mario-world/`, `sonic-the-hedgehog/`).
