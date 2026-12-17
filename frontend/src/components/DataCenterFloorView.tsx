import { useState, type CSSProperties, type PointerEvent } from "react";
import { useNavigate } from "react-router-dom";

import { FloorRack } from "../api/types";

const CELL_SIZE = 200; //grid spacing between racks
const RACK_WIDTH = 150; //rack tile width
const RACK_DEPTH = 110; //rack tile depth
const FLOOR_PADDING = 36;
const SNAP_STEP = 0.1;
const KEY_MOVES: Record<string, [number, number]> = {
  ArrowLeft: [-SNAP_STEP, 0],
  ArrowRight: [SNAP_STEP, 0],
  ArrowUp: [0, -SNAP_STEP],
  ArrowDown: [0, SNAP_STEP],
};
const snap = (value: number) => Math.max(0, Math.round(value * 10) / 10);

export default function DataCenterFloorView({ racks, originalRacks = racks, onMove, disabled = false }: { racks: FloorRack[]; originalRacks?: FloorRack[]; onMove?: (id: string, x: number, y: number) => void; disabled?: boolean }) {
  const navigate = useNavigate();

  const [drag, setDrag] = useState<{ id: string; startX: number; startY: number; x: number; y: number } | null>(null);
  function point(event: PointerEvent<SVGGElement>) {
    const svg = event.currentTarget.ownerSVGElement!;
    const matrix = svg.getScreenCTM();
    return matrix ? new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse()) : new DOMPoint();
  }
  const layout = [...originalRacks, ...racks];
  const width = Math.max(260, ...layout.map(rack => rack.pos_x * CELL_SIZE + RACK_WIDTH)) + 2 * FLOOR_PADDING;
  const height = Math.max(180, ...layout.map(rack => rack.pos_y * CELL_SIZE + RACK_DEPTH)) + 2 * FLOOR_PADDING;
  const canvasStyle = {
    "--hall-plan-width": `min(100cqw, max(220px, calc(64dvh * ${width / height})))`,
    "--hall-grid-step": `calc(var(--hall-plan-width) * ${CELL_SIZE * SNAP_STEP / width})`,
    "--hall-grid-x": `calc(50% - var(--hall-plan-width) * ${0.5 - FLOOR_PADDING / width} + var(--hall-grid-step) / 2)`,
    "--hall-grid-y": `calc(var(--hall-canvas-padding) + var(--hall-plan-width) * ${FLOOR_PADDING / width})`,
  } as CSSProperties;

  return (
    <div className="hall-floor-canvas" data-editing={!!onMove} style={canvasStyle}>
      <svg
        aria-label="Hall floor plan"
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={{ touchAction: onMove ? "none" : undefined }}
      >
        {racks.map((rack) => {
          const x = drag?.id === rack.id ? drag.x : rack.pos_x;
          const y = drag?.id === rack.id ? drag.y : rack.pos_y;
          return (
            <g
              key={rack.id}
              className="hall-rack"
              transform={`translate(${x * CELL_SIZE + FLOOR_PADDING}, ${y * CELL_SIZE + FLOOR_PADDING})`}
              role="button"
              tabIndex={disabled ? -1 : 0}
              aria-label={onMove ? `${rack.name}, column ${x}, row ${y}. Use arrow keys to move.` : `Open ${rack.name}`}
              onClick={() => { if (!onMove) navigate(`/rack/${rack.id}`); }}
              onKeyDown={event => {
                if (!onMove) { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); navigate(`/rack/${rack.id}`); } return; }
                if (disabled) return;
                const move = KEY_MOVES[event.key];
                if (!move) return;
                event.preventDefault();
                const [dx, dy] = move;
                onMove(rack.id, snap(x + dx), snap(y + dy));
              }}
              onPointerDown={event => {
                if (!onMove || disabled || event.button !== 0) return;
                event.preventDefault(); event.currentTarget.focus(); event.currentTarget.setPointerCapture(event.pointerId);
                const p = point(event); setDrag({ id: rack.id, startX: p.x - rack.pos_x * CELL_SIZE, startY: p.y - rack.pos_y * CELL_SIZE, x, y });
              }}
              onPointerMove={event => {
                if (!drag || drag.id !== rack.id) return;
                const p = point(event);
                setDrag({ ...drag, x: snap((p.x - drag.startX) / CELL_SIZE), y: snap((p.y - drag.startY) / CELL_SIZE) });
              }}
              onPointerUp={() => { if (drag && onMove) onMove(rack.id, drag.x, drag.y); setDrag(null); }}
              onPointerCancel={() => setDrag(null)}
              style={{ cursor: onMove ? (drag?.id === rack.id ? "grabbing" : "grab") : "pointer", userSelect: "none" }}
            >
              <title>{rack.name} · {rack.u_height}U</title>
              <rect className="hall-rack-footprint" width={RACK_WIDTH} height={RACK_DEPTH} rx={4} />
              <svg width={RACK_WIDTH} height={RACK_DEPTH} overflow="hidden" aria-hidden="true">
                <text x={RACK_WIDTH / 2} y={RACK_DEPTH / 2 - 3} textAnchor="middle" fill="var(--equipment-label)" fontSize={16} fontWeight={500}>
                  {rack.name}
                </text>
                <text x={RACK_WIDTH / 2} y={RACK_DEPTH / 2 + 15} textAnchor="middle" fill="var(--equipment-secondary-label)" fontSize={12}>
                  {rack.u_height}U
                </text>
              </svg>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
