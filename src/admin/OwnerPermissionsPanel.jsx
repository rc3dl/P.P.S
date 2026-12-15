import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase.js";
import { STAFF_PERMISSION_GROUPS, STAFF_PERMISSION_KEYS } from "../lib/permissions.js";

const ROLE_LABELS = { admin: "Admin institucional", coowner: "Co-owner" };

export default function OwnerPermissionsPanel() {
  const [rows, setRows] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);

  const reload = async (keepSelection = true) => {
    setLoading(true);
    const { data, error } = await supabase.rpc("owner_list_staff_permissions");
    if (error) {
      setNotice({ type: "error", message: "No se pudo cargar la matriz de permisos: " + error.message });
      setRows([]);
      setLoading(false);
      return;
    }
    const nextRows = Array.isArray(data) ? data : [];
    setRows(nextRows);
    setSelectedUserId((current) => {
      if (keepSelection && current && nextRows.some((row) => row.user_id === current)) return current;
      return nextRows[0]?.user_id || "";
    });
    setLoading(false);
  };

  useEffect(() => { void reload(false); }, []);

  const members = useMemo(() => {
    const grouped = new Map();
    for (const row of rows) {
      if (!grouped.has(row.user_id)) grouped.set(row.user_id, {
        user_id: row.user_id, email: row.email, role: row.role,
        enabled: [], rows: [],
      });
      const member = grouped.get(row.user_id);
      member.rows.push(row);
      if (row.enabled) member.enabled.push(row.permission_key);
    }
    return [...grouped.values()].sort((a, b) =>
      (a.role === b.role ? a.email.localeCompare(b.email, "es") : a.role.localeCompare(b.role))
    );
  }, [rows]);

  const selected = members.find((member) => member.user_id === selectedUserId) || null;
  const enabledSet = new Set(selected?.enabled || []);
  const permissionCount = selected?.enabled.length || 0;
  const totalPermissions = STAFF_PERMISSION_KEYS.length;

  const save = async (action, args, successMessage) => {
    if (!selectedUserId || saving) return;
    setSaving(true);
    setNotice(null);
    const { error } = await supabase.rpc(action, args);
    setSaving(false);
    if (error) {
      setNotice({ type: "error", message: "No se pudo guardar el cambio: " + error.message });
      return;
    }
    await reload(true);
    setNotice({ type: "success", message: successMessage });
  };

  const setPermission = async (permissionKey, enabled, permission) => {
    if (enabled && permission?.dangerous &&
        !window.confirm("Vas a conceder un permiso de alto impacto: «" + permission.label + "». ¿Confirmas?")) return;
    const current = new Set(selected?.enabled || []);
    if (enabled) current.add(permissionKey);
    else current.delete(permissionKey);
    await save(
      "owner_set_staff_permissions",
      { p_user_id: selectedUserId, p_enabled_permissions: [...current] },
      "Permiso " + (enabled ? "activado." : "desactivado.") + " La configuración ya está guardada.",
    );
  };

  const activateAll = () => {
    if (!window.confirm("Activar TODOS los permisos de esta cuenta, incluidos los de alto impacto (votos, roles y publicación). ¿Continuar?")) return;
    return save(
      "owner_set_staff_permissions",
      { p_user_id: selectedUserId, p_enabled_permissions: [...STAFF_PERMISSION_KEYS] },
      "Se activaron todos los permisos delegables de esta cuenta.",
    );
  };

  const deactivateAll = () => {
    if (!window.confirm("Desactivar todos los permisos delegables de esta cuenta? La cuenta conservará únicamente el acceso básico que no depende de esta matriz.")) return;
    return save(
      "owner_set_staff_permissions",
      { p_user_id: selectedUserId, p_enabled_permissions: [] },
      "Se desactivaron todos los permisos delegables de esta cuenta.",
    );
  };

  const resetDefaults = () => save(
    "owner_reset_staff_permissions",
    { p_user_id: selectedUserId },
    "Se restauraron los permisos predeterminados del rol.",
  );

  return (
    <div className="pps-permission-center">
      <section className="pps-panel pps-permission-intro">
        <div className="pps-panel-heading">
          <div>
            <span className="pps-overline">CONTROL EXCLUSIVO DEL OWNER</span>
            <h2>Centro de permisos</h2>
            <p>Administra cada permiso de Admin y Co-owner por separado. Los cambios se aplican en la interfaz y se validan también desde Supabase.</p>
          </div>
          <span className="pps-panel-mark"><span aria-hidden="true">⌘</span></span>
        </div>
        <div className="pps-permission-safety">
          <strong>Protección permanente de Owner</strong>
          <span>Ninguna cuenta puede concederse permisos a sí misma, administrar este centro ni crear, editar o retirar la cuenta Owner. La protección no se puede desactivar desde esta pantalla.</span>
        </div>
      </section>

      <section className="pps-panel">
        <div className="pps-panel-heading">
          <div>
            <span className="pps-overline">CUENTAS DE EQUIPO</span>
            <h2>Selecciona una cuenta</h2>
            <p>{members.length} cuenta(s) administrativas configuradas. Cada perfil conserva su propia matriz de permisos.</p>
          </div>
          <button className="pps-secondary-button" type="button" onClick={() => reload(true)} disabled={loading || saving}>Actualizar</button>
        </div>

        {loading ? <div className="pps-loading"><span/><strong>Cargando permisos…</strong></div> :
          members.length ? (
            <div className="pps-permission-member-grid">
              {members.map((member) => (
                <button
                  key={member.user_id}
                  type="button"
                  className={"pps-permission-member" + (selectedUserId === member.user_id ? " is-selected" : "")}
                  onClick={() => setSelectedUserId(member.user_id)}
                  aria-pressed={selectedUserId === member.user_id}
                >
                  <span className="pps-permission-member-avatar">{member.role === "admin" ? "A" : "C"}</span>
                  <span className="pps-permission-member-copy">
                    <strong>{member.email}</strong>
                    <small>{ROLE_LABELS[member.role] || member.role}</small>
                  </span>
                  <span className="pps-permission-member-count">{member.enabled.length}/{totalPermissions}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="pps-permission-empty">
              <strong>No hay cuentas Admin o Co-owner activas.</strong>
              <span>Cuando acepten una invitación, aparecerán aquí para configurar sus permisos.</span>
            </div>
          )}
      </section>

      {selected && (
        <>
          <section className="pps-panel pps-permission-toolbar">
            <div>
              <span className="pps-overline">PERFIL SELECCIONADO</span>
              <h2>{selected.email}</h2>
              <p>{ROLE_LABELS[selected.role] || selected.role} · {permissionCount} de {totalPermissions} permisos delegables activos.</p>
            </div>
            <div className="pps-permission-bulk-actions">
              <button type="button" className="pps-secondary-button" onClick={resetDefaults} disabled={saving}>Restaurar predeterminados</button>
              <button type="button" className="pps-secondary-button" onClick={deactivateAll} disabled={saving}>Desactivar todos</button>
              <button type="button" className="pps-primary-button" onClick={activateAll} disabled={saving}>Activar todos</button>
            </div>
          </section>

          {STAFF_PERMISSION_GROUPS.map((group) => {
            const activeCount = group.permissions.filter((permission) => enabledSet.has(permission.key)).length;
            return (
              <section className="pps-panel pps-permission-group" key={group.id}>
                <div className="pps-panel-heading">
                  <div>
                    <span className="pps-overline">{activeCount}/{group.permissions.length} ACTIVOS</span>
                    <h2>{group.label}</h2>
                    <p>{group.description}</p>
                  </div>
                </div>
                <div className="pps-permission-list">
                  {group.permissions.map((permission) => {
                    const enabled = enabledSet.has(permission.key);
                    return (
                      <label className={"pps-permission-row" + (permission.dangerous ? " is-dangerous" : permission.sensitive ? " is-sensitive" : "")} key={permission.key}>
                        <span className="pps-permission-copy">
                          <strong>{permission.label}</strong>
                          <small>{permission.description}</small>
                          {permission.dangerous && <em>Alto impacto · esta acción puede modificar el proceso o el acceso de otras cuentas</em>}
                          {!permission.dangerous && permission.sensitive && <em>Permiso sensible · conceder únicamente cuando sea necesario</em>}
                        </span>
                        <span className="pps-permission-state">
                          <small>{enabled ? "ACTIVO" : "INACTIVO"}</small>
                          <input
                            type="checkbox"
                            checked={enabled}
                            disabled={saving}
                            onChange={(event) => setPermission(permission.key, event.target.checked, permission)}
                            aria-label={permission.label + (enabled ? " activo" : " inactivo")}
                          />
                        </span>
                      </label>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </>
      )}

      {notice && <div className={"pps-permission-notice is-" + notice.type} role="status">{notice.message}</div>}
      <p className="pps-permission-footnote">Las acciones electorales, de personal y de acceso se registran en la auditoría. Los permisos de estudiante y la autoridad exclusiva de Owner no se delegan desde este panel.</p>
    </div>
  );
}
