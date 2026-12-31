import { useEffect, useState } from "react";
import { Autocomplete, Button, Stack, Text } from "@mantine/core";
/** Lazy public catalog names only. The choice is a human declaration, never an ability copy. */
export function LegendChoiceEditor({
  value,
  onChoose,
}: {
  value: string;
  onChoose: (name: string | null) => void;
}) {
  const [name, setName] = useState(value),
    [names, setNames] = useState<string[]>([]);
  useEffect(() => {
    let active = true;
    void import("@tcg/riftbound-cards")
      .then((catalog) => {
        if (active)
          setNames(
            [
              ...new Set(
                catalog.allRiftboundCards
                  .filter((c) => c.cardType.toLowerCase().includes("legend"))
                  .map((c) => catalog.getRiftboundCardName(c.canonicalId, c.name)),
              ),
            ].sort(),
          );
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  return (
    <Stack gap="xs">
      <Autocomplete
        label="Declared legend · Neeko"
        value={name}
        onChange={setName}
        data={names}
        maxLength={80}
        limit={12}
      />
      <Button disabled={!name.trim()} onClick={() => onChoose(name)}>
        Record legend choice
      </Button>
      {value && (
        <Button
          variant="light"
          onClick={() => {
            onChoose(null);
            setName("");
          }}
        >
          Clear legend choice
        </Button>
      )}
      <Text size="xs">The name is recorded. Apply the chosen abilities yourself.</Text>
    </Stack>
  );
}
