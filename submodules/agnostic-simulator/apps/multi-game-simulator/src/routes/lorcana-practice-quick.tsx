import { useEffect, useRef, useState } from "react";
import { SimulatorRouteStatus } from "@tcg/simulator-ui";
import { authClient } from "../lib/auth-client";
import { Button, Stack, Text } from "@mantine/core";
import { useLoaderData, type LoaderFunctionArgs } from "react-router";
import { platformAuthSessionContext } from "../../server/context";

export async function loader({ request, context }: LoaderFunctionArgs) {
  const { launchQuickPractice } = await import("../games/lorcana/quick-practice.server");
  return launchQuickPractice(request, context.get(platformAuthSessionContext).status === "ready");
}
async function ensureGuestSession() {
  const session = await authClient.getSession();
  if (session.error) return false;
  if (session.data?.user) return true;
  const guest = await authClient.signIn.anonymous();
  return !guest.error && Boolean(guest.data?.user);
}

export default function QuickPracticeLaunch() {
  const data = useLoaderData<typeof loader>();
  const pending = useRef<Promise<boolean> | null>(null);
  const [failedLaunch, setFailedLaunch] = useState<string>();
  useEffect(() => {
    if (!data.guestLaunch) return;
    let active = true;
    pending.current ??= (
      navigator.locks
        ? navigator.locks.request("lorcana-quick-practice-session", ensureGuestSession)
        : ensureGuestSession()
    ).catch(() => false);
    pending.current
      .then((ready) => {
        if (active) window.location.replace(ready ? data.guestLaunch : data.fallback);
      })
      .catch(() => {
        if (active) setFailedLaunch(data.guestLaunch);
      });
    return () => {
      active = false;
    };
  }, [data.guestLaunch, data.fallback]);
  if (data.guestLaunch && failedLaunch !== data.guestLaunch)
    return <SimulatorRouteStatus title="Opening guest practice" />;
  return (
    <Stack component="main" p="xl">
      <Text role="alert">{data.error ?? "Could not open guest practice."}</Text>
      <Button component="a" href="/lorcana/simulator/practice">
        Choose decks
      </Button>
    </Stack>
  );
}
