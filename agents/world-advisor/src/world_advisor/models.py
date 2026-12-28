"""Formato do contrato `game/#` espelhado em camelCase, como no código TypeScript."""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from typing import Any

RECOMMENDATIONS_TOPIC = "game/recommendations"
DEFAULT_GAME = "super-mario-world"
GAME_NAMES = {
    "super-mario-world": "Super Mario World",
    "sonic-the-hedgehog": "Sonic the Hedgehog",
}


@dataclass(frozen=True)
class GameEvent:
    type: str
    sessionId: str
    ts: int
    data: dict[str, Any]
    # Slug do jogo da sessão; eventos antigos sem o campo são do Mario.
    game: str = DEFAULT_GAME


@dataclass(frozen=True)
class Evidence:
    wikiPage: str
    events: list[str] = field(default_factory=list)


@dataclass(frozen=True)
class RecommendationDraft:
    message: str
    wikiPage: str


@dataclass(frozen=True)
class RecommendationData:
    source: str
    profile: str
    message: str
    evidence: Evidence
    game: str = DEFAULT_GAME


def recommendation_event(event: GameEvent, data: RecommendationData) -> GameEvent:
    return GameEvent(
        type=RECOMMENDATIONS_TOPIC,
        sessionId=event.sessionId,
        ts=event.ts,
        data=asdict(data),
        game=data.game,
    )
