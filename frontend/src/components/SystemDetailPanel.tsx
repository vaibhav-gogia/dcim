import { useState } from "react";
import DeleteSystem from "./DeleteSystem";
import { InventoryButton } from "./InventoryEditor";
import { usePermissions } from "../AuthContext";
import ActionHistory from "./ActionHistory";
import { usePowerAction, useSystemDetail, useSystemHealth } from "../api/hooks";
import { colors, fontSize, space } from "../theme";
import PowerActionButtons from "./PowerActionButtons";
import { FanGauge, PsuStatus, TempGauge } from "./SensorGauge";
import StatusBadge from "./StatusBadge";
import PowerWiring from "./PowerWiring";

function SectionLabel({ children }: { children: string }) {
  return (
    <div style={{ fontSize: fontSize.xs, fontWeight: 600, letterSpacing: 0.4, textTransform: "uppercase", color: colors.textMuted, margin: `${space.lg}px 0 ${space.sm}px` }}>
      {children}
    </div>
  );
}

export default function SystemDetailPanel({
  systemId,
  rackId,
  onClose,
  onOpenOutlet,
}: {
  systemId: string;
  rackId: string;
  onClose: () => void;
  onOpenOutlet: (pduId: string, outletId: string) => void;
}) {
  const [tab, setTab] = useState<"connections" | "telemetry" | "activity">("connections");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const { canOperate, canManage } = usePermissions();
  const { data: system, error } = useSystemDetail(systemId);
  const { data: health } = useSystemHealth(systemId);
  const powerAction = usePowerAction(systemId, rackId);

  if (!system) return error ? <p role="alert">{error.message}</p> : <p role="status">Loading system…</p>;
  const powerState = health?.power_state ?? system.power_state;

  return (
    <div
      style={{
        minWidth: 0,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start" }}>
        <h3 style={{ margin: 0, fontSize: fontSize.xl, color: colors.textPrimary }}>{system.name}</h3>
        <button
          aria-label="Close system details"
          onClick={onClose}
          style={{ background: "none", border: "none", color: colors.textMuted, fontSize: fontSize.xl, cursor: "pointer", lineHeight: 1 }}
        >
          ×
        </button>
      </div>
      <div style={{ fontSize: fontSize.sm, color: colors.textMuted, marginBottom: space.md }}>
        {system.system_type} · U{system.u_position}{system.u_height > 1 && `–U${system.u_position + system.u_height - 1}`}
      </div>

      <StatusBadge state={powerState} />

      <div style={{ marginTop: space.md }}>
        {canOperate && <details className="rack-disclosure"><summary>Power actions</summary><PowerActionButtons powerState={powerState} onAction={(action) => {
          if (action !== "on" && !window.confirm(`${action === "off" ? "Power off" : "Power cycle"} ${system.name}? This interrupts its workloads.`)) return;
          powerAction.mutate(action);
        }} pending={powerAction.isPending} /></details>}
      </div>

      {powerAction.error && <p role="alert" style={{ color: colors.statusCritical }}>{powerAction.error.message}</p>}
      {canManage && <div style={{ marginTop: space.md }}>
        <InventoryButton type="button" disabled={powerAction.isPending} style={{ color: colors.statusCritical }} onClick={() => setDeletingId(systemId)}>Delete system</InventoryButton>
        {deletingId === systemId && <DeleteSystem key={systemId} systemId={systemId} name={system.name} onDeleted={onClose} onCancel={() => setDeletingId(null)} />}
      </div>}
      <div className="rack-panel-tabs" role="group" aria-label="System detail views">
        <InventoryButton aria-pressed={tab === "connections"} onClick={() => setTab("connections")}>Power</InventoryButton>
        <InventoryButton aria-pressed={tab === "telemetry"} onClick={() => setTab("telemetry")}>Telemetry</InventoryButton>
        <InventoryButton aria-pressed={tab === "activity"} onClick={() => setTab("activity")}>Activity</InventoryButton>
      </div>
      {tab === "connections" && <PowerWiring systemId={systemId} rackId={rackId} onOpenOutlet={onOpenOutlet} />}
      {tab === "activity" && <ActionHistory systemId={systemId} />}
      {tab === "telemetry" && (health ? (
        <div>
          <SectionLabel>Temperatures</SectionLabel>
          {Object.entries(health.temps_c).map(([label, value]) => (
            <TempGauge key={label} label={label} value={value} />
          ))}

          <SectionLabel>Fans</SectionLabel>
          {Object.entries(health.fans_rpm).map(([label, rpm]) => (
            <FanGauge key={label} label={label} rpm={rpm} />
          ))}

          <SectionLabel>PSUs</SectionLabel>
          {Object.entries(health.psus).map(([label, status]) => (
            <PsuStatus key={label} label={label} status={status} />
          ))}
        </div>
      ) : <p>Telemetry unavailable.</p>)}
    </div>
  );
}
