---
title: "Sonic the Hedgehog — schema do conhecimento"
type: "Referência"
sources:
  - id: sonic-detonado-ptbr
    resource: https://www.oultimocheckpoint.com.br/post/sonic-1-no-mega-drive-codigos-esmeraldas-e-final-verdadeiro/
  - id: sonic-wiki-giant-ring
    resource: https://sonic.fandom.com/wiki/Giant_Ring
  - id: sonic-wiki-special-stage
    resource: https://sonic.fandom.com/wiki/Special_Stage_(Sonic_the_Hedgehog)_(16-bit)
---

# Sonic the Hedgehog — schema do conhecimento

O conhecimento de Sonic the Hedgehog (1991, Mega Drive) nesta wiki usa os mesmos cinco tipos de página do schema comum, com o vocabulário do jogo: zona é `area`, ato é `level`, monitor é `power-up`, confronto com o Robotnik é `boss` e o mecanismo de desbloqueio é `unlock` (anel gigante / Special Stage, no lugar do Switch Palace do Mario). Identificadores em inglês kebab-case (`green-hill-act-1`, `shield-monitor`).

## Tipos de página

| `type` | Campos obrigatórios | Papel |
|---|---|---|
| `area` | `id`, `name`, `order`, `unlocks` | Zona do jogo (Green Hill, Marble, Labyrinth...) |
| `level` | `id`, `name`, `area`, `kind` (`main`/`side`), `exits`, `prerequisites`, `rewards`, `boss` | Ato — o nó do progresso |
| `unlock` | `id`, `name`, `unlocks` (+ `kind`) | Mecanismo de desbloqueio: anel gigante e Special Stage |
| `power-up` | `id`, `name`, `effect`, `recommended-for` | Monitor que o jogador quebra para se preparar |
| `boss` | `id`, `name`, `arena`, `defeated-unlocks` | Confronto com o Robotnik no Ato 3 (ou na Final Zone) |

## Convenções

- `exits` declara as saídas do ato: `normal` (próximo ato/zona) e, nos Atos 1 e 2 das cinco primeiras zonas, `special-stage` com `requirement` de 50 anéis — é o gating de coleta do jogo, derivado daqui.
- `rewards: [chaos-emerald]` marca os atos que podem render uma Chaos Emerald.
- **Provenance obrigatória**: toda página carrega `sources` (detonado e Sonic Wiki).
- Prosa em português; página fora do schema é erro de validação (`npm run check:wiki`).
