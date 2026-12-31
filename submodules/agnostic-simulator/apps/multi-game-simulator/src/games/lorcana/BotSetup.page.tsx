import {
  Alert,
  Button,
  Group,
  NativeSelect,
  SimpleGrid,
  Stack,
  Textarea,
  Title,
} from "@mantine/core";
import { DECK_FIXTURES } from "@tcg/lorcana-cards/practice-decks";
import {
  AUTOMATED_ACTION_STRATEGIES,
  getSafeAutomatedActionStrategyOption,
} from "@tcg/lorcana-engine";
import {
  loadAutomatedMatchConfig,
  replaceDeckTextWithFixture,
  saveAutomatedMatchConfig,
  simulateAutomatedMatch,
  type AutomatedMatchConfig,
  type AutomatedMatchValidationErrors,
} from "@tcg/lorcana-bot-lab";
import { useEffect, useState } from "react";

const viewer = "/lorcana/simulator/sandbox/simulator/ai-match/viewer";

export default function BotSetupPage() {
  const [config, setConfig] = useState<AutomatedMatchConfig>();
  const [errors, setErrors] = useState<AutomatedMatchValidationErrors>({});
  const [error, setError] = useState("");
  const [launching, setLaunching] = useState(false);
  useEffect(() => {
    setConfig(loadAutomatedMatchConfig());
  }, []);
  if (!config) return <p role="status">Loading bot setup…</p>;
  function update(next: AutomatedMatchConfig) {
    setConfig(next);
    saveAutomatedMatchConfig(next);
    setErrors({});
    setError("");
  }
  async function launch(current: AutomatedMatchConfig) {
    setLaunching(true);
    try {
      const result = await simulateAutomatedMatch({
        config: current,
        viewerPath: viewer,
        navigate: (path) => window.location.assign(path),
      });
      setErrors(result.errors);
      if (!result.nextConfig) setLaunching(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not start the match.");
      setLaunching(false);
    }
  }
  return (
    <Stack component="main" p="lg" maw={1100} mx="auto">
      <Title order={1}>Lorcana bot match</Title>
      <SimpleGrid cols={{ base: 1, sm: 2 }}>
        {(["playerOne", "playerTwo"] as const).map((side, index) => {
          const name = "Player " + (index + 1);
          const deck = `${side}DeckText` as const;
          const fixture = `${side}FixtureId` as const;
          const strategy = `${side}StrategyId` as const;
          const count = config[deck]
            .split(/\r?\n/)
            .reduce((sum, line) => sum + (line.trim() ? parseInt(line, 10) || 1 : 0), 0);
          return (
            <Stack key={side}>
              <Title order={2}>{name}</Title>
              <NativeSelect
                label={name + " deck preset"}
                disabled={launching}
                value={config[fixture] ?? ""}
                data={[
                  { value: "", label: "Custom deck" },
                  ...DECK_FIXTURES.map((d) => ({ value: d.id, label: d.name })),
                ]}
                onChange={(event) =>
                  update(
                    event.currentTarget.value
                      ? replaceDeckTextWithFixture(config, side, event.currentTarget.value)
                      : { ...config, [fixture]: undefined },
                  )
                }
              />
              <Textarea
                label={name + " deck list"}
                description={count + " cards"}
                minRows={9}
                maxRows={14}
                autosize
                disabled={launching}
                value={config[deck]}
                error={errors[deck]}
                onChange={(event) =>
                  update({ ...config, [deck]: event.currentTarget.value, [fixture]: undefined })
                }
              />
              <NativeSelect
                label={name + " strategy"}
                description={getSafeAutomatedActionStrategyOption(config[strategy]).description}
                disabled={launching}
                value={config[strategy]}
                data={AUTOMATED_ACTION_STRATEGIES.map((s) => ({ value: s.id, label: s.label }))}
                onChange={(event) => update({ ...config, [strategy]: event.currentTarget.value })}
              />
            </Stack>
          );
        })}
      </SimpleGrid>
      {error && <Alert role="alert">{error}</Alert>}
      <Group>
        <Button loading={launching} onClick={() => void launch(config)}>
          Simulate match
        </Button>
      </Group>
    </Stack>
  );
}
