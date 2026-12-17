import type { ReactNode } from "react";
import type { SystemElevation, RackElevation as RackElevationData } from "../api/types";
import { POWER_STATUS } from "./statusTokens";

const UNIT_HEIGHT = 18;
const CABINET_WIDTH = 344;
const RULER_WIDTH = 42;
const FRAME_EDGE = 6;
const RAIL_WIDTH = 10;
const FACE_INSET = FRAME_EDGE + RAIL_WIDTH + 2;
const TOP = 6;
const RIGHT_MARGIN = 6;
const SVG_WIDTH = RULER_WIDTH + CABINET_WIDTH + RIGHT_MARGIN;
const FACE_X = RULER_WIDTH + FACE_INSET;
const FACE_WIDTH = CABINET_WIDTH - 2 * FACE_INSET;

export default function RackElevation({
  rack,
  selectedSystemId,
  onSelectSystem,
  zoom = 1,
  zoomControls,
}: {
  rack: RackElevationData;
  selectedSystemId: string | null;
  onSelectSystem: (system: SystemElevation) => void;
  zoom?: number;
  zoomControls: ReactNode;
}) {
  const cabinetHeight = rack.u_height * UNIT_HEIGHT;
  const svgHeight = cabinetHeight + 2 * TOP;
  const systems = [...rack.systems].sort((a, b) => b.u_position - a.u_position);
  const selected = systems.find(system => system.id === selectedSystemId);
  const selectedTop = selected ? selected.u_position + selected.u_height - 1 : 0;
  const units = Array.from({ length: rack.u_height }, (_, index) => rack.u_height - index);
  const yFor = (unit: number) => TOP + (rack.u_height - unit) * UNIT_HEIGHT;
  const occupied = new Set<number>();
  for (const system of systems) {
    for (let unit = system.u_position; unit < system.u_position + system.u_height; unit++) {
      occupied.add(unit);
    }
  }
  const gaps: { top: number; bottom: number }[] = [];
  for (const unit of units) {
    if (occupied.has(unit)) continue;
    const previous = gaps[gaps.length - 1];
    if (previous?.bottom === unit + 1) previous.bottom = unit;
    else gaps.push({ top: unit, bottom: unit });
  }

  return (
    <div style={{ width: `calc(${zoom} * min(${SVG_WIDTH}px, 100cqw, var(--rack-fit-height) * ${SVG_WIDTH / svgHeight}))`, marginInline: "auto" }}>
      <div className="rack-zoom" role="group" aria-label="Rack zoom" style={{
        paddingInlineStart: `${RULER_WIDTH / SVG_WIDTH * 100}%`,
        paddingInlineEnd: `${RIGHT_MARGIN / SVG_WIDTH * 100}%`,
      }}>
        {zoomControls}
      </div>
      <svg
        className="rack-elevation"
        aria-label={`${rack.name}: ${rack.u_height}U, ${occupied.size} occupied, ${rack.u_height - occupied.size} free`}
        width={SVG_WIDTH}
        height={svgHeight}
        viewBox={`0 0 ${SVG_WIDTH} ${svgHeight}`}
        style={{ display: "block", width: "100%", height: "auto" }}
      >
        <rect x={RULER_WIDTH} y={TOP} width={CABINET_WIDTH} height={cabinetHeight} rx={4} fill="#2b333e" />
        <rect x={RULER_WIDTH + FRAME_EDGE} y={TOP} width={CABINET_WIDTH - 2 * FRAME_EDGE} height={cabinetHeight} fill="#161d26" />
        {[RULER_WIDTH + FRAME_EDGE, RULER_WIDTH + CABINET_WIDTH - FRAME_EDGE - RAIL_WIDTH].map(x => (
          <rect key={x} x={x} y={TOP} width={RAIL_WIDTH} height={cabinetHeight} fill="#3b4755" />
        ))}
        {units.map(unit => {
          const y = yFor(unit);
          const marked = !!selected && unit >= selected.u_position && unit <= selectedTop;
          const numbered = unit === rack.u_height || unit === 1 || (unit % 5 === 0 && rack.u_height - unit > 1);
          const label = numbered || unit === selected?.u_position || unit === selectedTop;
          const center = y + UNIT_HEIGHT / 2;
          return (
            <g key={unit}>
              {marked && <rect x={3} y={y + 1} width={RULER_WIDTH - 7} height={UNIT_HEIGHT - 2} rx={2} fill="var(--rack-ruler-selected)" />}
              <path d={`M ${RULER_WIDTH + 8} ${center} h 5 M ${RULER_WIDTH + CABINET_WIDTH - 13} ${center} h 5`} stroke={marked ? "#8fc5fa" : "#6b7786"} />
              <path d={`M ${RULER_WIDTH - (numbered || marked ? 9 : 5)} ${center} H ${RULER_WIDTH - 2}`} stroke={marked ? "var(--accent)" : "var(--text-muted)"} opacity={numbered || marked ? 1 : 0.55} />
              {label && <text x={RULER_WIDTH - 12} y={center} dominantBaseline="central" textAnchor="end" fontSize={10} fill={marked ? "var(--text-primary)" : "var(--text-muted)"}>{unit}</text>}
            </g>
          );
        })}
        {gaps.map(({ top, bottom }) => {
          const count = top - bottom + 1;
          return (
            <g key={top} aria-label={`U${bottom}${top === bottom ? "" : `–U${top}`}: ${count}U free`}>
              <title>U{bottom}{top === bottom ? "" : `–U${top}`} · {count}U free</title>
              <rect x={FACE_X} y={yFor(top)} width={FACE_WIDTH} height={count * UNIT_HEIGHT} fill="transparent" />
              {count >= 3 && <text x={FACE_X + FACE_WIDTH / 2} y={yFor(top) + count * UNIT_HEIGHT / 2} dominantBaseline="central" textAnchor="middle" fontSize={12} fill="#a1afbf">{count}U free</text>}
            </g>
          );
        })}
        {systems.map(system => {
          const top = system.u_position + system.u_height - 1;
          const position = top === system.u_position ? `U${top}` : `U${system.u_position}–U${top}`;
          const y = yFor(top);
          const height = system.u_height * UNIT_HEIGHT;
          const isSelected = system.id === selectedSystemId;
          const status = POWER_STATUS[system.power_state];

          return (
            <g key={system.id} className="rack-device" role="button" tabIndex={0}
              aria-label={`${system.name}, ${position}, ${system.power_state}`} aria-pressed={isSelected}
              onClick={() => onSelectSystem(system)}
              onKeyDown={event => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onSelectSystem(system);
                }
              }}>
              <title>{system.name} · {position} · {system.power_state}</title>
              <rect className="rack-faceplate" x={FACE_X} y={y + 0.75} width={FACE_WIDTH} height={height - 1.5} rx={1.5} />
              {isSelected && <rect x={FACE_X} y={y + 0.75} width={3} height={height - 1.5} fill="#8fc5fa" />}
              <svg x={FACE_X + 10} y={y} width={FACE_WIDTH - 32} height={height} overflow="hidden">
                <text y={height / 2} dominantBaseline="central" fontSize={12} fontWeight={500} fill="#f1f5f9">{system.name}</text>
              </svg>
              <circle cx={FACE_X + FACE_WIDTH - 12} cy={y + height / 2} r={3}
                fill={system.power_state === "off" ? "none" : status.color}
                stroke={system.power_state === "off" ? "#9daab9" : "none"} />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
