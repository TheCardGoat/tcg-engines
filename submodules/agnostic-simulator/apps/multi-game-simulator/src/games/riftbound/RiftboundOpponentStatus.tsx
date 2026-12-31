import { Layers } from "lucide-react";
import { m } from "../../i18n/messages";
import "./match-prompts.css";

export function RiftboundOpponentStatus({ detail }: { detail?: string }) {
  return (
    <div className="riftbound-opponent-status" data-waiting role="status">
      <span className="riftbound-opponent-signal" aria-hidden="true">
        <Layers size={19} />
      </span>
      <div>
        <strong>{m.waiting_for_your_opponent()}</strong>
        {detail && <small>{detail}</small>}
      </div>
    </div>
  );
}
