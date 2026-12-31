import { m } from "../../i18n/messages";
import { lazy, Suspense } from "react";
import { Alert, Button, Group, Stack, Text, Title } from "@mantine/core";
import { useSearchParams } from "react-router";

import { RiftboundMatchLanguage } from "./card-localization";
import { RiftboundPracticeLoading } from "./RiftboundPracticeLoading";

const ManualPractice = lazy(() =>
  import("./Practice.page").then((m) => ({ default: m.RiftboundPracticePage })),
);
const BotMatch = lazy(() =>
  import("./BotMatch.page").then((m) => ({ default: m.RiftboundBotMatchPage })),
);

const HumanBot = lazy(() =>
  import("./AutomatedPractice.page").then((m) => ({ default: m.RiftboundAutomatedPracticePage })),
);

/** Select a runtime before creating state. Changing mode starts a different session. */
export function RiftboundPracticeModePage() {
  const [search, setSearch] = useSearchParams();
  const mode = search.get("mode");
  const manual = mode === "manual" || mode === "self";
  const automated = mode === "bots" || mode === "bot";
  function chooseMode(mode: string) {
    const params = new URLSearchParams(search);
    params.set("mode", mode);
    setSearch(params);
  }
  if (!manual && !automated)
    return (
      <Stack p="lg" maw={640} mx="auto">
        <Title order={2}>{m.riftbound_practice()}</Title>
        {mode && <Alert color="red">{m.unknown_practice_mode_select_a_mode_below()}</Alert>}
        <Text>{m.play_against_a_bot_watch_two_bots_or_use_an()}</Text>
        <Group>
          <Button onClick={() => chooseMode("bot")}>{m.you_versus_bot()}</Button>
          <Button onClick={() => chooseMode("bots")}>{m.bot_versus_bot()}</Button>
          <Button variant="light" onClick={() => chooseMode("manual")}>
            {m.assisted_tabletop()}
          </Button>
        </Group>
        <Text size="sm">
          {m.assisted_practice_lets_you_control_either_local_seat_online_human()}
        </Text>
      </Stack>
    );
  if (import.meta.env.DEV && search.get("preview") === "loading")
    return <RiftboundPracticeLoading />;
  const lang = search.get("lang");
  const matchLanguage = lang && /^(pt(?:-br)?|en(?:-us)?)$/i.test(lang) ? lang : undefined;
  return (
    <RiftboundMatchLanguage.Provider value={matchLanguage}>
      <Suspense fallback={<RiftboundPracticeLoading />}>
        {manual ? <ManualPractice /> : mode === "bot" ? <HumanBot /> : <BotMatch />}
      </Suspense>
    </RiftboundMatchLanguage.Provider>
  );
}
