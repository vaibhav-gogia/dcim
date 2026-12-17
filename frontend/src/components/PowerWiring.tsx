import { AdminOnly, usePermissions } from "../AuthContext";
import { useState } from "react";
import { usePowerConnections, useRackPdus, useUnwirePower, useWirePower } from "../api/hooks";
import { colors, fontSize, radius, space } from "../theme";
import { InventoryButton } from "./InventoryEditor";

export default function PowerWiring({ systemId, rackId, openPdu, onOpenOutlet }: {
  systemId: string;
  rackId: string;
  openPdu?: { id: string; outletId?: string };
  onOpenOutlet: (pduId: string, outletId: string, trigger: HTMLButtonElement) => void;
}) {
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
  const outlets = new Map((pdus.data ?? []).flatMap(pdu => pdu.outlets.map(outlet => [outlet.id, { pduId: pdu.id, label: `${pdu.name} · outlet ${outlet.outlet_number}` }] as const)));
  const error = connections.error ?? pdus.error;
  const inputStyle = { display: "block", boxSizing: "border-box" as const, width: "100%", minWidth: 0, padding: space.sm, border: `1px solid ${colors.border}`, borderRadius: radius.sm, background: colors.surface0, color: colors.textPrimary, fontSize: fontSize.sm };

  return <section aria-label="Power connections">
    <h4 className="rack-feed-heading">Power connections</h4>
    {error ? <p role="alert">{error.message}</p> : !connections.data || !pdus.data ? <p role="status">Loading wiring…</p> :
      connections.data.length === 0 ? <p>No power connections yet.</p> :
        <ul className="rack-feed-list">
          {connections.data.map(connection => {
            const outlet = outlets.get(connection.pdu_outlet_id);
            const psu = connection.psu_label ?? "Unlabeled PSU";
            const row = <><strong>{psu}</strong><span>{outlet?.label ?? "Outlet unavailable"}</span></>;
            return <li key={connection.id}>
              {outlet ? (
                <button type="button" className="rack-feed-row"
                  data-pdu-open={openPdu?.id === outlet.pduId}
                  aria-expanded={openPdu?.outletId === connection.pdu_outlet_id}
                  aria-controls={openPdu?.outletId === connection.pdu_outlet_id ? "rack-pdu-detail" : undefined}
                  onClick={event => onOpenOutlet(outlet.pduId, connection.pdu_outlet_id, event.currentTarget)}>
                  {row}<span aria-hidden="true">›</span>
                </button>
              ) : <div className="rack-feed-row">{row}</div>}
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
        <div style={{ fontSize: fontSize.sm, marginBottom: space.xs }}>{outlets.get(connection.pdu_outlet_id)?.label ?? "Outlet unavailable"}</div>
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
