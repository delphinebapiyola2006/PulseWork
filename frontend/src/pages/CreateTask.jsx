import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { apiFetch } from "../lib/api.js";

const emptyForm = { title: "", description: "", owner: localStorage.getItem("pulseworksCurrentUser") || "", status: "todo" };
export default function CreateTask() {
  const navigate = useNavigate(); const { id } = useParams(); const editing = Boolean(id);
  const [form, setForm] = useState(emptyForm); const [files, setFiles] = useState([]); const [error, setError] = useState(""); const [saving, setSaving] = useState(false);
  useEffect(() => { if (!editing) return; apiFetch(`/api/tasks/${id}`).then((task) => setForm({ title: task.title, description: task.description || "", owner: task.owner || "", status: task.status || "todo" })).catch((err) => setError(err.message)); }, [editing, id]);
  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const saveTask = async (e) => {
    e.preventDefault(); setSaving(true); setError("");
    if (files.length > 5) { setError("Choose no more than 5 documents at a time."); setSaving(false); return; }
    if (files.some((file) => file.size > 10 * 1024 * 1024)) { setError("Each document must be 10 MB or smaller."); setSaving(false); return; }
    try {
      const data = await apiFetch(editing ? `/api/tasks/${id}` : "/api/tasks", { method: editing ? "PUT" : "POST", body: JSON.stringify(form) });
      const taskId = editing ? Number(id) : data.task.id;
      if (files.length) {
        const body = new FormData(); files.forEach((file) => body.append("documents", file));
        try {
          await apiFetch(`/api/tasks/${taskId}/documents`, { method: "POST", body });
        } catch (uploadError) {
          window.alert(`Task saved, but document upload failed: ${uploadError.message}`);
          navigate(`/tasks/${taskId}`);
          return;
        }
      }
      navigate(`/tasks/${taskId}`);
    } catch (err) { setError(err.message); } finally { setSaving(false); }
  };
  return <section className="create-task-page"><div className="create-task-panel"><div className="form-heading"><div><p className="eyebrow">WORKSPACE / TASKS / {editing ? "EDIT" : "NEW"}</p><h1>{editing ? "Edit Task" : "New Task"}</h1><p className="page-subtitle">Add task details and attach project documents.</p></div></div>
    <form onSubmit={saveTask} className="create-task-form">
      <label>Title<input name="title" value={form.title} onChange={handleChange} placeholder="Enter task title" minLength="3" maxLength="120" required /></label>
      <label>Description<textarea name="description" value={form.description} onChange={handleChange} placeholder="Add task description..." rows="4" /></label>
      <div className="create-task-row"><label>Status<select name="status" value={form.status} onChange={handleChange}><option value="todo">To do</option><option value="in progress">Doing</option><option value="completed">Done</option></select></label><label>Owner<input name="owner" value={form.owner} onChange={handleChange} placeholder="Task owner" required /></label></div>
      <label className="upload-field">Project documents <input type="file" multiple accept=".pdf,.docx,.txt,.md,.csv,.png,.jpg,.jpeg,.webp" onChange={(e) => setFiles(Array.from(e.target.files || []))} /><small>Up to 5 files, 10 MB each. PDF, DOCX, TXT, CSV and images. Files are stored in Cloudinary.</small></label>
      {files.length > 0 && <div className="selected-files">{files.map((file) => <span key={`${file.name}-${file.size}`}>▤ {file.name}</span>)}</div>}
      {error && <p className="auth-error">{error}</p>}
      <div className="form-actions"><button type="button" className="secondary-button" onClick={() => navigate("/tasks")}>Cancel</button><button type="submit" className="primary-button" disabled={saving || form.title.trim().length < 3}>{saving ? "Saving..." : editing ? "Save changes" : "Save task"}</button></div>
    </form></div></section>;
}
