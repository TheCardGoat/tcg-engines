"""OpenSpiel bridge for the Cyberpunk 2077 TCG rules engine.

Importing this package registers the ``tcg_cyberpunk`` game with pyspiel:

    import tcg_cyberpunk_openspiel  # noqa: F401
    game = pyspiel.load_game("tcg_cyberpunk", {"decks": "openspiel-4y2r-smasher-tempo"})
"""

from . import bridge, game, policies

__all__ = ["bridge", "game", "policies"]
__version__ = "0.1.0"
