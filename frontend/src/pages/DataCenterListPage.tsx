import { AdminOnly } from "../AuthContext";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client";
import InventoryEditor, { dataCenterFields, InventoryButton } from "../components/InventoryEditor";
import { useNavigate } from "react-router-dom";

import { useDataCenters } from "../api/hooks";
import PageShell from "../components/PageShell";
import { colors, fontSize, radius, space } from "../theme";

const dc03Accent = "#d03b3b";

export default function DataCenterListPage() {
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const { data: datacenters, isLoading, error } = useDataCenters();

  const centerToDelete = datacenters?.find(dc => dc.id === deleting);

  return (
    <PageShell crumbs={[{ label: "DCIM" }]} title="Data Centers" actions={<AdminOnly><InventoryButton onClick={() => { setDeleting(null); setEditing(null); setAdding(true); }}>Add data center</InventoryButton></AdminOnly>}>
      {(adding || editing) && (
        <InventoryEditor
          key={editing ?? "new"}
          title={editing ? "Edit data center" : "Add data center"}
          path={editing ? `/datacenters/${editing}` : "/datacenters"}
          editing={!!editing}
          fields={dataCenterFields}
          onClose={() => { setAdding(false); setEditing(null); }}
          extraActions={editing && (
            <AdminOnly>
              <InventoryButton type="button" style={{ color: colors.statusCritical }} onClick={() => { setDeleting(editing); setEditing(null); }}>
                Delete data center
              </InventoryButton>
            </AdminOnly>
          )}
        />
      )}
      {centerToDelete && <AdminOnly><DeleteDataCenter key={centerToDelete.id} id={centerToDelete.id} name={centerToDelete.name} onClose={() => setDeleting(null)} /></AdminOnly>}
      {error ? <p role="alert">{error.message}</p> : isLoading ? (
        <div style={{ color: colors.textMuted }}>Loading...</div>
      ) : !datacenters?.length ? (
        <div style={{ color: colors.textMuted }}>No data centers yet.</div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(275px, 1fr))", gap: space.lg, maxWidth: 1100 }}>
          {datacenters.map((dc) => (
            <div
              key={dc.id}
              style={{
                padding: space.lg,
                background: dc.name === "DC-03"
                  ? `color-mix(in srgb, ${dc03Accent} 14%, ${colors.surface1})`
                  : colors.surface1,
                border: `1px solid ${colors.border}`,
                ...(dc.name === "DC-03" && { borderTop: `4px solid ${dc03Accent}` }),
                borderRadius: radius.md,
              }}
            >
              <InventoryButton onClick={() => navigate(`/dc/${dc.id}`)} style={{ width: "100%", textAlign: "left", marginBottom: space.sm }}>Open data center</InventoryButton>
              <div style={{ fontSize: fontSize.lg, fontWeight: 600, color: colors.textPrimary, marginBottom: space.xs }}>{dc.name}</div>
              {dc.location && <div style={{ fontSize: fontSize.sm, color: colors.textMuted }}>{dc.location}</div>}
              <AdminOnly><InventoryButton style={{ marginTop: space.md }} onClick={() => { setDeleting(null); setAdding(false); setEditing(dc.id); }}>Edit</InventoryButton></AdminOnly>
            </div>
          ))}
        </div>
      )}
    </PageShell>
  );
}

function DeleteDataCenter({ id, name, onClose }: { id: string; name: string; onClose: () => void }) {
  const [confirmation, setConfirmation] = useState("");
  const client = useQueryClient();
  const remove = useMutation({
    mutationFn: () => api.delete(`/datacenters/${id}`),
    onSuccess: () => {
      onClose();
      void client.invalidateQueries();
    },
  });

  return (
    <section role="dialog" aria-labelledby="delete-datacenter-title" style={{ padding: space.lg, marginBottom: space.lg, maxWidth: 720, border: `1px solid ${colors.statusCritical}`, borderRadius: radius.md, background: colors.surface1 }}>
      <h2 id="delete-datacenter-title" style={{ marginTop: 0 }}>Delete {name}?</h2>
      <p>This permanently removes the data center and all its halls, racks, systems, PDUs, outlets, and wiring records. It cannot be undone. Equipment power is unaffected.</p>
      <form onSubmit={event => {
        event.preventDefault();
        if (confirmation === name && !remove.isPending) remove.mutate();
      }}>
        <label style={{ display: "grid", gap: space.sm }}>
          Type the exact data center name to confirm <strong>{name}</strong>
          <input autoFocus autoComplete="off" value={confirmation} disabled={remove.isPending} onChange={event => setConfirmation(event.target.value)} style={{ padding: space.sm, color: colors.textPrimary, background: colors.surface0, border: `1px solid ${colors.border}`, borderRadius: radius.sm }} />
        </label>
        {remove.error && <p role="alert" style={{ color: colors.statusCritical }}>{remove.error.message}</p>}
        <div style={{ display: "flex", flexWrap: "wrap", gap: space.sm, marginTop: space.md }}>
          <InventoryButton type="submit" disabled={confirmation !== name || remove.isPending} style={{ color: colors.statusCritical }}>
            {remove.isPending ? "Deleting…" : "Permanently delete data center"}
          </InventoryButton>
          <InventoryButton type="button" disabled={remove.isPending} onClick={onClose}>Cancel</InventoryButton>
        </div>
      </form>
    </section>
  );
}
