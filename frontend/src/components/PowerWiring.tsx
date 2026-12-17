import { AdminOnly, usePermissions } from "../AuthContext";
import { useState } from "react";
import { usePowerConnections, useRackPdus, useUnwirePower, useWirePower } from "../api/hooks";
import { colors, fontSize, radius, space } from "../theme";
import { InventoryButton } from "./InventoryEditor";

export default function PowerWiring({ systemId, rackId, onOpenOutlet }: { systemId: string; rackId: string; onOpenOutlet: (pduId: string, outletId: string) => void }) {
  const { canManage } = usePermissions();
  const connections = usePowerConnections(systemId);
  const pdus = useRackPdus(rackId);
  const wire = useWirePower(systemId);
  const unwire = useUnwirePower();
  const [label, setLabel] = useState("PSU1");
  const [pduId, setPduId] = useState("");
  const [outletId, setOutletId] = useState("");
  const pending = wire.isPending || unwire.isPending;
  const availablePdus = (pdus.data ?? []).filter(pdu => pdu.outlets.some(outlet => !outlet.connected_system_id));
  const selectedPdu = availablePdus.find(pdu => pdu.id === pduId);
  const available = selectedPdu?.outlets.filter(outlet => !outlet.connected_system_id) ?? [];
  const selectedOutlet = available.find(outlet => outlet.id === outletId);
  const outletNames = new Map((pdus.data ?? []).flatMap(pdu => pdu.outlets.map(o => [o.id, `${pdu.name} · outlet ${o.outlet_number}`] as const)));
  const error = connections.error ?? pdus.error;
  const inputStyle = { display: "block", boxSizing: "border-box" as const, width: "100%", minWidth: 0, padding: space.sm, border: `1px solid ${colors.border}`, borderRadius: radius.sm, background: colors.surface0, color: colors.textPrimary, fontSize: fontSize.sm };

  return <section aria-label="Power connections">
    <h4 style={{ marginBottom: space.sm }}>Power connections</h4>
    {error ? <p role="alert">{error.message}</p> : !connections.data || !pdus.data ? <p role="status">Loading wiring…</p> :
      connections.data.length === 0 ? <p>No power connections yet.</p> :
        <ul className="rack-feed-list">
          {connections.data.map(connection => {
            const pdu = pdus.data.find(candidate => candidate.outlets.some(outlet => outlet.id === connection.pdu_outlet_id));
            const label = outletNames.get(connection.pdu_outlet_id) ?? "Outlet unavailable";
            return <li key={connection.id}>
              <strong>{connection.psu_label ?? "Unlabeled PSU"}</strong>
              {pdu ? <InventoryButton onClick={() => onOpenOutlet(pdu.id, connection.pdu_outlet_id)}>{label}</InventoryButton> : <span>{label}</span>}
            </li>;
          })}
        </ul>
    }
    {canManage && <details style={{ borderTop: `1px solid ${colors.border}`, marginTop: space.lg, paddingTop: space.md }}>
    <summary style={{ cursor: "pointer", fontWeight: 600, marginBottom: space.sm }}>
      Manage wiring
    </summary>
    {canManage && <p style={{ color: colors.textMuted, fontSize: fontSize.xs }}>For A/B wiring, choose outlets on separate PDUs.</p>}
    {error ? <p role="alert">{error.message}</p> : !connections.data || !pdus.data ? <p role="status">Loading wiring…</p> : <>
      {!connections.data.length && <p>No power connections yet.</p>}
      {connections.data.map(connection => <div key={connection.id} style={{ marginBottom: space.md }}>
        <strong>{connection.psu_label ?? "Unlabeled PSU"}</strong>
        <div style={{ fontSize: fontSize.sm, marginBottom: space.xs }}>{outletNames.get(connection.pdu_outlet_id) ?? "Outlet unavailable"}</div>
        <AdminOnly><InventoryButton disabled={pending} onClick={() => { wire.reset(); unwire.mutate(connection.id); }}>Disconnect</InventoryButton></AdminOnly>
      </div>)}
      {canManage && (!pdus.data.length ? <p>Add a PDU to this rack to connect its systems.</p> : !availablePdus.length ? <p>All outlets are assigned. Add another PDU or disconnect an outlet.</p> :
        <form onSubmit={event => {
          event.preventDefault();
          if (!selectedOutlet || pending) return;
          unwire.reset();
          wire.mutate({ pdu_outlet_id: selectedOutlet.id, psu_label: label.trim() }, { onSuccess: () => { setOutletId(""); setLabel(""); } });
        }}>
          <fieldset disabled={pending} style={{ border: 0, padding: 0, margin: 0, minWidth: 0, display: "grid", gap: space.sm }}>
            <label>PSU label<input style={inputStyle} required maxLength={32} pattern=".*\S.*" value={label} placeholder="PSU1 or PSU2" onChange={e => setLabel(e.target.value)} /></label>
            <label>PDU<select style={inputStyle} required value={selectedPdu?.id ?? ""} onChange={event => {
              setPduId(event.target.value);
              setOutletId("");
            }}>
              <option value="">Choose a PDU</option>
              {availablePdus.map(pdu => <option key={pdu.id} value={pdu.id}>{pdu.name}</option>)}
            </select></label>
            {selectedPdu && <label>Available outlet<select style={inputStyle} size={5} required value={selectedOutlet?.id ?? ""} onChange={event => setOutletId(event.target.value)}>
              {available.map(outlet => <option key={outlet.id} value={outlet.id}>Outlet {outlet.outlet_number}</option>)}
            </select></label>}
            <InventoryButton type="submit" disabled={!selectedOutlet}>{wire.isPending ? "Connecting…" : "Connect PSU"}</InventoryButton>
          </fieldset>
        </form>)}
    </>}
    {(wire.error || unwire.error) && <p role="alert" style={{ color: colors.statusCritical }}>{(wire.error ?? unwire.error)?.message}</p>}
    {wire.isSuccess && <p role="status">PSU connected.</p>}
    {unwire.isSuccess && <p role="status">PSU disconnected. Outlet power was not changed.</p>}
    </details>}
  </section>;
}
