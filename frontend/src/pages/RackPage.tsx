import { AdminOnly } from "../AuthContext";
import ActionHistory from "../components/ActionHistory";
import DeleteRack from "../components/DeleteRack";
import InventoryEditor, { rackFields, systemFields, InventoryButton } from "../components/InventoryEditor";
import { useLayoutEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";

import { useRackElevation } from "../api/hooks";
import { SystemElevation } from "../api/types";
import PageShell from "../components/PageShell";
import PduPanel, { PduDetail } from "../components/PduPanel";
import RackElevation from "../components/RackElevation";
import SystemDetailPanel from "../components/SystemDetailPanel";
import SystemsTable from "../components/SystemsTable";
import { colors, fontSize, radius } from "../theme";

type ViewMode = "visual" | "list";
const DETAIL_MEDIA_QUERY = "(min-width: 1230px)";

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
  const [hasDetailSpace, setHasDetailSpace] = useState(() => window.matchMedia(DETAIL_MEDIA_QUERY).matches);
  const detailTrigger = useRef<HTMLButtonElement | null>(null);
  const restoreDetailFocus = useRef(false);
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
  const activePdu = pdu && pdu.rackId === rackId ? pdu : null;
  const detailBesideInspector = viewMode === "visual" && hasDetailSpace;
  const inlineDetail = !!activePdu && !detailBesideInspector;
  const showElevation = viewMode === "visual" && !!rack && !error;

  useLayoutEffect(() => {
    const media = window.matchMedia(DETAIL_MEDIA_QUERY);
    const update = () => setHasDetailSpace(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useLayoutEffect(() => {
    if (activePdu || !restoreDetailFocus.current) return;
    restoreDetailFocus.current = false;
    detailTrigger.current?.focus();
  }, [activePdu]);

  useLayoutEffect(() => {
    const viewport = elevationViewport.current;
    if (!showElevation || !viewport) return;

    const fit = () => {
      const canvasTop = viewport.getBoundingClientRect().top + window.scrollY;
      const bottomPadding = parseFloat(getComputedStyle(viewport.parentElement!).paddingBottom);
      const availableHeight = window.innerHeight - canvasTop - bottomPadding - 16;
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
  const openPdu = (id: string, outletId: string | undefined, trigger: HTMLButtonElement) => {
    detailTrigger.current = trigger;
    setPdu({ rackId: rack.id, id, outletId });
  };
  const closePdu = () => {
    restoreDetailFocus.current = true;
    setPdu(null);
  };

  return (
    <PageShell
      className={viewMode === "visual" ? "dcim-workspace-page rack-visual-page" : undefined}
      panelClassName={viewMode === "visual" ? "workspace-panel rack-workspace-panel" : undefined}
      afterContent={<ActionHistory key={rackId} rackId={rackId} />}
      crumbs={[{ label: "Data Centers", to: "/" }, { label: rack.datacenter_name, to: `/dc/${rack.datacenter_id}` }, { label: rack.data_hall_name, to: `/hall/${rack.data_hall_id}` }, { label: rack.name }]}
      title={rack.name}
      subtitle={`${rack.u_height}U · ${occupied}U occupied · ${rack.u_height - occupied}U free · ${rack.systems.length} ${rack.systems.length === 1 ? "system" : "systems"}`}
      actions={<>
        <AdminOnly>
          <InventoryButton onClick={() => { setDeleting(false); setEditor("add"); }}>Add system</InventoryButton>
        </AdminOnly>
        <ViewToggle mode={viewMode} onChange={setViewMode} />
        <AdminOnly>
          <details className="workspace-actions">
            <summary aria-label="Rack actions">⋯</summary>
            <div>
              <InventoryButton onClick={event => { event.currentTarget.closest("details")?.removeAttribute("open"); setDeleting(false); setEditor("rack"); }}>Edit rack</InventoryButton>
              <InventoryButton style={{ color: colors.statusCritical }} onClick={event => { event.currentTarget.closest("details")?.removeAttribute("open"); setEditor(null); setDeleting(true); }}>Delete rack</InventoryButton>
            </div>
          </details>
        </AdminOnly>
      </>}
    >
      {(deleting || editor || !rack.systems.length) && <div className="rack-edit-area">
      {deleting && <DeleteRack rackId={rackId!} name={rack.name} hallId={rack.data_hall_id} onClose={() => setDeleting(false)} />}
      {editor && <InventoryEditor key={`${editor}-${selectedSystem?.id}`} title={editor === "rack" ? "Edit rack" : editor === "add" ? "Add system" : "Edit system"} path={editor === "rack" ? `/racks/${rackId}` : editor === "add" ? `/racks/${rackId}/systems` : `/systems/${selectedSystem!.id}`} editing={editor !== "add"} fields={editor === "rack" ? rackFields : systemFields} onClose={() => setEditor(null)} />}
      {!rack.systems.length && <p>No systems yet. Add a system and set its starting U and height.</p>}
      </div>}
      <div className={`rack-workspace${activePdu && detailBesideInspector ? " rack-workspace-with-detail" : ""}`}>
        {viewMode === "visual" ? (
          <section className="rack-canvas" aria-label="Rack elevation">
            <div className="rack-zoom" role="group" aria-label="Rack zoom">
              <InventoryButton aria-label="Zoom out" disabled={zoom <= 1} onClick={() => setZoom(value => value - 0.25)}>−</InventoryButton>
              <InventoryButton aria-label="Reset zoom" onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</InventoryButton>
              <InventoryButton aria-label="Zoom in" disabled={zoom >= 2} onClick={() => setZoom(value => value + 0.25)}>+</InventoryButton>
            </div>
            <div ref={elevationViewport} className="rack-elevation-scroll">
              <RackElevation rack={rack} zoom={zoom} selectedSystemId={selectedSystem?.id ?? null} onSelectSystem={setSelectedSystem} />
            </div>
          </section>
        ) : (
          <div className="rack-list"><SystemsTable systems={rack.systems} selectedSystemId={selectedSystem?.id ?? null} onSelectSystem={setSelectedSystem} /></div>
        )}
        <aside className="rack-context" aria-label="Rack details">
          <div hidden={inlineDetail}>
            {selectedSystem ? (
              <SystemDetailPanel key={selectedSystem.id} systemId={selectedSystem.id} rackId={rack.id}
                onClose={() => setSelectedSystem(null)} openPdu={activePdu ?? undefined} onOpenOutlet={openPdu}
                onEdit={() => { setDeleting(false); setEditor("system"); }} />
            ) : (
              <PduPanel compact={viewMode === "visual"} key={rack.id} rackId={rack.id} openPduId={activePdu?.id} onOpen={openPdu} />
            )}
          </div>
          {inlineDetail && activePdu && <PduDetail rackId={rack.id} selected={activePdu} onClose={closePdu} inline />}
        </aside>
        {activePdu && detailBesideInspector && (
          <aside className="rack-detail-column" aria-label="PDU detail panel">
            <PduDetail rackId={rack.id} selected={activePdu} onClose={closePdu} inline={false} />
          </aside>
        )}
      </div>
    </PageShell>
  );
}
