import { Redo2, RotateCcw, Undo2 } from "lucide-react";
import { m } from "../../i18n/messages";
import { RiftboundConsentControls } from "./RiftboundConsentControls";

export const recoveryChoices = {
  last_move: { action: m.undo_last_move, prompt: m.opponent_requests_takeback, icon: Undo2 },
  turn_start: { action: m.undo_turn, prompt: m.opponent_requests_turn_restart, icon: RotateCcw },
  forward: { action: m.restore_move, prompt: m.opponent_requests_restore, icon: Redo2 },
} as const;

export function RiftboundRecoveryPrompt({
  senderId,
  viewerId,
  scope,
  onRespond,
}: {
  senderId: string;
  viewerId: string;
  scope: keyof typeof recoveryChoices;
  onRespond: (response: "approve" | "decline" | "cancel") => void;
}) {
  const choice = recoveryChoices[scope];
  if (senderId === viewerId)
    return (
      <RiftboundConsentControls
        label={m.recovery_consent()}
        waiting
        detail={choice.action()}
        onCancel={() => onRespond("cancel")}
      />
    );
  return (
    <RiftboundConsentControls
      label={m.recovery_consent()}
      prompt={choice.prompt()}
      icon={choice.icon}
      acceptLabel={choice.action()}
      onAccept={() => onRespond("approve")}
      onDecline={() => onRespond("decline")}
    />
  );
}
