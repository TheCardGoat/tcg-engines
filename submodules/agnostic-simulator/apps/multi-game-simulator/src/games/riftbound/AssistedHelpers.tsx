import { ManualCardChoices, RiftboundChoiceCard } from "./RiftboundChoiceCard";
import { entityFor } from "./riftbound-entity";
import { createPortal } from "react-dom";
import { RiftboundManualDecisionPanel } from "./RiftboundManualDecisionPanel";
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Group,
  NativeSelect,
  NumberInput,
  Stack,
  Tabs,
  Text,
} from "@mantine/core";
import {
  cardController,
  helperIsCurrent,
  MANUAL_TOKEN_DEFINITIONS,
  prepareDamageHelper,
  manualDamageCardLabel,
  prepareMulliganHelper,
  prepareTokenHelper,
  type RiftboundClientMatchActionInputV1,
  type RiftboundClientMatchStateV1,
  type RiftboundTableZone,
  type TabletopHelperProposal,
} from "@tcg/riftbound-tabletop";

// Authored reminders from the official display catalog. They do not execute card text.
// Conditions, timing, replacements, and further triggers remain player decisions.
const TOKEN_HINTS: Record<
  string,
  {
    tokenId: string;
    count: number;
    might: number;
    ready: boolean;
    temporary?: boolean;
    base?: boolean;
  }
> = {
  "ogn-211-298": { tokenId: "manual-token-recruit", count: 1, might: 1, ready: false },
  "ogn-212-298": { tokenId: "manual-token-recruit", count: 1, might: 1, ready: false, base: true },
  "ogn-106-298": {
    tokenId: "manual-token-sprite",
    count: 1,
    might: 3,
    ready: true,
    temporary: true,
  },
};
const BOARD_ZONES = ["base", "play", "battlefieldTwo", "battlefieldThree"] as const;

