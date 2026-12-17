import { AdminOnly, usePermissions } from "../AuthContext";
import { useState } from "react";
import InventoryEditor, { pduFields, pduEditFields, InventoryButton } from "./InventoryEditor";
import { useOutletAction, useRackPdus } from "../api/hooks";
import { PDUWithOutlets } from "../api/types";
import { colors, fontSize, radius, space } from "../theme";

export default function PduPanel({ rackId, selected, onOpen, onBack }: { rackId: string; selected: { id: string; outletId?: string } | null; onOpen: (id: string) => void; onBack: () => void }) {
  const { data: pdus, error, isPending } = useRackPdus(rackId);
  const [adding, setAdding] = useState(false);

  const selectedPdu = pdus?.find(pdu => pdu.id === selected?.id);
  if (selected) return (
    <div>
      <InventoryButton type="button" onClick={onBack}>Back</InventoryButton>
      {error ? <p role="alert">{error.message}</p> : isPending ? <p role="status">Loading PDU…</p> : selectedPdu ? (
        <PduCard key={selectedPdu.id} pdu={selectedPdu} rackId={rackId} highlightedOutletId={selected.outletId} />
      ) : <p>PDU unavailable.</p>}
    </div>
  );

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: space.md }}>
        <h3 style={{ margin: 0, fontSize: fontSize.lg }}>Rack overview</h3>
        <AdminOnly><InventoryButton onClick={() => setAdding(true)}>Add PDU</InventoryButton></AdminOnly>
      </div>
      {adding && <InventoryEditor title="Add PDU" path={`/racks/${rackId}/pdus`} fields={pduFields} onClose={() => setAdding(false)} />}
      {isPending && <p role="status">Loading PDUs…</p>}
      {error && <p role="alert">{error.message}</p>}
      {pdus?.length === 0 && <p>No PDUs yet. Add PDU A and PDU B to wire redundant PSUs.</p>}
      <div style={{ display: "grid", gap: space.sm }}>
        {pdus?.map((pdu) => (
          <InventoryButton key={pdu.id} onClick={() => onOpen(pdu.id)}>{pdu.name} · {pdu.outlet_count} outlets</InventoryButton>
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
      <div style={{ fontWeight: 600, fontSize: fontSize.md, marginBottom: space.sm, color: colors.textPrimary }}>{pdu.name}</div>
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
