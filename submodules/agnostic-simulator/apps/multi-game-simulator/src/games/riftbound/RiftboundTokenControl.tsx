import { Button, NativeSelect, Popover, Stack, Text } from "@mantine/core";
import { useEffect, useState } from "react";
import type { Location } from "@tcg/riftbound-engine";
import type { RiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import type { RiftboundCorrectionSession } from "./RiftboundCorrection";
import { canAddCorrectionToken, riftboundCorrectionTokens } from "./correction-tokens";

export function RiftboundTokenControl({
  state,
  viewerId,
  location,
  label,
  correction,
}: {
  state: RiftboundClientMatchStateV1;
  viewerId: string;
  location: Location;
  label: string;
  correction: RiftboundCorrectionSession;
}) {
  const [opened, setOpened] = useState(false);
  const [token, setToken] = useState(riftboundCorrectionTokens[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const available = correction.enabled && canAddCorrectionToken(state, viewerId, location);
  useEffect(() => {
    if (!available) setOpened(false);
  }, [available]);
  if (!available || (viewerId !== "p1" && viewerId !== "p2")) return null;
  return (
    <Popover
      opened={opened}
      onChange={setOpened}
      position="bottom-end"
      width={260}
      withArrow
      withinPortal
      returnFocus
      trapFocus
    >
      <Popover.Target>
        <button
          type="button"
          className="riftbound-add-token"
          aria-label={`Add token to ${label}`}
          aria-expanded={opened}
          aria-haspopup="dialog"
          onKeyDown={(event) => {
            if (event.key === "Escape" && opened) {
              event.stopPropagation();
              setOpened(false);
            }
          }}
          disabled={correction.disabled}
          onPointerDown={(event) => event.stopPropagation()}
          onContextMenu={(event) => {
            event.preventDefault();
            event.stopPropagation();
          }}
          onClick={(event) => {
            event.stopPropagation();
            setError(null);
            setOpened((value) => !value);
          }}
        >
          <span aria-hidden="true">+</span>
        </button>
      </Popover.Target>
      <Popover.Dropdown
        className="riftbound-token-picker"
        role="dialog"
        aria-label={`Add token to ${label}`}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
            setOpened(false);
          }
        }}
      >
        <Stack gap="xs">
          <Text fw={700} size="sm">
            Add token · {label}
          </Text>
          <NativeSelect
            label="Token"
            value={token}
            onChange={(event) => setToken(event.currentTarget.value)}
            data={riftboundCorrectionTokens.map((card) => ({ value: card.id, label: card.name }))}
          />
          {error && (
            <Text size="xs" c="red" role="alert">
              {error}
            </Text>
          )}
          <Button
            size="xs"
            loading={correction.pending}
            disabled={
              correction.disabled || !riftboundCorrectionTokens.some((card) => card.id === token)
            }
            onClick={() => {
              if (
                !correction.enabled ||
                correction.disabled ||
                !canAddCorrectionToken(state, viewerId, location)
              )
                return;
              if (correction.execute({ kind: "token", cardId: token, player: viewerId, location }))
                setOpened(false);
              else setError("The token was not sent. Check the connection and try again.");
            }}
          >
            Create token
          </Button>
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}
