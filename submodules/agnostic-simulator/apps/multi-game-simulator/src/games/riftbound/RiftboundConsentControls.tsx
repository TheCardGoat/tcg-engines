import type { LucideIcon } from "lucide-react";
import { m } from "../../i18n/messages";
import { RiftboundOpponentStatus } from "./RiftboundOpponentStatus";
import { RiftboundPrimaryButton } from "./RiftboundPrimaryButton";

type ConsentState =
  | { waiting: true; detail: string; onCancel?: () => void }
  | {
      waiting?: false;
      prompt: string;
      icon: LucideIcon;
      acceptLabel: string;
      disabled?: boolean;
      onAccept?: () => void;
      onDecline?: () => void;
    };

export function RiftboundConsentControls(props: ConsentState & { label: string }) {
  return (
    <section className="riftbound-decision-corner riftbound-consent" aria-label={props.label}>
      {props.waiting ? (
        <>
          <RiftboundOpponentStatus detail={props.detail} />
          {props.onCancel && (
            <button type="button" className="riftbound-consent-secondary" onClick={props.onCancel}>
              {m.cancel_request()}
            </button>
          )}
        </>
      ) : (
        <>
          <p className="riftbound-consent-caption" role="status">
            {props.prompt}
          </p>
          <div className="riftbound-consent-actions">
            <button
              type="button"
              className="riftbound-consent-secondary"
              disabled={props.disabled || !props.onDecline}
              onClick={props.onDecline}
            >
              {m.keep_playing()}
            </button>
            <RiftboundPrimaryButton
              disabled={props.disabled || !props.onAccept}
              onClick={props.onAccept}
            >
              <props.icon size={18} aria-hidden="true" />
              {props.acceptLabel}
            </RiftboundPrimaryButton>
          </div>
        </>
      )}
    </section>
  );
}
