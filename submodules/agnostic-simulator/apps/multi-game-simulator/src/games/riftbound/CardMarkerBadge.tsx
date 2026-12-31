import { useId } from "react";
import { markerArt, MARKER_NUMBER_FONT } from "./card-marker-art";
import type { TabletopMarker } from "./card-markers";

export function CardMarkerBadge({ marker }: { marker: TabletopMarker }) {
  const id = useId().replace(/:/g, "");
  const art = markerArt(marker);
  const paint = (value?: string) =>
    value?.startsWith("@") ? `url(#${id}-${value.slice(1)})` : value;
  const { glyph, number } = art;
  return (
    <svg
      className="riftbound-marker-badge"
      viewBox={`0 0 ${art.width} ${art.height}`}
      aria-hidden="true"
    >
      <defs>
        {art.gradients.map((gradient) => (
          <linearGradient
            key={gradient.id}
            id={`${id}-${gradient.id}`}
            gradientUnits="userSpaceOnUse"
            x1={gradient.x1}
            y1={gradient.y1}
            x2={gradient.x2}
            y2={gradient.y2}
          >
            {gradient.stops.map(([offset, color]) => (
              <stop key={offset} offset={offset} stopColor={color} />
            ))}
          </linearGradient>
        ))}
      </defs>
      {art.paths.map((path, index) => (
        <path
          key={index}
          d={path.d}
          fill={paint(path.fill) ?? "none"}
          stroke={paint(path.stroke)}
          strokeWidth={path.width}
          strokeLinejoin="round"
          transform={path.translateY ? `translate(0 ${path.translateY})` : undefined}
        />
      ))}
      <g
        transform={`translate(${glyph.x} ${glyph.y}) scale(${glyph.size / 24})`}
        fill={glyph.filled ? "#f5e6bf" : "none"}
        fillRule="evenodd"
        stroke={glyph.filled ? "none" : "#f5e6bf"}
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {glyph.paths.map((d, index) => (
          <path key={index} d={d} />
        ))}
      </g>
      {number && (
        <text
          x={number.x}
          y={number.y}
          textAnchor="middle"
          fill="#fff5dc"
          stroke="#100b10"
          strokeWidth="4"
          paintOrder="stroke"
          fontFamily={MARKER_NUMBER_FONT}
          fontWeight="700"
          fontSize={number.size}
        >
          {number.value}
        </text>
      )}
    </svg>
  );
}
