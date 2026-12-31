import { SlidersHorizontal } from "lucide-react";
import { RiftboundConsentControls } from "./RiftboundConsentControls";
import { m } from "../../i18n/messages";
import {
  Button,
  Checkbox,
  Group,
  NativeSelect,
  NumberInput,
  Paper,
  Stack,
  Text,
} from "@mantine/core";
import { useEffect, useState } from "react";
import type { PendingProposal } from "@tcg/protocol";
import type { RiftboundCorrection, Location, PlayerId, PlayerState } from "@tcg/riftbound-engine";
import { domains } from "@tcg/riftbound-types";
import { riftboundCorrectionTokens as tokens } from "./correction-tokens";
import { cardController, type RiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import { useRiftboundPresentation } from "./card-localization";
export interface RiftboundCorrectionSession {
  playerValues?: Record<
    string,
    Pick<
      PlayerState,
      | "xp"
      | "energy"
      | "spellEnergy"
      | "showdownEnergy"
      | "unitEnergy"
      | "power"
      | "spellPower"
      | "gearPower"
      | "permanentPlayPower"
    >
  >;
  pending?: boolean;
  enabled: boolean;
  disabled: boolean;
  canRequest: boolean;
  proposal?: PendingProposal | null;
  incoming?: boolean;
  request: () => void;
  exit: () => void;
  accept?: () => void;
  decline?: () => void;
  execute: (command: RiftboundCorrection) => boolean;
}
type Tool = RiftboundCorrection["kind"];
type Field =
  | "player"
  | "value"
  | "card"
  | "host"
  | "zone"
  | "location"
  | "position"
  | "status"
  | "domain"
  | "pool"
  | "token"
  | "hidden"
  | "priority";
export const correctionTools = {
  score: { label: m.set_score, fields: ["player", "value"] },
  xp: { label: m.set_legend_xp, fields: ["player", "value"] },
  energy: { label: m.set_floating_energy, fields: ["player", "pool", "value"] },
  power: { label: m.set_floating_power, fields: ["player", "domain", "pool", "value"] },
  clearResources: { label: m.clear_floating_resources, fields: ["player"] },
  card: { label: m.set_damage_buffs_and_readiness, fields: ["card", "status"] },
  might: { label: m.set_might_adjustment, fields: ["card", "value"] },
  readyAll: { label: m.ready_all_board_cards, fields: ["player"] },
  resetUsage: { label: m.reset_card_ability_use, fields: ["card"] },
  resetPlayerUsage: { label: m.reset_per_turn_player_usage, fields: ["player"] },
  move: {
    label: m.move_a_known_card_between_zones,
    fields: ["card", "zone", "location", "position"],
  },
  location: { label: m.move_a_board_card, fields: ["card", "location"] },
  draw: { label: m.draw_cards, fields: ["player", "value"] },
  channel: { label: m.channel_runes, fields: ["player", "value"] },
  shuffle: { label: m.shuffle_a_deck, fields: ["player", "zone"] },
  control: { label: m.change_card_control, fields: ["card", "player"] },
  attach: { label: m.attach_gear, fields: ["card", "host"] },
  detach: { label: m.detach_gear, fields: ["card"] },
  face: { label: m.hide_or_reveal_a_unit, fields: ["card", "hidden", "location"] },
  battlefield: { label: m.set_battlefield_control, fields: ["location", "player"] },
  token: { label: m.create_a_token, fields: ["token", "player", "location"] },
  removeToken: { label: m.remove_a_token, fields: ["card"] },
  clearCardEffects: { label: m.clear_temporary_card_effects, fields: ["card"] },
  clearPlayerEffects: { label: m.clear_temporary_player_effects, fields: ["player"] },
  clearResolution: { label: m.clear_pending_effects_and_showdown, fields: [] },
  turn: { label: m.correct_turn_and_priority, fields: ["player", "priority", "value"] },
} satisfies Record<Tool, { label: () => string; fields: readonly Field[] }>;
function isTool(value: string): value is Tool {
  return Object.hasOwn(correctionTools, value);
}
const zones = ["hand", "board", "trash", "banished", "deck", "runeDeck", "champion"] as const;
const energyPools = ["energy", "spellEnergy", "showdownEnergy", "unitEnergy"] as const;
const powerPools = ["power", "spellPower", "gearPower", "permanentPlayPower"] as const;
const powerDomains = [...domains, "universal"] as const;
export function RiftboundCorrectionPanel({
  state,
  session,
  viewerId,
}: {
  state: RiftboundClientMatchStateV1;
  session: RiftboundCorrectionSession;
  viewerId: string;
}) {
  const { cardName } = useRiftboundPresentation();
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    setExpanded(false);
  }, [session.enabled]);
  const [tool, setTool] = useState<Tool>("score"),
    [player, setPlayer] = useState(viewerId === "p2" ? "p2" : "p1");
  const [card, setCard] = useState(""),
    [host, setHost] = useState(""),
    [zone, setZone] = useState("board"),
    [position, setPosition] = useState("top");
  const [location, setLocation] = useState(`${viewerId}:base`),
    [domain, setDomain] = useState("body"),
    [pool, setPool] = useState("energy");
  const [token, setToken] = useState(tokens[0]?.id ?? ""),
    [priority, setPriority] = useState(viewerId === "p2" ? "p2" : "p1");
  const [value, setValue] = useState<number | string>(0),
    [damage, setDamage] = useState<number | string>(0),
    [buff, setBuff] = useState<number | string>(0);
  const [empowermentCount, setEmpowermentCount] = useState<number | string>(0),
    [ready, setReady] = useState(true),
    [stunned, setStunned] = useState(false),
    [hidden, setHidden] = useState(false),
    [error, setError] = useState<string | null>(null);
  const entry: { label: () => string; fields: readonly Field[] } = correctionTools[tool];
  const has = (field: Field) => entry.fields.includes(field);
  const visibleCards = Object.values(state.cards).filter((c) => {
    if (
      c.id.startsWith("battlefield:") ||
      !c.cardId ||
      c.cardId === "hidden" ||
      ["deck", "runeDeck", "chain"].includes(c.zone)
    )
      return false;
    if (c.face === "down") return c.ownerId === viewerId && !!c.hiddenAt;
    return c.zone !== "hand" || c.ownerId === viewerId;
  });
  const cards = visibleCards.filter((c) => {
    if (tool === "move") return c.zone !== "legend";
    if (tool === "resetUsage" && c.zone === "legend") return true;
    const kind = state.cardDefinitions[c.cardId]?.cardType;
    if (tool === "face")
      return kind === "unit" && !c.attachedTo && !visibleCards.some((g) => g.attachedTo === c.id);
    if (c.face === "down" || ["hand", "discard", "banished", "champion", "legend"].includes(c.zone))
      return false;
    if (tool === "attach") return kind === "gear";
    if (tool === "detach") return !!c.attachedTo;
    if (tool === "removeToken") return c.token === true;
    if (tool === "might") return kind === "unit";
    if (tool === "location") return ["unit", "gear"].includes(kind ?? "") && !c.attachedTo;
    return true;
  });
  const chosen = state.cards[card];
  const currentPlayer = session.playerValues?.[player];
  const energyPool = energyPools.find((v) => v === pool);
  const powerPool = powerPools.find((v) => v === pool);
  const powerDomain = powerDomains.find((v) => v === domain);
  const currentValue =
    tool === "score"
      ? (state.scores?.[player] ?? 0)
      : tool === "xp"
        ? (currentPlayer?.xp ?? 0)
        : tool === "energy"
          ? energyPool
            ? (currentPlayer?.[energyPool] ??
              (energyPool === "energy" ? state.runePools?.[player]?.energy : 0) ??
              0)
            : 0
          : tool === "power"
            ? powerPool && powerDomain
              ? (currentPlayer?.[powerPool]?.[powerDomain] ?? 0)
              : 0
            : undefined;
  useEffect(() => {
    setValue(
      currentValue ??
        (tool === "turn" ? state.turn.number : tool === "draw" || tool === "channel" ? 1 : 0),
    );
    setError(null);
    if (tool === "shuffle") setZone("deck");
  }, [tool, player, pool, domain]);
  useEffect(() => {
    setPool(tool === "power" ? "power" : "energy");
  }, [tool]);
  useEffect(() => {
    setDamage(chosen?.counters.damage ?? 0);
    setBuff(chosen?.buff ?? 0);
    setReady(!chosen || chosen.rotation % 180 === 0);
    setStunned(!!chosen?.counters.stunned);
    setEmpowermentCount(chosen?.counters.empowered ?? 0);
    setHidden(!!chosen?.hiddenAt);
    if (chosen)
      setLocation(
        chosen.zone === "play"
          ? "battlefield:0"
          : chosen.zone === "battlefieldTwo"
            ? "battlefield:1"
            : chosen.zone === "battlefieldThree"
              ? "battlefield:2"
              : `${cardController(chosen)}:base`,
      );
  }, [chosen]);
  const seat = (id: string): PlayerId | undefined => (id === "p1" || id === "p2" ? id : undefined);
  const allLocations: { value: Location; label: string }[] = [
    { value: "p1:base", label: viewerId === "p1" ? m.your_base() : m.opponent_base() },
    { value: "p2:base", label: viewerId === "p2" ? m.your_base() : m.opponent_base() },
    { value: "battlefield:0", label: m.battlefield_i() },
    { value: "battlefield:1", label: m.battlefield_ii() },
    ...(state.cards["battlefield:2"]
      ? [{ value: "battlefield:2" as const, label: m.battlefield_iii() }]
      : []),
  ];
  const locations = allLocations.filter(
    (l) => (tool !== "face" && tool !== "battlefield") || l.value.startsWith("battlefield:"),
  );
  useEffect(() => {
    if ((tool === "face" || tool === "battlefield") && !location.startsWith("battlefield:"))
      setLocation("battlefield:0");
  }, [tool, location]);
  const hosts = visibleCards.filter(
    (c) =>
      c.face === "up" &&
      !c.hiddenAt &&
      !["hand", "discard", "banished", "champion", "legend"].includes(c.zone) &&
      state.cardDefinitions[c.cardId]?.cardType === "unit" &&
      (!chosen || cardController(c) === cardController(chosen)),
  );
  const validNumber = (v: number | string, min = 0, max = 99): v is number =>
    typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
  const build = (): RiftboundCorrection | undefined => {
    const p = seat(player),
      destination = locations.find((l) => l.value === location)?.value;
    if (has("player") && !p && tool !== "battlefield") return;
    if (has("card") && !cards.some((c) => c.id === card)) return;
    if (
      has("value") &&
      !validNumber(
        value,
        tool === "might" ? -99 : ["draw", "channel", "turn"].includes(tool) ? 1 : 0,
        tool === "turn" ? 10000 : 99,
      )
    )
      return;
    switch (tool) {
      case "score":
      case "xp":
        if (p && typeof value === "number") return { kind: tool, player: p, value };
        break;
      case "energy": {
        const target = energyPools.find((v) => v === pool);
        if (p && target && typeof value === "number")
          return { kind: tool, player: p, pool: target, value };
        break;
      }
      case "power": {
        const target = powerPools.find((v) => v === pool),
          d = powerDomains.find((v) => v === domain);
        if (p && target && d && typeof value === "number")
          return { kind: tool, player: p, pool: target, domain: d, value };
        break;
      }
      case "clearResources":
      case "readyAll":
      case "resetPlayerUsage":
      case "clearPlayerEffects":
        if (p) return { kind: tool, player: p };
        break;
      case "card":
        if (validNumber(damage) && validNumber(buff) && validNumber(empowermentCount))
          return { kind: tool, card, damage, buff, ready, stunned, empowermentCount };
        break;
      case "might":
        if (typeof value === "number") return { kind: tool, card, value };
        break;
      case "resetUsage":
      case "detach":
      case "removeToken":
      case "clearCardEffects":
        return { kind: tool, card };
      case "location":
        if (destination) return { kind: tool, card, location: destination };
        break;
      case "move": {
        const target = zones.find((z) => z === zone);
        if (target && destination && (position === "top" || position === "bottom"))
          return { kind: tool, card, zone: target, location: destination, position };
        break;
      }
      case "draw":
      case "channel":
        if (p && typeof value === "number") return { kind: tool, player: p, value };
        break;
      case "shuffle":
        if (p && (zone === "deck" || zone === "runeDeck")) return { kind: tool, player: p, zone };
        break;
      case "control":
        if (p) return { kind: tool, card, player: p };
        break;
      case "attach":
        if (hosts.some((c) => c.id === host)) return { kind: tool, card, host };
        break;
      case "face":
        if (destination) return { kind: tool, card, hidden, location: destination };
        break;
      case "battlefield":
        if (destination && (p || player === "none"))
          return { kind: tool, location: destination, ...(p ? { player: p } : {}) };
        break;
      case "token":
        if (p && destination && tokens.some((t) => t.id === token))
          return { kind: tool, cardId: token, player: p, location: destination };
        break;
      case "clearResolution":
        return { kind: tool };
      case "turn": {
        const who = seat(priority);
        if (p && who && typeof value === "number")
          return { kind: tool, player: p, priority: who, value };
        break;
      }
    }
  };
  if (!session.enabled && !session.proposal) return null;
  if (!session.enabled) {
    if (!session.incoming)
      return (
        <RiftboundConsentControls
          label={m.board_correction()}
          waiting
          detail={m.board_correction()}
        />
      );
    return (
      <RiftboundConsentControls
        label={m.board_correction()}
        prompt={m.opponent_requests_pause()}
        icon={SlidersHorizontal}
        acceptLabel={m.accept_correction()}
        disabled={session.disabled}
        onAccept={session.accept}
        onDecline={session.decline}
      />
    );
  }
  const people = [
    { value: "p1", label: viewerId === "p1" ? m.you() : m.opponent() },
    { value: "p2", label: viewerId === "p2" ? m.you() : m.opponent() },
  ];
  const zoneLabels: Readonly<Record<string, string>> = {
    base: m.base(),
    play: m.battlefield_i(),
    battlefieldTwo: m.battlefield_ii(),
    battlefieldThree: m.battlefield_iii(),
    runes: m.runes(),
    discard: m.trash(),
    hand: m.hand(),
    champion: m.champion(),
    legend: m.legend(),
    banished: m.banishment(),
  };
  const cardOptions = (entries: typeof cards) => [
    { value: "", label: m.select_a_card() },
    ...entries.map((c) => ({
      value: c.id,
      label: `${cardName(c.cardId, state)} · ${cardController(c) === viewerId ? m.you() : m.opponent()} · ${zoneLabels[c.zone] ?? c.zone}`,
    })),
  ];
  const options = cardOptions(cards);
  const amountLabel =
    tool === "score"
      ? m.score()
      : tool === "energy"
        ? m.floating_energy()
        : tool === "xp"
          ? m.xp()
          : tool === "power"
            ? m.power()
            : tool === "turn"
              ? m.turn_number()
              : m.amount();
  return (
    <Paper
      role="region"
      aria-label={m.board_correction()}
      className="riftbound-correction-panel"
      withBorder
      shadow="md"
      p="sm"
    >
      <Stack gap="xs">
        <Group justify="space-between">
          <Text fw={700} size="sm">
            {m.board_correction_play_paused()}
          </Text>
          <Group gap="xs">
            <Button
              size="compact-xs"
              variant="subtle"
              aria-expanded={expanded}
              onClick={() => setExpanded((value) => !value)}
            >
              {expanded ? m.hide_correction_form() : m.other_corrections()}
            </Button>
            <Button size="compact-xs" disabled={session.disabled} onClick={session.exit}>
              {m.exit_correction()}
            </Button>
          </Group>
        </Group>
        {!expanded && (
          <Text size="xs" c="dimmed">
            {m.use_on_your_base_or_a_battlefield_you_control_to()}
          </Text>
        )}
        {expanded && (
          <>
            <Text size="xs" c="dimmed">
              {m.apply_agreed_corrections_then_exit_to_resume_play_edits_are()}
            </Text>
            <NativeSelect
              label={m.correction()}
              value={tool}
              onChange={(e) => {
                if (isTool(e.currentTarget.value)) setTool(e.currentTarget.value);
              }}
              data={Object.entries(correctionTools).map(([value, c]) => ({
                value,
                label: c.label(),
              }))}
            />
            {has("player") && (
              <NativeSelect
                label={m.player()}
                value={player}
                onChange={(e) => setPlayer(e.currentTarget.value)}
                data={
                  tool === "battlefield"
                    ? [...people, { value: "none", label: m.no_controller() }]
                    : people
                }
              />
            )}
            {has("priority") && (
              <NativeSelect
                label={m.priority_player()}
                value={priority}
                onChange={(e) => setPriority(e.currentTarget.value)}
                data={people}
              />
            )}
            {has("card") && (
              <NativeSelect
                label={m.card()}
                value={card}
                onChange={(e) => setCard(e.currentTarget.value)}
                data={options}
              />
            )}
            {has("host") && (
              <NativeSelect
                label={m.host_unit()}
                value={host}
                onChange={(e) => setHost(e.currentTarget.value)}
                data={cardOptions(hosts)}
              />
            )}
            {has("token") && (
              <NativeSelect
                label={m.token()}
                value={token}
                onChange={(e) => setToken(e.currentTarget.value)}
                data={tokens.map((c) => ({ value: c.id, label: c.name }))}
              />
            )}
            {has("zone") && (
              <NativeSelect
                label={m.zone()}
                value={zone}
                onChange={(e) => setZone(e.currentTarget.value)}
                data={(tool === "shuffle" ? ["deck", "runeDeck"] : [...zones]).map((z) => ({
                  value: z,
                  label:
                    {
                      hand: m.hand(),
                      board: m.board(),
                      trash: m.trash(),
                      banished: m.banishment(),
                      deck: m.main_deck(),
                      runeDeck: m.rune_deck(),
                      champion: m.champion(),
                    }[z] ?? z,
                }))}
              />
            )}
            {has("location") && (
              <NativeSelect
                label={m.destination()}
                value={location}
                onChange={(e) => setLocation(e.currentTarget.value)}
                data={locations}
              />
            )}
            {has("position") && (
              <NativeSelect
                label={m.pile_position()}
                value={position}
                onChange={(e) => setPosition(e.currentTarget.value)}
                data={["top", "bottom"]}
              />
            )}
            {has("domain") && (
              <NativeSelect
                label={m.domain()}
                value={domain}
                onChange={(e) => setDomain(e.currentTarget.value)}
                data={[...powerDomains]}
              />
            )}
            {has("pool") && (
              <NativeSelect
                label={m.resource_pool()}
                value={pool}
                onChange={(e) => setPool(e.currentTarget.value)}
                data={(tool === "energy" ? energyPools : powerPools).map((value) => ({
                  value,
                  label: {
                    energy: m.unrestricted_energy(),
                    spellEnergy: m.spells_only(),
                    showdownEnergy: m.showdown_only(),
                    unitEnergy: m.units_only(),
                    power: m.unrestricted_power(),
                    spellPower: m.spells_only(),
                    gearPower: m.gear_plays_and_abilities(),
                    permanentPlayPower: m.unit_and_gear_plays(),
                  }[value],
                }))}
              />
            )}
            {currentValue !== undefined && (
              <Text size="xs">
                {m.current_value()} {currentValue}
              </Text>
            )}
            {has("value") && (
              <NumberInput
                label={amountLabel}
                min={tool === "might" ? -99 : 0}
                max={tool === "turn" ? 10000 : 99}
                allowDecimal={false}
                value={value}
                onChange={setValue}
              />
            )}
            {has("status") && (
              <>
                <Group grow>
                  <NumberInput
                    label={m.damage_label()}
                    min={0}
                    max={99}
                    allowDecimal={false}
                    value={damage}
                    onChange={setDamage}
                  />
                  <NumberInput
                    label={m.buffs()}
                    min={0}
                    max={99}
                    allowDecimal={false}
                    value={buff}
                    onChange={setBuff}
                  />
                </Group>
                <NumberInput
                  label={m.empowerments()}
                  min={0}
                  max={99}
                  allowDecimal={false}
                  value={empowermentCount}
                  onChange={setEmpowermentCount}
                />
                <Checkbox
                  label={m.ready()}
                  checked={ready}
                  onChange={(e) => setReady(e.currentTarget.checked)}
                />
                <Checkbox
                  label={m.stunned()}
                  checked={stunned}
                  onChange={(e) => setStunned(e.currentTarget.checked)}
                />
              </>
            )}
            {has("hidden") && (
              <Checkbox
                label={m.face_down()}
                checked={hidden}
                onChange={(e) => setHidden(e.currentTarget.checked)}
              />
            )}
            {tool === "clearResolution" && (
              <Text size="xs">
                {m.this_clears_pending_choices_effects_and_combat_and_puts_chain()}
              </Text>
            )}
            {error && (
              <Text role="alert" c="red" size="xs">
                {error}
              </Text>
            )}
            <Button
              size="xs"
              loading={session.pending}
              disabled={session.disabled || !build()}
              onClick={() => {
                const command = build();
                if (command)
                  setError(
                    session.execute(command)
                      ? null
                      : m.the_correction_was_not_sent_check_the_current_board_and(),
                  );
              }}
            >
              {m.apply_correction()}
            </Button>
          </>
        )}
      </Stack>
    </Paper>
  );
}
