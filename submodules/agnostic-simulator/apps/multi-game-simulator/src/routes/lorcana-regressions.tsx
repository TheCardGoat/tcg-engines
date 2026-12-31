import {
  Anchor,
  Container,
  Group,
  NativeSelect,
  Stack,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { useState } from "react";
import { useLoaderData } from "react-router";

const directory = "/lorcana/simulator/tests/regressions";

function fixtureBatch(id: string) {
  const date = id.match(/20\d{2}-\d{2}-\d{2}/);
  if (date) return date[0];
  const bug = id.match(/^bug-(\d+)/);
  if (!bug) return "Manual";
  const number = Number(bug[1]);
  if (number <= 46) return "2026-04-22";
  if (number <= 70) return "2026-05-04";
  return "Bug backlog";
}

export async function loader() {
  const { LORCANA_REGRESSION_FIXTURE_LIST } =
    await import("@tcg/lorcana-cards/fixture-catalog/regressions");
  return LORCANA_REGRESSION_FIXTURE_LIST.map(({ id, name, description }) => ({
    id,
    name,
    description,
    batch: fixtureBatch(id),
    href: directory + "/" + encodeURIComponent(id),
  }));
}

export default function LorcanaRegressionDirectory() {
  const fixtures = useLoaderData<typeof loader>();
  const [query, setQuery] = useState("");
  const [batch, setBatch] = useState("All");
  const needle = query.trim().toLowerCase();
  const batches = ["All", ...new Set(fixtures.map((fixture) => fixture.batch))];
  const visible = fixtures.filter(
    (fixture) =>
      (batch === "All" || fixture.batch === batch) &&
      [fixture.id, fixture.name, fixture.description, fixture.batch]
        .join(" ")
        .toLowerCase()
        .includes(needle),
  );
  const latest = fixtures.at(-1);
  return (
    <Container component="main" size="md" py="xl">
      <Stack>
        <Anchor href="/lorcana/simulator/fixtures">Board fixtures</Anchor>
        <Title order={1}>Regression fixtures</Title>
        {latest && <Anchor href={latest.href}>Open latest: {latest.name}</Anchor>}
        <Group grow>
          <TextInput
            type="search"
            label="Search"
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
          />
          <NativeSelect
            label="Batch"
            value={batch}
            data={batches}
            onChange={(event) => setBatch(event.currentTarget.value)}
          />
        </Group>
        <Text role="status">
          Showing {visible.length} of {fixtures.length}
        </Text>
        {visible.map((fixture) => (
          <Stack component="article" gap="xs" key={fixture.id}>
            <Title order={2}>
              <Anchor href={fixture.href}>{fixture.name}</Anchor>
            </Title>
            <Text size="sm">
              {fixture.id} · {fixture.batch}
            </Text>
            <Text>{fixture.description}</Text>
            <Group>
              <Anchor href={fixture.href + "?view=playerOne"}>Player one</Anchor>
              <Anchor href={fixture.href + "?view=playerTwo"}>Player two</Anchor>
            </Group>
          </Stack>
        ))}
      </Stack>
    </Container>
  );
}
