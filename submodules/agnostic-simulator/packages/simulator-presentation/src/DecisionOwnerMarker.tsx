import "./decision-owner-marker.css";

/** A static rim and pointer; games supply decision ownership, independently of turn ownership. */
export function DecisionOwnerMarker({
  active,
  label,
  placement = "above",
}: {
  active: boolean;
  label: string;
  placement?: "above" | "below";
}) {
  return active ? (
    <span
      className="tcg-decision-owner-marker"
      data-placement={placement}
      role="img"
      aria-label={label}
    />
  ) : null;
}
