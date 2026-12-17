import { AdminOnly, usePermissions } from "../AuthContext";
import { useLayoutEffect, useRef, useState } from "react";
import InventoryEditor, { pduFields, pduEditFields, InventoryButton } from "./InventoryEditor";
import { useOutletAction, useRackPdus } from "../api/hooks";
import { PDUWithOutlets } from "../api/types";
import { colors, fontSize, radius, space } from "../theme";

export function PduDetail({ rackId, selected, onClose, inline }: {
  rackId: string;
  selected: { id: string; outletId?: string };
  onClose: () => void;
  inline: boolean;
}) {
  const { data: pdus, error, isPending } = useRackPdus(rackId);
  const closeButton = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    closeButton.current?.focus({ preventScroll: true });
  }, [selected.id, selected.outletId]);

  const pdu = pdus?.find(candidate => candidate.id === selected.id);
  return (
    <section id="rack-pdu-detail" aria-labelledby="rack-pdu-detail-title" onKeyDown={event => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        event.preventDefault();
        onClose();
      }
    }}>
      <div className="rack-pdu-detail-heading">
        <h2 id="rack-pdu-detail-title">{pdu?.name ?? "PDU details"}</h2>
        <button ref={closeButton} className="rack-detail-close" type="button" onClick={onClose}>{inline ? "Back" : "Close"}</button>
      </div>
      {error ? <p role="alert">{error.message}</p> : isPending ? <p role="status">Loading PDU…</p> : pdu ? (
        <PduCard key={pdu.id} pdu={pdu} rackId={rackId} highlightedOutletId={selected.outletId} />
      ) : <p>PDU unavailable.</p>}
    </section>
  );
}

export default function PduPanel({ rackId, openPduId, onOpen, compact = false }: {
  rackId: string;
  openPduId?: string;
  onOpen: (id: string, outletId: string | undefined, trigger: HTMLButtonElement) => void;
  compact?: boolean;
}) {
  const { data: pdus, error, isPending } = useRackPdus(rackId);
  const [adding, setAdding] = useState(false);

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: space.md }}>
        <h2 style={{ margin: 0, fontSize: fontSize.lg }}>{compact ? "Power distribution" : "Rack overview"}</h2>
        <AdminOnly>{compact ? <button type="button" className="rack-pdu-add" onClick={() => setAdding(true)}>Add PDU</button> : <InventoryButton onClick={() => setAdding(true)}>Add PDU</InventoryButton>}</AdminOnly>
      </div>
      {adding && <InventoryEditor title="Add PDU" path={`/racks/${rackId}/pdus`} fields={pduFields} onClose={() => setAdding(false)} />}
      {isPending && <p role="status">Loading PDUs…</p>}
      {error && <p role="alert">{error.message}</p>}
      {pdus?.length === 0 && <p>No PDUs yet. Add PDU A and PDU B to wire redundant PSUs.</p>}
      <div style={{ display: "grid", gap: space.sm }}>
        {pdus?.map((pdu) => (
          compact ? <button type="button" className="rack-pdu-row" key={pdu.id}
            aria-expanded={openPduId === pdu.id} aria-controls={openPduId === pdu.id ? "rack-pdu-detail" : undefined}
            onClick={event => onOpen(pdu.id, undefined, event.currentTarget)}>
            <span><strong>{pdu.name}</strong><small>{pdu.outlet_count} {pdu.outlet_count === 1 ? "outlet" : "outlets"}</small></span>
            <span aria-hidden="true">›</span>
          </button> : <InventoryButton key={pdu.id} onClick={event => onOpen(pdu.id, undefined, event.currentTarget)}>{pdu.name} · {pdu.outlet_count} outlets</InventoryButton>
        ))}
      </div>
    </div>
  );
}

function Legend() {
  return (
    <div style={{ display: "flex", gap: space.md, fontSize: fontSize.xs, color: colors.textMuted, marginTop: space.sm }}>
      <span>
        <span style={{ color: colors.statusGood }}>●</span> on
      </span>
      <span>
        <span style={{ color: colors.textMuted }}>○</span> off
      </span>
    </div>
  );
}

function PduCard({ pdu, rackId, highlightedOutletId }: { pdu: PDUWithOutlets; rackId: string; highlightedOutletId?: string }) {
  const { canOperate } = usePermissions();
  const outletAction = useOutletAction(pdu.id, rackId);
  const [editing, setEditing] = useState(false);

  return (
    <div
      style={{
        padding: space.md,
        background: colors.surface1,
        border: `1px solid ${colors.border}`,
        borderRadius: radius.md,
      }}
    >
      <div style={{ marginBottom: space.sm, fontSize: fontSize.xs, color: colors.textMuted }}>{pdu.outlet_count} outlets · simulated</div>
      <AdminOnly><InventoryButton style={{ marginBottom: space.md }} onClick={() => setEditing(true)}>Edit PDU</InventoryButton></AdminOnly>
      {editing && <InventoryEditor title="Edit PDU" path={`/pdus/${pdu.id}`} editing fields={pduEditFields} onClose={() => setEditing(false)} />}
      {outletAction.error && <p role="alert" style={{ color: colors.statusCritical }}>{outletAction.error.message}</p>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
        {pdu.outlets.map((outlet) => (
          <button
            type="button"
            disabled={outletAction.isPending || !canOperate}
            aria-label={`Outlet ${outlet.outlet_number}, ${outlet.state}, ${outlet.connected_system_name ?? "unassigned"}. Turn ${outlet.state === "on" ? "off" : "on"}`}
            key={outlet.id}
            title={outlet.connected_system_name ?? "unconnected"}
            aria-current={outlet.id === highlightedOutletId ? "true" : undefined}
            style={{
              padding: "6px 2px",
              outline: outlet.id === highlightedOutletId ? `2px solid ${colors.accent}` : undefined,
              outlineOffset: 1,
              border: `1px solid ${colors.border}`,
              textAlign: "center",
              fontSize: fontSize.xs,
              borderRadius: radius.sm,
              background: outlet.state === "on" ? colors.statusGood : colors.surface2,
              color: outlet.state === "on" ? "#06280a" : colors.textMuted,
              cursor: "pointer",
              userSelect: "none",
            }}
            onClick={() => {
              if (outlet.state === "on" && !window.confirm(`Turn off ${pdu.name}, outlet ${outlet.outlet_number}? ${outlet.connected_system_name ? `This supplies ${outlet.connected_system_name}. It may lose power if no other PSU has input.` : "This cuts power at the outlet."}`)) return;
              outletAction.mutate({ outletId: outlet.id, action: outlet.state === "on" ? "off" : "on" });
            }}
          >
            {outlet.outlet_number}
          </button>
        ))}
      </div>
      <Legend />
      <div style={{ fontSize: fontSize.xs, color: colors.textSecondary, marginTop: space.md }}>
        {pdu.outlets.filter(o => o.connected_system_id).map(o => <div key={o.id}>Outlet {o.outlet_number} → {o.connected_system_name}</div>)}
      </div>
    </div>
  );
}