export function AssistedHelpers({
  state,
  viewerId,
  disabled,
  dispatch,
  triggerHost,
  closeMatchMenu,
}: {
  closeMatchMenu?: () => void;
  triggerHost?: HTMLElement | null;
  state: RiftboundClientMatchStateV1;
  viewerId: string;
  disabled: boolean;
  dispatch: (action: RiftboundClientMatchActionInputV1) => void;
}) {
  const [opened, setOpened] = useState(false);
  const [tab, setTab] = useState<string | null>("mulligan");
  const [selected, setSelected] = useState<string[]>([]);
  const [tokenId, setTokenId] = useState("manual-token-recruit");
  const [count, setCount] = useState(1),
    [might, setMight] = useState(1);
  const [ready, setReady] = useState(false),
    [temporary, setTemporary] = useState(false);
  const [unit, setUnit] = useState(true);
  const [zone, setZone] = useState<RiftboundTableZone>("base"),
    [sourceId, setSourceId] = useState("");
  const [damage, setDamage] = useState<Record<string, number>>({});
  const [proposal, setProposal] = useState<TabletopHelperProposal | null>(null);
  const [error, setError] = useState<string | null>(null);
  const previous = useRef({ state, viewerId });
  const own = Object.values(state.cards).filter((c) => cardController(c) === viewerId);
  const board = own.filter((c) => c.face === "up" && BOARD_ZONES.some((z) => c.zone === z));
  const publicSources = Object.values(state.cards).filter(
    (c) => c.face === "up" && !["hand", "deck", "runeDeck"].includes(c.zone),
  );
  useEffect(() => {
    const before = previous.current;
    previous.current = { state, viewerId };
    if (before.viewerId !== viewerId) {
      setProposal(null);
      setSelected([]);
      setDamage({});
      setSourceId("");
      setOpened(false);
      return;
    }
    if (
      (state.runtimeProfile !== undefined && state.runtimeProfile !== "manual-tabletop") ||
      state.terminal ||
      state.manual?.branchId !== before.state.manual?.branchId
    )
      return;
    const source = Object.values(state.cards).find((c) => {
      const old = before.state.cards[c.id];
      return (
        old &&
        cardController(c) === viewerId &&
        c.face === "up" &&
        TOKEN_HINTS[c.cardId] &&
        ["hand", "champion", "chain"].includes(old.zone) &&
        BOARD_ZONES.some((z) => c.zone === z)
      );
    });
    if (!source) return;
    const hint = TOKEN_HINTS[source.cardId]!;
    setTokenId(hint.tokenId);
    setCount(hint.count);
    setMight(hint.might);
    setReady(hint.ready);
    setTemporary(!!hint.temporary);
    setUnit(true);
    setZone(hint.base ? "base" : source.zone);
    setSourceId(source.id);
    setProposal(null);
    setError(null);
    setTab("tokens");
    setOpened(true);
  }, [state, viewerId]);
  const prepare = () => {
    try {
      setProposal(
        tab === "mulligan"
          ? prepareMulliganHelper(state, viewerId, selected)
          : tab === "damage"
            ? prepareDamageHelper(state, viewerId, damage)
            : prepareTokenHelper(state, viewerId, {
                tokenId,
                count,
                might,
                unit,
                ready,
                temporary,
                zone,
                sourceId: sourceId || undefined,
                id: crypto.randomUUID(),
              }),
      );
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Cannot prepare these changes.");
    }
  };
  const close = () => {
    setOpened(false);
    setProposal(null);
    setError(null);
    setSelected([]);
    setDamage({});
  };
  const current = proposal && helperIsCurrent(state, viewerId, proposal);
  const trigger = (
    <Button
      variant="light"
      disabled={disabled}
      onClick={() => {
        closeMatchMenu?.();
        setOpened(true);
        setProposal(null);
      }}
    >
      Gameplay helpers
    </Button>
  );
  return (
    <>
      {triggerHost === undefined
        ? trigger
        : triggerHost
          ? createPortal(trigger, triggerHost)
          : null}
      <RiftboundManualDecisionPanel opened={opened} onClose={close} title="Gameplay helpers">
        <Stack gap="sm">
          <Text size="sm">
            Review the effect with the other player. Helpers apply only the changes you confirm.
          </Text>
          {error && <Alert color="red">{error}</Alert>}
          {proposal ? (
            <>
              <Text fw={600}>{proposal.title}</Text>
              {proposal.details.map((line, index) => (
                <Text size="sm" key={index}>
                  {line}
                </Text>
              ))}
              {!current && (
                <Alert color="yellow">The table changed. Edit and review the helper again.</Alert>
              )}
              <Group>
                <Button
                  disabled={disabled || !current}
                  onClick={() => {
                    if (!disabled && helperIsCurrent(state, viewerId, proposal)) {
                      dispatch(proposal.batch);
                      close();
                    }
                  }}
                >
                  Apply confirmed changes
                </Button>
                <Button variant="light" onClick={() => setProposal(null)}>
                  Edit
                </Button>
                <Button variant="subtle" onClick={close}>
                  Dismiss
                </Button>
              </Group>
            </>
          ) : (
            <>
              <Tabs
                value={tab}
                onChange={(value) => {
                  setTab(value);
                  setError(null);
                }}
              >
                <Tabs.List>
                  <Tabs.Tab value="mulligan">Mulligan</Tabs.Tab>
                  <Tabs.Tab value="tokens">Tokens</Tabs.Tab>
                  <Tabs.Tab value="damage">Damage</Tabs.Tab>
                </Tabs.List>
                <Tabs.Panel value="mulligan" pt="sm">
                  <ManualCardChoices
                    multiple
                    label="Cards to replace"
                    state={state}
                    cards={own.filter((c) => c.zone === "hand")}
                    max={2}
                    value={selected}
                    onChange={setSelected}
                  />
                </Tabs.Panel>
                <Tabs.Panel value="tokens" pt="sm">
                  <Stack gap="sm">
                    <ManualCardChoices
                      label="Source (optional)"
                      state={state}
                      cards={publicSources}
                      value={sourceId}
                      onChange={setSourceId}
                    />
                    {sourceId && (
                      <Text size="sm">
                        {state.cardDefinitions[state.cards[sourceId]?.cardId ?? ""]?.rulesText}
                      </Text>
                    )}
                    <NativeSelect
                      label="Token"
                      value={tokenId}
                      onChange={(e) => {
                        setTokenId(e.currentTarget.value);
                        setUnit(e.currentTarget.value !== "manual-token-gold");
                      }}
                      data={Object.entries(MANUAL_TOKEN_DEFINITIONS).map(([value, c]) => ({
                        value,
                        label: c.name,
                      }))}
                    />
                    <NumberInput
                      label="Quantity"
                      value={count}
                      min={1}
                      max={20}
                      allowDecimal={false}
                      onChange={(v) => setCount(typeof v === "number" ? v : 1)}
                    />
                    <NumberInput
                      label="Might"
                      disabled={!unit}
                      value={might}
                      min={0}
                      max={999}
                      allowDecimal={false}
                      onChange={(v) => setMight(typeof v === "number" ? v : 0)}
                    />
                    <NativeSelect
                      label="Destination"
                      value={zone}
                      data={[
                        { value: "base", label: "Your base" },
                        { value: "play", label: "Battlefield 1" },
                        { value: "battlefieldTwo", label: "Battlefield 2" },
                        { value: "battlefieldThree", label: "Battlefield 3" },
                      ]}
                      onChange={(e) =>
                        setZone(BOARD_ZONES.find((z) => z === e.currentTarget.value) ?? "base")
                      }
                    />
                    <Checkbox
                      label="Unit token (show Might)"
                      checked={unit}
                      onChange={(e) => setUnit(e.currentTarget.checked)}
                    />
                    <Checkbox
                      label="Enter ready"
                      checked={ready}
                      onChange={(e) => setReady(e.currentTarget.checked)}
                    />
                    <Checkbox
                      label="Mark Temporary (remove manually when due)"
                      checked={temporary}
                      onChange={(e) => setTemporary(e.currentTarget.checked)}
                    />
                  </Stack>
                </Tabs.Panel>
                <Tabs.Panel value="damage" pt="sm">
                  <Stack gap="sm">
                    <Text size="sm">
                      Record agreed total damage on your cards. This does not remove units, resolve
                      combat, or award points.
                    </Text>
                    {board.map((c) => (
                      <Group key={c.id} wrap="nowrap">
                        <RiftboundChoiceCard
                          entity={entityFor(c, state)}
                          label={`Record damage on ${manualDamageCardLabel(state, c.id)}`}
                          selected={c.id in damage}
                          onChoose={() => {
                            const checked = !(c.id in damage);
                            setDamage((prior) => {
                              const next = { ...prior };
                              if (checked) next[c.id] = c.counters.damage ?? 0;
                              else delete next[c.id];
                              return next;
                            });
                          }}
                        />
                        <NumberInput
                          label={`${manualDamageCardLabel(state, c.id)} · ${c.zone === "base" ? "Base" : c.zone === "play" ? "Battlefield 1" : c.zone === "battlefieldTwo" ? "Battlefield 2" : "Battlefield 3"}`}
                          value={damage[c.id] ?? c.counters.damage ?? 0}
                          disabled={!(c.id in damage)}
                          min={0}
                          max={999}
                          allowDecimal={false}
                          onChange={(v) =>
                            setDamage((prior) => ({
                              ...prior,
                              [c.id]: typeof v === "number" ? v : 0,
                            }))
                          }
                        />
                      </Group>
                    ))}
                    {!board.length && <Text size="sm">No face-up cards on your board.</Text>}
                  </Stack>
                </Tabs.Panel>
              </Tabs>
              <Group>
                <Button disabled={disabled} onClick={prepare}>
                  Review changes
                </Button>
                <Button variant="subtle" onClick={close}>
                  Dismiss
                </Button>
              </Group>
            </>
          )}
        </Stack>
      </RiftboundManualDecisionPanel>
    </>
  );
}
