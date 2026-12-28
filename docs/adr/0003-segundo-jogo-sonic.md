# ADR-0003 — Segundo jogo (Sonic) sem duplicar o motor de regras

- **Status**: aceito (desafio de evolução do Game Copilot)
- **Data**: dez/2026
- **Decisão do**: Luiz Otávio (fork de `thpoiani/dio-spec-driven-development-hands-on`)

## Contexto

O Game Copilot só conhecia Super Mario World, e o conhecimento do jogo
estava vazando para o código: o slug `super-mario-world` fixo no módulo do
advisor e nos caminhos de evidência, `star-road` e `castelos` dentro das
regras de progressão, `yoshis-island` como área inicial, `AreaId` como
união dos mundos do Mario, `switchPalaces`/`castle` no índice e o escopo
`super-mario-world` fixo no WorldAdvisor. O desafio é levar o mesmo
copiloto a um segundo jogo — **Sonic the Hedgehog (1991, Mega Drive)** —
pelo mesmo ciclo de Spec-Driven Development, sem duplicar o motor.

A escolha do Sonic é deliberada: ele é o contraste certo. O Mario tem
gating de caminho (secret exits que destravam o mapa); o Sonic tem gating
de **coleta** (anel gigante com 50 anéis → Special Stage → Chaos Emerald,
sem bloquear o avanço). Se o motor recomenda bem nos dois, a fronteira
está no lugar certo.

## A entrevista da spec (perguntas e decisões)

1. **O que muda nos eventos?** Nada nos tópicos: os 7 tópicos `game/#`
   continuam. O envelope ganha o campo opcional `game` (slug da wiki);
   ausente = `super-mario-world`, então fitas e consumidores antigos não
   quebram. O vocabulário do Sonic mapeia nos mesmos eventos:
   `area_entered` = zona, `level_started/completed` = ato,
   `boss_engaged` = confronto com o Robotnik, `inventory_opened` com
   `collect` = monitor quebrado e com `check` = conferir anéis/tempo
   (o Sonic não tem inventário; o sinal de perfil é o comportamento, não
   a tela). A saída não-normal do Sonic é um `ExitKind` novo,
   `special-stage`; o profiler já contava qualquer saída não-normal como
   segredo/coleta, então a inferência não muda.
2. **O que muda nos perfis?** Nada nos nomes nem nos thresholds
   (`casual`, `completionist`, `speedrunner`): no Sonic, completionist é
   quem fecha a meta dos 50 anéis e entra nos Special Stages, speedrunner
   fecha atos em dezenas de segundos sem desvio, casual termina pela
   saída normal conferindo anéis. A sessão passa a ser chaveada por
   `(game, sessionId)` no profiler e no advisor.
3. **O que muda na wiki?** Pasta nova `openwiki/sonic-the-hedgehog/` com
   schema próprio, gerada do detonado convertido para OpenWiki (fontes em
   `knowledge/sources/sonic-the-hedgehog-detonado.md`): 7 zonas, 19 atos,
   5 monitores, 7 confrontos e 2 páginas de desbloqueio — 40 páginas de
   entidade. O schema reusa os tipos comuns e troca o vocabulário:
   `unlock` (anel gigante/Special Stage) no lugar de `switch-palace`, e
   `arena` no lugar de `castle` no boss.
4. **O que vira interface/strategy e o que é específico?** A fronteira é
   `GameDefinition` (`src/domain/games/game-definition.ts`): uma
   declaração por jogo com slug, nome, área inicial, áreas fora do
   caminho principal, a tag do power-up de boss na wiki (`castelos` no
   Mario, `boss-acts` no Sonic) e o vocabulário das mensagens
   (área/zona, castelo/confronto, saída secreta/Special Stage). Tudo o
   mais é dado da wiki: o `KnowledgeIndex` tem o mesmo shape para
   qualquer jogo (`unlocks` com `kind` guardando o vocabulário, boss com
   `arena`), e as regras leem só índice + definição. Jogo novo = pasta na
   wiki + uma entrada em `GAME_DEFINITIONS`; um jogo nem registrado cai
   no vocabulário genérico derivado da própria wiki (prova do terceiro
   jogo em `tests/multi-game.test.ts`).
5. **Os dois jogos rodam juntos ou um por processo?** Juntos: o
   `AdvisorModule` carrega todos os `GAME_DEFINITIONS` no boot e o
   advisor roteia cada sessão pelo `game` do evento. Telemetria de jogo
   sem wiki carregada é ignorada (falha fechada, como no WorldAdvisor).
   A demo escolhe o jogo pela linha de comando
   (`npm run demo -- jogo=sonic-the-hedgehog fita=casual`) e as fitas
   moram em `src/game/fitas/<game-slug>/<perfil>.json`, três por jogo.
6. **E o WorldAdvisor?** Ele lê o `game` do `profile_changed`, restringe
   o retrieval MCP à pasta daquele jogo e publica a dica com `game` e
   evidência da wiki certa. Dedupe passa a ser `(sessionId, game,
   perfil)`. Nenhuma chave nova: a `OPENROUTER_API_KEY` continua só no
   `.env` do agente.

## Decisões de regra que a evolução expôs

- **Segredo faltante do completionist**: regra nova e genérica — se o
  perfil é completionist e a área atual tem saída não-normal ainda não
  tomada, recomenda ela com o requisito da wiki ("Falta a Special Stage
  (anel gigante) de Marble Zone Act 1 (requisito: 50 anéis ao passar
  pela placa)"). No Mario, aponta a secret exit que falta na área.
- **Boss derrotado avança o objetivo**: concluir a fase do boss marca o
  boss como derrotado (`observeWorld` com o índice), então a regra do
  próximo objetivo anda para a área seguinte em vez de repetir a
  primeira. Vale para os dois jogos.
- **Assinatura duplicada do profiler**: o `PlayerProfilerService`
  assinava a telemetria no construtor e de novo no `onModuleInit`,
  contando cada evento duas vezes. Ficou só a do construtor, como o
  advisor já fazia.

## Fora de escopo (explícito)

- Captura real de gameplay, OCR/vision e overlay — continuam fora, como
  no projeto original: o sistema começa nos eventos.
- Super Sonic, Tails e os demais jogos da série: o Sonic aqui é o de
  1991, com seis Chaos Emeralds (a sétima estreia no Sonic 2).
- Um terceiro jogo de verdade na wiki: a prova é o teste com índice
  sintético; a pasta nova entra quando houver detonado curado.
- Persistência de sessão entre processos e autenticação MQTT: sem
  mudança em relação aos ADR-0001/0002.

## Consequências

- **Positivas**: o motor de regras não cita nenhum jogo; Mario e Sonic
  recomendam lado a lado no mesmo processo e na mesma demo; a suíte
  cresceu de 35 para 48 testes (TypeScript) e de 18 para 20 (Python),
  com `check:wiki` validando 79 páginas dos dois jogos.
- **Negativas**: `AreaId` virou `string` (o conjunto válido vive na wiki,
  validado contra o índice em runtime, não pelo compilador); mensagens
  do Mario mudaram de leve ("leve Cape Feather", nome da área em vez do
  slug) para caber no template comum.
- **Verificação**: `npm test`, `npm run typecheck` e `npm run check:wiki`
  verdes; saída real da demo dos dois jogos em
  `docs/evidencias/demo-dois-jogos.txt`.
