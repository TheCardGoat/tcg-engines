import { IconUser } from "@tabler/icons-react";

export function RiftboundUnitGlyph() {
  return <IconUser size={14} stroke={2} aria-hidden="true" />;
}

/** The same unit glyph used in battlefield totals. The containing control supplies its label. */
export function RiftboundUnitCount({ count }: { count: number }) {
  return (
    <span className="riftbound-unit-count" aria-hidden="true">
      <RiftboundUnitGlyph />
      {count}
    </span>
  );
}
