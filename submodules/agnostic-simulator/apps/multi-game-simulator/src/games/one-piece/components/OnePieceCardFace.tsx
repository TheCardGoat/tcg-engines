import { CardFace, type SimulatorEntityVisualProps } from "@tcg/simulator-ui";

export function OnePieceCardFace({
  entity,
  density,
  className,
  faceProps,
  embedded,
}: SimulatorEntityVisualProps & { embedded?: boolean }) {
  const face = (
    <CardFace
      as="div"
      embedded={embedded}
      entity={entity}
      density={density}
      fullImageChrome="edge-to-edge"
      {...faceProps}
    />
  );
  return className ? <div className={className}>{face}</div> : face;
}
