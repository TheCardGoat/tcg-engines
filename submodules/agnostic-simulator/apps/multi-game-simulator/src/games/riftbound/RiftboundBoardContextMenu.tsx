import { Menu } from "@mantine/core";
import { CARD_PRESENTATION_LAYERS } from "@tcg/simulator-ui";
export interface RiftboundBoardMenuAction {
  id: string;
  label: string;
  disabled?: boolean;
  run: () => void;
}
/** Leave interactive controls and their own context menus untouched. */
export function isRiftboundBoardMenuTarget(target: EventTarget | null) {
  return (
    target instanceof Element &&
    !target.closest(
      ".riftbound-correction-panel, button, a, input, select, textarea, [contenteditable], [data-riftbound-card], [role='button'], [role='dialog'], [role='menu'], [role='toolbar']",
    )
  );
}
export function RiftboundBoardContextMenu({
  point,
  actions,
  close,
}: {
  point: { x: number; y: number };
  actions: readonly RiftboundBoardMenuAction[];
  close: () => void;
}) {
  return (
    <Menu
      opened
      onChange={(opened) => {
        if (!opened) close();
      }}
      withinPortal
      position="bottom-start"
      offset={0}
      width={224}
      zIndex={CARD_PRESENTATION_LAYERS.focus}
      middlewares={{ flip: true, shift: { padding: 8 } }}
    >
      <Menu.Target>
        <span
          aria-hidden
          style={{
            position: "fixed",
            left: point.x,
            top: point.y,
            width: 1,
            height: 1,
            pointerEvents: "none",
          }}
        />
      </Menu.Target>
      <Menu.Dropdown aria-label="Board actions" onContextMenu={(event) => event.preventDefault()}>
        <Menu.Label>Board actions</Menu.Label>
        {actions.map((action) => (
          <Menu.Item
            key={action.id}
            disabled={action.disabled}
            onClick={() => {
              close();
              action.run();
            }}
          >
            {action.label}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
}
