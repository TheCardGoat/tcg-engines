import { useState } from "react";
import {
  Button,
  CloseButton,
  Group,
  NumberInput,
  Popover,
  Select,
  Stack,
  Text,
  Switch,
} from "@mantine/core";
import { motion } from "motion/react";
import {
  RIFTBOUND_POWER_TYPES,
  summarizeRuneResources,
  cardController,
  type RiftboundPowerType,
  type RiftboundClientMatchStateV1,
  type RiftboundClientMatchActionInputV1,
} from "@tcg/riftbound-tabletop";

function PowerIcon({ domain }: { domain: RiftboundPowerType }) {
  const [failed, setFailed] = useState(false);
  if (failed)
    return (
      <span className="riftbound-resource-symbol" aria-label={`${domain} Power`}>
        {domain === "Universal" ? "U" : domain.slice(0, 2)}
      </span>
    );
  return (
    <img
      className={`riftbound-resource-icon${domain === "Universal" ? " is-universal" : ""}`}
      src={
        domain === "Universal"
          ? "https://cdn.tcg.online/public/riftbound/icons/v1/rune_rainbow.svg"
          : `https://cdn.tcg.online/public/riftbound/simulator/domains/${domain.toLowerCase()}.svg`
      }
      alt={domain === "Universal" ? "Universal Power" : domain}
      onError={() => setFailed(true)}
    />
  );
}

