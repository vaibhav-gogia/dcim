import { AdminOnly } from "../AuthContext";
import ActionHistory from "../components/ActionHistory";
import DeleteRack from "../components/DeleteRack";
import InventoryEditor, { rackFields, systemFields, InventoryButton } from "../components/InventoryEditor";
import { useLayoutEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";

import { useRackElevation } from "../api/hooks";
import { SystemElevation } from "../api/types";
import PageShell from "../components/PageShell";
import PduPanel from "../components/PduPanel";
import RackElevation from "../components/RackElevation";
import SystemDetailPanel from "../components/SystemDetailPanel";
import SystemsTable from "../components/SystemsTable";
import { colors, fontSize, radius } from "../theme";

type ViewMode = "visual" | "list";

function ViewToggle({ mode, onChange }: { mode: ViewMode; onChange: (mode: ViewMode) => void }) {
  const options: ViewMode[] = ["visual", "list"];
  return (
    <div style={{ display: "flex", border: `1px solid ${colors.border}`, borderRadius: radius.sm, overflow: "hidden" }}>
      {options.map((opt) => (
        <button
          key={opt}
          onClick={() => onChange(opt)}
          style={{
            padding: "9px 18px",
            fontSize: fontSize.sm,
            border: "none",
            background: mode === opt ? colors.surface2 : "transparent",
            color: mode === opt ? colors.textPrimary : colors.textMuted,
            cursor: "pointer",
            textTransform: "capitalize",
          }}
        >
          {opt}
        </button>
      ))}
    </div>
  );
}

export default function RackPage() {
  const { rackId } = useParams<{ rackId: string }>();
  const [pdu, setPdu] = useState<{ rackId: string; id: string; outletId?: string } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [deleting, setDeleting] = useState(false);
  const [editor, setEditor] = useState<"rack" | "add" | "system" | null>(null);
  const { data: rack, isLoading, error } = useRackElevation(rackId!);
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedSystem = rack?.systems.find(system => system.id === searchParams.get("system")) ?? null;
  function setSelectedSystem(system: SystemElevation | null) {
    setPdu(null);
    if (editor === "system") setEditor(null);
    setSearchParams(previous => { const next = new URLSearchParams(previous); if (system) next.set("system", system.id); else next.delete("system"); return next; }, { replace: true });
  }
  const [viewMode, setViewMode] = useState<ViewMode>("visual");
  const elevationViewport = useRef<HTMLDivElement>(null);
  const showElevation = viewMode === "visual" && !!rack && !error;

  useLayoutEffect(() => {
    const viewport = elevationViewport.current;
    const drawing = viewport?.querySelector(".rack-elevation");
    if (!showElevation || !viewport || !drawing) return;

    const fit = () => {
      const canvasTop = drawing.getBoundingClientRect().top + window.scrollY;
      const availableHeight = window.innerHeight - canvasTop - 24;
      viewport.style.setProperty("--rack-fit-height", `${Math.max(180, Math.floor(availableHeight))}px`);
    };
    fit();
    const observer = new ResizeObserver(fit);
    const main = viewport.closest("main");
    if (main) observer.observe(main);
    window.addEventListener("resize", fit);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, [showElevation]);

  if (error) return <PageShell crumbs={[{ label: "Data Centers", to: "/" }]} title="Unable to load rack"><p role="alert">{error.message}</p></PageShell>;

  if (isLoading || !rack) {
    return (
      <PageShell crumbs={[{ label: "Data Centers", to: "/" }]} title="Loading...">
        <div style={{ color: colors.textMuted }}>Loading...</div>
      </PageShell>
    );
  }

  const occupied = rack.systems.reduce((sum, system) => sum + system.u_height, 0);
  const openPdu = (id: string, outletId?: string) => setPdu({ rackId: rack.id, id, outletId });

  return (
    <PageShell
      className={viewMode === "visual" ? "rack-visual-page" : undefined}
      crumbs={[{ label: "Data Centers", to: "/" }, { label: rack.datacenter_name, to: `/dc/${rack.datacenter_id}` }, { label: rack.data_hall_name, to: `/hall/${rack.data_hall_id}` }, { label: rack.name }]}
      title={rack.name}
      subtitle={`${rack.u_height}U · ${occupied}U occupied · ${rack.u_height - occupied}U free · ${rack.systems.length} ${rack.systems.length === 1 ? "system" : "systems"}`}
      actions={<>
        <AdminOnly>
          <InventoryButton onClick={() => { setDeleting(false); setEditor("add"); }}>Add system</InventoryButton>
          {selectedSystem && <InventoryButton onClick={() => { setDeleting(false); setEditor("system"); }}>Edit selected system</InventoryButton>}
        </AdminOnly>
        <ViewToggle mode={viewMode} onChange={setViewMode} />
        <AdminOnly>
          <details className="rack-actions">
            <summary aria-label="Rack actions">⋯</summary>
            <div>
              <InventoryButton onClick={event => { event.currentTarget.closest("details")?.removeAttribute("open"); setDeleting(false); setEditor("rack"); }}>Edit rack</InventoryButton>
              <InventoryButton style={{ color: colors.statusCritical }} onClick={event => { event.currentTarget.closest("details")?.removeAttribute("open"); setEditor(null); setDeleting(true); }}>Delete rack</InventoryButton>
            </div>
          </details>
        </AdminOnly>
      </>}
    >
      {deleting && <DeleteRack rackId={rackId!} name={rack.name} hallId={rack.data_hall_id} onClose={() => setDeleting(false)} />}
      {editor && <InventoryEditor key={`${editor}-${selectedSystem?.id}`} title={editor === "rack" ? "Edit rack" : editor === "add" ? "Add system" : "Edit system"} path={editor === "rack" ? `/racks/${rackId}` : editor === "add" ? `/racks/${rackId}/systems` : `/systems/${selectedSystem!.id}`} editing={editor !== "add"} fields={editor === "rack" ? rackFields : systemFields} onClose={() => setEditor(null)} />}
      {!rack.systems.length && <p>No systems yet. Add a system and set its starting U and height.</p>}
      <div className="rack-workspace">
        {viewMode === "visual" ? (
          <section className="rack-canvas" aria-label="Rack elevation">
            <div ref={elevationViewport} className="rack-elevation-scroll">
              <RackElevation
                rack={rack}
                zoom={zoom}
                selectedSystemId={selectedSystem?.id ?? null}
                onSelectSystem={setSelectedSystem}
                zoomControls={<>
                  <InventoryButton aria-label="Zoom out" disabled={zoom <= 1} onClick={() => setZoom(value => value - 0.25)}>−</InventoryButton>
                  <InventoryButton aria-label="Reset zoom" onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</InventoryButton>
                  <InventoryButton aria-label="Zoom in" disabled={zoom >= 2} onClick={() => setZoom(value => value + 0.25)}>+</InventoryButton>
                </>}
              />
            </div>
          </section>
        ) : (
          <div className="rack-list"><SystemsTable systems={rack.systems} selectedSystemId={selectedSystem?.id ?? null} onSelectSystem={setSelectedSystem} /></div>
        )}
        <aside className="rack-context" aria-label="Rack details">
          {selectedSystem && pdu?.rackId !== rack.id ? (
            <SystemDetailPanel key={selectedSystem.id} systemId={selectedSystem.id} rackId={rack.id} onClose={() => setSelectedSystem(null)} onOpenOutlet={openPdu} />
          ) : (
            <PduPanel key={rack.id} rackId={rack.id} selected={pdu?.rackId === rack.id ? pdu : null} onOpen={openPdu} onBack={() => setPdu(null)} />
          )}
        </aside>
      </div>
      <ActionHistory key={rackId} rackId={rackId} />
    </PageShell>
  );
}
