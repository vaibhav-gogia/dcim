import { useState } from "react";
import DeleteSystem from "./DeleteSystem";
import { InventoryButton } from "./InventoryEditor";
import { usePermissions } from "../AuthContext";
import ActionHistory from "./ActionHistory";
import { usePowerAction, useSystemDetail, useSystemHealth } from "../api/hooks";
import { colors, fontSize, space } from "../theme";
import PowerActionButtons from "./PowerActionButtons";
import { FanGauge, PsuStatus, TempGauge } from "./SensorGauge";
import { POWER_STATUS } from "./statusTokens";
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
  openPdu,
  onEdit,
}: {
  systemId: string;
  rackId: string;
  onClose: () => void;
  onEdit: () => void;
  openPdu?: { id: string; outletId?: string };
  onOpenOutlet: (pduId: string, outletId: string, trigger: HTMLButtonElement) => void;
}) {
  const [tab, setTab] = useState<"connections" | "telemetry" | "activity">("connections");
  const [deleting, setDeleting] = useState(false);
  const { canOperate, canManage } = usePermissions();
  const { data: system, error } = useSystemDetail(systemId);
  const { data: health } = useSystemHealth(systemId);
  const powerAction = usePowerAction(systemId, rackId);

  if (!system) return error ? <p role="alert">{error.message}</p> : <p role="status">Loading system…</p>;
  const powerState = health?.power_state ?? system.power_state;
  const status = POWER_STATUS[powerState];

  return (
    <div className="rack-system-inspector">
      <div className="rack-system-heading">
        <h3>{system.name}</h3>
        <div className="rack-system-heading-actions">
          {canManage && <details className="workspace-actions rack-system-menu">
            <summary aria-label="System actions">⋯</summary>
            <div onClick={event => {
              if ((event.target as HTMLElement).closest("button")) event.currentTarget.closest("details")?.removeAttribute("open");
            }}>
              <InventoryButton type="button" onClick={onEdit}>Edit system</InventoryButton>
              <InventoryButton type="button" disabled={powerAction.isPending} style={{ color: colors.statusCritical }} onClick={() => setDeleting(true)}>Delete system</InventoryButton>
            </div>
          </details>}
          <button type="button" className="rack-system-close" aria-label="Close system details" onClick={onClose}>×</button>
        </div>
      </div>
      <div className="rack-system-metadata">
        <span>{system.system_type}</span><span aria-hidden="true">·</span>
        <span>U{system.u_position}{system.u_height > 1 && `–U${system.u_position + system.u_height - 1}`}</span>
        <span aria-hidden="true">·</span>
        <span className="rack-inline-status"><span aria-hidden="true" style={{ color: status.color }}>{status.glyph}</span>{status.label}</span>
      </div>
      {canOperate && <details className="workspace-actions rack-power-menu">
        <summary>Power actions <span aria-hidden="true">▾</span></summary>
        <div onClick={event => {
          if ((event.target as HTMLElement).closest("button")) event.currentTarget.closest("details")?.removeAttribute("open");
        }}>
          <PowerActionButtons powerState={powerState} onAction={action => {
            if (action !== "on" && !window.confirm(`${action === "off" ? "Power off" : "Power cycle"} ${system.name}? This interrupts its workloads.`)) return;
            powerAction.mutate(action);
          }} pending={powerAction.isPending} />
        </div>
      </details>}
      {powerAction.error && <p role="alert" style={{ color: colors.statusCritical }}>{powerAction.error.message}</p>}
      {canManage && deleting && <DeleteSystem systemId={systemId} name={system.name} onDeleted={onClose} onCancel={() => setDeleting(false)} />}
      <div className="rack-panel-tabs" role="group" aria-label="System detail views">
        <button type="button" aria-pressed={tab === "connections"} onClick={() => setTab("connections")}>Power</button>
        <button type="button" aria-pressed={tab === "telemetry"} onClick={() => setTab("telemetry")}>Telemetry</button>
        <button type="button" aria-pressed={tab === "activity"} onClick={() => setTab("activity")}>Activity</button>
      </div>
      {tab === "connections" && <PowerWiring systemId={systemId} rackId={rackId} openPdu={openPdu} onOpenOutlet={onOpenOutlet} />}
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
