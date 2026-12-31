"""OpenSpiel bridge for the Riftbound rules engine.

Importing this package registers the ``tcg_riftbound`` game with pyspiel:

    import tcg_riftbound_openspiel  # noqa: F401
    game = pyspiel.load_game("tcg_riftbound", {"decks": "gorica-akali"})
"""

from . import bridge, game, policies

__all__ = ["bridge", "game", "policies"]
__version__ = "0.1.0"
