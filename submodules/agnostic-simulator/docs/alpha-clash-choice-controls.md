# Alpha Clash mode and option controls

The production R3F board uses `SharedInteractionPrompt` and the game-agnostic
`ContextualChoiceControl`. Boolean responses and single-option selections stay
on the board. Lists longer than six options get case-insensitive search, a result
count, a scroll area, and an empty-result message. Filtering preserves native
option IDs. Disabled choices retain their reason. Card-reference previews remain
separate from the choose action and use only viewer-safe cards.

Native fixtures already in the test index:

- `/alpha-clash/simulator/tests/prompt-modes`: Haven, Hiding in Plain Sight.
  The page opens before Haven is played.
- `/alpha-clash/simulator/tests/prompt-optional`: Denver. The page opens
  before Denver is played.

Both seed real authored cards with public `AcTestEngine` actions and stop
before the card that raises the prompt, so the browser opens on a legal
Primary-phase board with the card in hand. Play the card through the board's
own inspection and play actions to reach its prompt, exactly like a game.
Responses use `AlphaClashServerEngine.submitInteraction`. There is no added
simulated resolution or developer overlay. Reload the URL to reset the
fixture. Required pending choices cannot be cancelled in the contextual prompt
or Match panel. Rejected responses retain their answer for explicit retry.
This does not undo a native command. Sound and reduced-motion settings are
available in Match during play. The choice sound is selection feedback, not
engine-success proof.

## Fixture start

`prompt-modes` and `prompt-optional` no longer pre-resolve their card in the
fixture builder. The page now opens before the card is played, and the player
reaches the prompt through real board actions (inspect, play, response window).
The focused tests drive that same play through the production adapter via
`playFixtureCardFromHand` before answering the pending choice.