export function RiftboundResourceWidget({
  compactDomains,
  state,
  player,
  local,
  disabled,
  opened,
  onChange,
  dispatch,
  duration,
  paymentPreference,
}: {
  compactDomains?: readonly string[];
  state: RiftboundClientMatchStateV1;
  player: string;
  local: boolean;
  disabled: boolean;
  opened: boolean;
  onChange: (open: boolean) => void;
  dispatch: (action: RiftboundClientMatchActionInputV1) => void;
  duration: number;
  paymentPreference?: { automatic: boolean; onChange: (automatic: boolean) => void };
}) {
  const summary = summarizeRuneResources(state, player);
  const { pool } = summary;
  const readyRunes = Object.values(state.cards).filter(
    (card) =>
      cardController(card) === player &&
      card.zone === "runes" &&
      card.face === "up" &&
      card.rotation % 180 === 0,
  ).length;
  const domains = summary.domains.filter((entry) => entry.count > 0);
  const compact = !!compactDomains;
  if (compactDomains) {
    // Match the rail even when the first rune channeled was not Fury.
    const order = new Map(compactDomains.map((domain, index) => [domain, index]));
    domains.sort((a, b) => (order.get(a.domain) ?? Infinity) - (order.get(b.domain) ?? Infinity));
  }
  const powerTypes = RIFTBOUND_POWER_TYPES.filter((domain) => (pool.power[domain] ?? 0) > 0);
  const hasPool = pool.energy > 0 || powerTypes.length > 0;
  const [effectResource, setEffectResource] = useState<RiftboundPowerType | "Energy">("Energy");
  const [effectAmount, setEffectAmount] = useState<number | string>(1);
  const [batchEnergy, setBatchEnergy] = useState(0);
  const [batchPower, setBatchPower] = useState<Partial<Record<RiftboundPowerType, number>>>({});
  const editable = local && !disabled;
  const emptySummary = compact && !editable && !hasPool;
  const prefix = local ? "Your" : "Opponent";
  const act = (action: RiftboundClientMatchActionInputV1) => {
    if (editable) dispatch(action);
  };
  return (
    <Popover
      opened={opened}
      onChange={onChange}
      onDismiss={() => onChange(false)}
      withinPortal
      position={local ? "top" : "bottom"}
      width="min(340px, calc(100vw - 24px))"
      middlewares={{ flip: true, shift: { crossAxis: true, padding: 12 } }}
      shadow="md"
    >
      <Popover.Target>
        <button
          type="button"
          className="riftbound-resource-widget"
          onClick={() => onChange(!opened)}
          aria-label={`${prefix} resources: ${readyRunes} ready / ${summary.totalRunes} total runes; ${summary.availableEnergy} Energy available from basic runes and pool; ${summary.totalRunes} runes on board; Rune Pool: ${pool.energy} Energy${powerTypes.map((domain) => `, ${pool.power[domain]} ${domain} Power`).join("")}. Show breakdown`}
        >
          <span
            className="riftbound-resource-crest"
            title={`${readyRunes} ready / ${summary.totalRunes} total runes`}
          >
            <span className="riftbound-resource-ratio">
              <motion.b
                key={readyRunes}
                initial={duration ? { scale: 0.9 } : false}
                animate={{ scale: 1 }}
                transition={{ duration }}
              >
                {readyRunes}
              </motion.b>
              <span>/ {summary.totalRunes}</span>
            </span>
          </span>
          {hasPool && (
            <span className="riftbound-resource-floating">
              {pool.energy > 0 && (
                <span
                  className="riftbound-resource-pool-group"
                  title={`${pool.energy} unspent Energy`}
                  aria-label={`${pool.energy} unspent Energy`}
                >
                  <span className="riftbound-resource-printed-energy" aria-hidden="true">
                    <b>{pool.energy}</b>
                  </span>
                </span>
              )}
              {powerTypes.length > 0 && (
                <span className="riftbound-resource-pool-group" title="Unspent Power by domain">
                  <span className="riftbound-resource-power-values">
                    {powerTypes.map((domain) => (
                      <span key={domain} title={`${pool.power[domain]} unspent ${domain} Power`}>
                        <PowerIcon domain={domain} />
                        <b>{pool.power[domain]}</b>
                      </span>
                    ))}
                  </span>
                </span>
              )}
            </span>
          )}
        </button>
      </Popover.Target>
      <Popover.Dropdown
        className="riftbound-rune-menu riftbound-resource-detail"
        data-compact={compact || undefined}
      >
        <Stack gap={compact ? 4 : "sm"}>
          {local && paymentPreference && (
            <Switch
              label="Pay resources automatically"
              description={
                compact
                  ? undefined
                  : "Turn off to choose Power and restricted Energy before a play or ability."
              }
              checked={paymentPreference.automatic}
              onChange={(event) => paymentPreference.onChange(event.currentTarget.checked)}
            />
          )}
          <div>
            <Group justify="space-between">
              <Text size="sm" fw={700}>
                {summary.availableEnergy} Energy available
              </Text>
              {emptySummary && <Text size="xs">Pool empty</Text>}
              <CloseButton aria-label="Close resources" onClick={() => onChange(false)} />
            </Group>
            {!compact && (
              <>
                <Text size="xs" c="dimmed">
                  {summary.readyBasic} ready basic runes + {pool.energy} unspent Energy.
                </Text>
                <Text size="xs" c="dimmed">
                  Exhausting a basic rune moves Energy into your pool; spending it lowers this
                  total.
                </Text>
              </>
            )}
          </div>
          <div>
            {compact && domains.length > 0 ? (
              <table className="riftbound-rune-summary" aria-label="Runes on board">
                <thead>
                  <tr>
                    <th>Domain</th>
                    <th>Ready</th>
                    <th>Exhausted</th>
                    <th title="Potential Power from returning basic runes to the deck, including exhausted runes">
                      Recycle
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {domains.map((entry) => (
                    <tr key={entry.domain}>
                      <th scope="row">
                        <span aria-hidden="true">
                          <PowerIcon domain={entry.domain} />
                        </span>
                        {entry.domain}
                      </th>
                      <td>
                        <b>{entry.ready}</b>/{entry.count}
                      </td>
                      <td>{entry.exhausted}</td>
                      <td>+{entry.recyclable} Power</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <>
                <Text size="sm" fw={600}>
                  Runes on board · {summary.totalRunes}
                </Text>
                {domains.map((entry) => (
                  <div className="riftbound-resource-domain-detail" key={entry.domain}>
                    <PowerIcon domain={entry.domain} />
                    <div>
                      <Text size="sm">
                        {entry.domain} · {entry.count}
                      </Text>
                      <Text size="xs" c="dimmed">
                        {entry.ready} ready · {entry.exhausted} exhausted
                      </Text>
                    </div>
                    <Text size="xs">Recycle: +{entry.recyclable} Power</Text>
                  </div>
                ))}
                {!summary.totalRunes && (
                  <Text size="xs" c="dimmed">
                    No runes on the board.
                  </Text>
                )}
              </>
            )}
            {!compact && (
              <Text size="xs" c="dimmed">
                Recycle is potential Power, not yet in your pool. It returns those basic runes to
                the deck, even when exhausted.
              </Text>
            )}
            {summary.other > 0 && (
              <Text size="xs" c="dimmed">
                {summary.other} nonbasic or concealed rune(s) excluded from potential resources.
                Other card abilities and restrictions are not automatically calculated.
              </Text>
            )}
          </div>
          <div hidden={emptySummary}>
            <Text size="sm" fw={600}>
              Rune Pool · unspent resources
            </Text>
            {!hasPool && (
              <Text size="xs" c="dimmed">
                Empty. Add resources with a rune or an effect before spending them.
              </Text>
            )}
            {pool.energy > 0 && (
              <Group justify="space-between" mt={6}>
                <Text size="sm">{pool.energy} Energy</Text>
                {editable && (
                  <Button
                    size="compact-xs"
                    onClick={() => act({ type: "spend_rune_resources", energy: 1, power: {} })}
                  >
                    Spend 1 Energy
                  </Button>
                )}
              </Group>
            )}
            {powerTypes.map((domain) => (
              <Group key={domain} justify="space-between" mt={6}>
                <Group gap={5}>
                  <PowerIcon domain={domain} />
                  <Text size="sm">
                    {pool.power[domain]} {domain} Power
                  </Text>
                </Group>
                {editable && (
                  <Button
                    size="compact-xs"
                    onClick={() =>
                      act({ type: "spend_rune_resources", energy: 0, power: { [domain]: 1 } })
                    }
                  >
                    Spend 1 {domain}
                  </Button>
                )}
              </Group>
            ))}
            {(pool.power.Universal ?? 0) > 0 && (
              <Text size="xs" c="dimmed" mt={6}>
                Universal Power can pay for any domain. Spend it once; it is not extra Power in
                every domain.
              </Text>
            )}
          </div>
          {editable && (
            <details className="riftbound-resource-effect">
              <summary>Add resources from an effect</summary>
              <Stack gap="xs" mt="xs">
                <Text size="xs" c="dimmed">
                  Use only when an effect tells you to add resources. Resolve its costs and
                  restrictions manually.
                </Text>
                <Select
                  label="Resource"
                  comboboxProps={{ withinPortal: false }}
                  allowDeselect={false}
                  value={effectResource}
                  data={[
                    "Energy",
                    ...RIFTBOUND_POWER_TYPES.map((domain) => ({
                      value: domain,
                      label: `${domain} Power`,
                    })),
                  ]}
                  onChange={(value) => {
                    const resource = RIFTBOUND_POWER_TYPES.find((domain) => domain === value);
                    setEffectResource(resource ?? "Energy");
                  }}
                />
                <NumberInput
                  label="Amount"
                  min={1}
                  max={99}
                  allowDecimal={false}
                  value={effectAmount}
                  onChange={setEffectAmount}
                />
                <Button
                  size="sm"
                  disabled={
                    typeof effectAmount !== "number" ||
                    !Number.isInteger(effectAmount) ||
                    effectAmount < 1 ||
                    effectAmount > 99
                  }
                  onClick={() => {
                    if (typeof effectAmount === "number")
                      act({
                        type: "add_rune_resources",
                        energy: effectResource === "Energy" ? effectAmount : 0,
                        power:
                          effectResource === "Energy" ? {} : { [effectResource]: effectAmount },
                      });
                  }}
                >
                  Add to Rune Pool
                </Button>
              </Stack>
            </details>
          )}
          {editable && (
            <details>
              <summary>Declare resource batch</summary>
              <Stack gap="xs" mt="xs">
                <NumberInput
                  label="Batch Energy"
                  value={batchEnergy}
                  min={0}
                  max={99}
                  allowDecimal={false}
                  onChange={(value) => setBatchEnergy(typeof value === "number" ? value : 0)}
                />
                {RIFTBOUND_POWER_TYPES.map((domain) => (
                  <NumberInput
                    key={domain}
                    label={"Batch " + domain + " Power"}
                    value={batchPower[domain] ?? 0}
                    min={0}
                    max={99}
                    allowDecimal={false}
                    onChange={(value) =>
                      setBatchPower((prior) => ({
                        ...prior,
                        [domain]: typeof value === "number" ? value : 0,
                      }))
                    }
                  />
                ))}
                <Button
                  disabled={!batchEnergy && !Object.values(batchPower).some(Boolean)}
                  onClick={() => {
                    act({ type: "add_rune_resources", energy: batchEnergy, power: batchPower });
                    setBatchEnergy(0);
                    setBatchPower({});
                  }}
                >
                  Add declared batch
                </Button>
              </Stack>
            </details>
          )}
          {!emptySummary && (
            <Text size="xs" c="dimmed">
              Both players’ pools empty at the start of each Main Phase and at turn end.
              {!state.runtimeProfile?.startsWith("automated-") &&
                " Clear your pool at those times in this manual tabletop."}
            </Text>
          )}
          {editable && (
            <Button
              size="compact-sm"
              variant="subtle"
              disabled={!hasPool}
              onClick={() => act({ type: "clear_rune_pool" })}
            >
              Clear pool
            </Button>
          )}
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}
