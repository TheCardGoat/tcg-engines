import { useEffect, useState } from "react";
import { Button, Group, Paper, Stack, Text } from "@mantine/core";
import { z } from "zod";
import type { GameSlug } from "@tcg/simulator-contract";
import { acquireRootGatewayHandle } from "../../lib/gateway/root-socket";
import { matchReturnUrl } from "../../routes/match-return-url";
import { apiUrl } from "../../runtime/gameRuntimeApi";

const inboxSchema = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      round: z.number(),
      kind: z.enum([
        "round_ready",
        "round_closed",
        "completed",
        "result_corrected",
        "deadline_reached",
        "schedule_changed",
      ]),
      href: z.string().regex(/^\/[a-z0-9-]+\/matchmaking\/tournaments\/[a-zA-Z0-9_-]+$/),
    }),
  ),
});
type Notice = z.infer<typeof inboxSchema>["data"][number];
const messages = {
  round_ready: "Your next round is ready.",
  round_closed: "Round completed.",
  completed: "Tournament completed.",
  deadline_reached: "The round deadline has passed. Unresolved tables need organizer review.",
  schedule_changed: "The league calendar was updated. Check the new deadline.",
  result_corrected: "A result was corrected.",
};

/** Shares the live match socket. The durable inbox also recovers missed notices. */
export function CompetitionAnnouncements({
  gameSlug,
  userId,
}: {
  gameSlug: GameSlug;
  userId: string;
}) {
  const [notices, setNotices] = useState<Notice[]>([]);
  useEffect(() => {
    let active = true;
    let loading = false;
    setNotices([]);
    const refresh = async () => {
      if (loading) return;
      loading = true;
      try {
        const response = await fetch(apiUrl("platform", "/competitions/notifications"), {
          credentials: "include",
        });
        if (!response.ok) return;
        const parsed = inboxSchema.safeParse(await response.json());
        if (active && parsed.success) setNotices(parsed.data.data);
      } catch {
        /* Retry on reconnect or the next inbox poll. */
      } finally {
        loading = false;
      }
    };
    const handle = acquireRootGatewayHandle(gameSlug);
    const stopNotice = handle.on("tournament_update", () => void refresh());
    const stopConnect = handle.onAuthenticated(() => void refresh());
    void refresh();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 30_000);
    return () => {
      active = false;
      clearInterval(timer);
      stopNotice();
      stopConnect();
      handle.release();
    };
  }, [gameSlug, userId]);
  async function dismiss(id: string) {
    try {
      const response = await fetch(
        apiUrl("platform", `/competitions/notifications/${encodeURIComponent(id)}/read`),
        { method: "POST", credentials: "include" },
      );
      if (response.ok) setNotices((current) => current.filter((n) => n.id !== id));
    } catch {
      /* Leave the notice available to retry. */
    }
  }
  if (!notices.length) return null;
  return (
    <Stack
      component="aside"
      aria-label="Tournament announcements"
      aria-live="polite"
      gap="xs"
      style={{
        position: "fixed",
        right: 16,
        top: 72,
        zIndex: 1000,
        width: 340,
        maxWidth: "calc(100vw - 32px)",
        maxHeight: "60vh",
        overflow: "auto",
      }}
    >
      {notices.slice(-3).map((notice) => (
        <Paper key={notice.id} withBorder p="md" shadow="md">
          <Text fw={700}>{notice.name}</Text>
          <Text size="sm">
            {messages[notice.kind]} Round {notice.round}
          </Text>
          <Group mt="sm">
            <Button
              component="a"
              href={new URL(
                notice.href,
                new URL(matchReturnUrl(gameSlug, window.location.search), window.location.origin),
              ).toString()}
              size="xs"
              onClick={() => void dismiss(notice.id)}
            >
              View tournament
            </Button>
            <Button variant="subtle" size="xs" onClick={() => void dismiss(notice.id)}>
              Dismiss
            </Button>
          </Group>
        </Paper>
      ))}
    </Stack>
  );
}
