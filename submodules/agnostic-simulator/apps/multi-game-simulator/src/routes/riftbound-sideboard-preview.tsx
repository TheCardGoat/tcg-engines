import { useState } from "react";
import { Button } from "@mantine/core";
import { getGameplayCard, implementedCards } from "@tcg/riftbound-cards/gameplay";
import { tournamentDecks, type DeckList } from "@tcg/riftbound-engine";
import { hasCardKind } from "@tcg/riftbound-types";
import { RiftboundSideboard } from "../games/riftbound/RiftboundSideboard";
const registered = tournamentDecks["gorica-akali"]!;
const legend = getGameplayCard(registered.legend);
const reserves = implementedCards
  .filter(
    (card) =>
      hasCardKind(card, "unit") &&
      !card.token &&
      !card.signature &&
      !registered.main.includes(card.id) &&
      card.id !== registered.champion &&
      card.domains.every((domain) => legend.domains.includes(domain)),
  )
  .slice(0, 4);
const fixture: DeckList = {
  ...registered,
  sideboard: reserves.flatMap((card) => [card.id, card.id]),
};
export default function RiftboundSideboardPreview() {
  const [generation, setGeneration] = useState(0);
  const [confirmed, setConfirmed] = useState(false);
  const [deadline, setDeadline] = useState(() => Date.now() + 180000);
  return (
    <main style={{ minHeight: "100dvh", background: "#101d2c", color: "#eee9de", padding: 24 }}>
      {confirmed ? (
        <>
          <h1>Deck confirmed</h1>
          <p>Your preparation selection was saved in this preview.</p>
          <Button
            onClick={() => {
              setConfirmed(false);
              setGeneration(generation + 1);
              setDeadline(Date.now() + 180000);
            }}
          >
            Prepare again
          </Button>
        </>
      ) : (
        <RiftboundSideboard
          key={generation}
          deck={fixture}
          format="standard"
          gameNumber={2}
          deadlineAt={deadline}
          error={null}
          onPrepare={(action) => {
            if (action.type === "confirmPreparation") setConfirmed(true);
            return true;
          }}
        />
      )}
    </main>
  );
}
