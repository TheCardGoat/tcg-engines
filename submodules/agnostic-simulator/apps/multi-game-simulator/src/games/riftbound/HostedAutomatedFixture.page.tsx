import { useState } from "react";
import { Alert, Stack } from "@mantine/core";
import {
  EngineInteractionView,
  validateInteractionSubmission,
  type InteractionSubmission,
} from "@tcg/protocol";
import { InteractionDraftProvider } from "@tcg/simulator-ui";
import { riftboundAutomatedViewerSchema } from "@tcg/riftbound-server-adapter/automated-view-contract";
import fixture from "./fixtures/hosted-automated.json";
import { projectRiftboundHosted } from "./hosted-projection";
import { RiftboundTabletop } from "./RiftboundTabletop";
import { RiftboundPrioritySettings } from "./RiftboundPrioritySettings";
import type { PriorityPreferences } from "@tcg/riftbound-engine";
import { HostedDecisionControls } from "./HostedAutomatedMatch.page";

/** Static server-produced view. Exercises presentation/transport shape without creating a second engine. */
export function RiftboundHostedAutomatedFixturePage() {
  const state = riftboundAutomatedViewerSchema.parse(fixture.view);
  const interaction = EngineInteractionView.parse(fixture.interaction);
  const [preferences, setPreferences] = useState<PriorityPreferences>({
    mode: "auto",
    holdNext: false,
    skipResourceOnly: true,
  });
  const [submission, setSubmission] = useState<InteractionSubmission>();
  const viewer = state.actorIdsByPlayer.p1 === fixture.actorId ? "p1" : "p2";
  const board = projectRiftboundHosted(state, viewer);
  const submit = (value: InteractionSubmission) => {
    setSubmission(value);
    return true;
  };
  return (
    <RiftboundTabletop
      state={board}
      viewerId={viewer}
      readOnly
      defaultSidebarOpen={false}
      sessionKey="hosted-automated-fixture"
      sidebarExtra={
        <Alert title="Hosted UI fixture">Static server view. Actions do not change a match.</Alert>
      }
      gameSettings={
        <RiftboundPrioritySettings
          preferences={preferences}
          onChange={({ type: _type, ...changes }) =>
            setPreferences((previous) => ({ ...previous, ...changes }))
          }
        />
      }
      boardControls={
        <section
          className="riftbound-hosted-dock riftbound-decision-corner"
          aria-label="Match controls"
        >
          <div className="riftbound-hosted-context" role="status">
            <strong>{submission ? "Opening hand confirmed" : "Your decision"}</strong>
            <span>Opening hand</span>
          </div>
          <Stack>
            <InteractionDraftProvider
              view={interaction}
              onSubmit={submit}
              deferInitialSubmission={() => true}
              onPreview={async (request) => {
                const action = interaction.actions.find((action) => action.id === request.actionId);
                if (!action)
                  return {
                    status: "unavailable",
                    stateVersion: interaction.stateVersion,
                    message: "Unknown fixture action",
                  };
                const valid = validateInteractionSubmission(interaction, {
                  protocolVersion: 2,
                  stateVersion: request.stateVersion,
                  actionId: action.id,
                  requestId: action.requestId,
                  values: request.values,
                }).ok;
                return {
                  status: valid ? "ready" : "incomplete",
                  stateVersion: interaction.stateVersion,
                  action,
                  values: request.values,
                  ignoredInputIds: [],
                };
              }}
            >
              {!submission && (
                <HostedDecisionControls
                  openingBoard={board}
                  view={interaction}
                  actorId={fixture.actorId}
                  disabled={Boolean(submission)}
                  submit={submit}
                />
              )}
            </InteractionDraftProvider>
          </Stack>
        </section>
      }
    />
  );
}
