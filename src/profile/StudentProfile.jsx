import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase.js";
import { normalizeStudentGroup, STUDENT_GROUPS } from "../lib/permissions.js";
import "./StudentProfile.css";

const PROFILE_FIELDS = [
  ["first_name", "Primer nombre"],
  ["second_name", "Segundo nombre"],
  ["last_name", "Primer apellido"],
  ["second_last_name", "Segundo apellido"],
];

function normalizeName(value) {
  return String(value ?? "").trim().replace(/\s+/g, " ");
}

export default function StudentProfile({ authUser, participant, onNavigate, onProfileUpdated }) {
  const [draft, setDraft] = useState({
    first_name: "", second_name: "", last_name: "", second_last_name: "", group_name: "",
  });
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    setDraft({
      first_name: participant?.first_name ?? "",
      second_name: participant?.second_name ?? "",
      last_name: participant?.last_name ?? "",
      second_last_name: participant?.second_last_name ?? "",
      group_name: participant?.group_name ?? "",
    });
  }, [participant?.id, participant?.first_name, participant?.second_name,
    participant?.last_name, participant?.second_last_name, participant?.group_name]);

  const updateField = (field, value) => {
    setDraft((current) => ({ ...current, [field]: value }));
    setFeedback(null);
  };

  const submit = async (event) => {
    event.preventDefault();
    setFeedback(null);
    const normalized = {
      first_name: normalizeName(draft.first_name),
      second_name: normalizeName(draft.second_name),
      last_name: normalizeName(draft.last_name),
      second_last_name: normalizeName(draft.second_last_name),
      group_name: normalizeStudentGroup(draft.group_name),
    };
    if (PROFILE_FIELDS.some(([field]) => !normalized[field])) {
      setFeedback({ type: "error", message: "Completa los cuatro campos de nombres y apellidos." });
      return;
    }
    if (!normalized.group_name) {
      setFeedback({ type: "error", message: "Selecciona un grupo de la lista oficial." });
      return;
    }
    if (!supabase || !authUser?.id || !participant?.id || participant.user_id !== authUser.id) {
      setFeedback({ type: "error", message: "No se pudo verificar que este registro pertenezca a tu cuenta." });
      return;
    }

    setBusy(true);
    try {
      const { data, error } = await supabase
        .from("participants")
        .update(normalized)
        .eq("id", participant.id)
        .eq("user_id", authUser.id)
        .select("id, user_id, first_name, second_name, last_name, second_last_name, group_name, is_active")
        .single();
      if (error) throw error;
      if (!data) throw new Error("La base de datos no confirmó la actualización del perfil.");
      onProfileUpdated?.(data);
      setFeedback({ type: "success", message: "Tu perfil se actualizó correctamente." });
    } catch (error) {
      setFeedback({
        type: "error",
        message: error?.message || "No se pudieron guardar los cambios. Inténtalo nuevamente.",
      });
    } finally {
      setBusy(false);
    }
  };

  if (!authUser || !participant || participant.user_id !== authUser.id) {
    return (
      <section className="inner-page section-wrap pps-student-profile">
        <div className="pps-profile-card">
          <span className="pps-profile-kicker">ÁREA DEL ESTUDIANTE</span>
          <h1>Mi perfil</h1>
          <p>No encontramos un registro escolar vinculado a esta sesión.</p>
          <button className="pps-profile-secondary" type="button" onClick={() => onNavigate("inicio")}>Volver al inicio</button>
        </div>
      </section>
    );
  }

  return (
    <section className="inner-page section-wrap pps-student-profile">
      <header className="pps-profile-header">
        <button className="pps-profile-back" type="button" onClick={() => onNavigate("inicio")}>← Volver al inicio</button>
        <span className="pps-profile-kicker">P.P.S. · PROMOCIÓN 2027</span>
        <h1>Mi <em>perfil.</em></h1>
        <p>Corrige tus nombres, apellidos o grupo. Los cambios se guardan en tu registro escolar vinculado a esta cuenta.</p>
      </header>

      <div className="pps-profile-card">
        <div className="pps-profile-card-heading">
          <div><span className="pps-profile-kicker">DATOS ESCOLARES</span><h2>Información personal</h2></div>
          <span className="pps-profile-group">Grupo {participant.group_name}</span>
        </div>
        <form className="pps-profile-form" onSubmit={submit}>
          <div className="pps-profile-grid">
            {PROFILE_FIELDS.map(([field, label]) => (
              <label key={field}>
                {label}
                <input
                  type="text"
                  autoComplete={field === "first_name" ? "given-name" : field === "last_name" ? "family-name" : "off"}
                  maxLength={70}
                  required
                  value={draft[field]}
                  onChange={(event) => updateField(field, event.target.value)}
                />
              </label>
            ))}
            <label>
              Grupo
              <select required value={draft.group_name} onChange={(event) => updateField("group_name", event.target.value)}>
                <option value="">Selecciona tu grupo</option>
                {STUDENT_GROUPS.map((group) => <option value={group} key={group}>{group}</option>)}
              </select>
            </label>
            <label className="pps-profile-email">
              Correo de acceso
              <input type="email" value={authUser.email || ""} readOnly aria-readonly="true"/>
              <small>El correo de autenticación no se modifica desde Mi perfil.</small>
            </label>
          </div>
          {feedback && (
            <p className={"pps-profile-feedback is-" + feedback.type}
              role={feedback.type === "error" ? "alert" : "status"}
              aria-live={feedback.type === "error" ? "assertive" : "polite"}>
              {feedback.message}
            </p>
          )}
          <div className="pps-profile-actions">
            <button className="pps-profile-secondary" type="button" onClick={() => onNavigate("inicio")}>Cancelar</button>
            <button className="pps-profile-primary" type="submit" disabled={busy}>
              {busy ? "Guardando…" : "Guardar cambios"}
            </button>
          </div>
        </form>
      </div>
      <p className="pps-profile-security">Tu sesión permanece activa. Solo se actualiza el registro escolar asociado a tu propia cuenta.</p>
    </section>
  );
}
