
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { apiFetch } from "../lib/api.js";
import { connectWorkspaceSocket } from "../lib/socket.js";

export default function TaskDetail() {
  const { id } = useParams();
  const canManage = () => true;
  const navigate = useNavigate();

  const [task, setTask] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [summarizing, setSummarizing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await apiFetch(`/api/tasks/${id}`);
      setTask(data);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();

    const socket = connectWorkspaceSocket();
    if (!socket) return;

    const refresh = (event) => {
      if (Number(event.taskId) === Number(id)) {
        load();
      }
    };

    const events = [
      "task:updated",
      "task:document-added",
      "task:document-removed",
      "task:summary-generated"
    ];

    events.forEach((name) => socket.on(name, refresh));

    return () => {
      events.forEach((name) => socket.off(name, refresh));
    };
  }, [id, load]);

  const summarize = async () => {
    setSummarizing(true);
    setError("");

    try {
      const data = await apiFetch(`/api/tasks/${id}/summarize`, {
        method: "POST"
      });

      setTask(data.task);
    } catch (err) {
      setError(err.message);
    } finally {
      setSummarizing(false);
    }
  };

  const removeDocument = async (docId) => {
    if (!window.confirm("Remove this document from the task?")) return;

    try {
      const data = await apiFetch(
        `/api/tasks/${id}/documents/${docId}`,
        { method: "DELETE" }
      );

      setTask(data.task);
    } catch (err) {
      setError(err.message);
    }
  };

  const deleteTask = async () => {
    if (!window.confirm("Delete this task and its Cloudinary documents?")) {
      return;
    }

    try {
      await apiFetch(`/api/tasks/${id}`, {
        method: "DELETE"
      });

      navigate("/tasks");
    } catch (err) {
      setError(err.message);
    }
  };

  const isImage = (doc) => {
    return (
      doc.mimeType?.startsWith("image/") ||
      /\.(png|jpe?g|webp|gif)$/i.test(doc.originalName || "")
    );
  };

  if (loading) {
    return <div className="empty-state">Loading task report...</div>;
  }

  if (!task) {
    return (
      <div className="empty-state">
        {error || "Task not found"}
        <p>
          <Link to="/tasks">Back to tasks</Link>
        </p>
      </div>
    );
  }

  const images = (task.documents || []).filter(isImage);
  const otherDocuments = (task.documents || []).filter(
    (doc) => !isImage(doc)
  );

  return (
    <section className="detail-page">

      <div className="detail-header">
        <div>
          <p className="eyebrow">WORKSPACE / TASKS / REPORT</p>
          <h1>Task report</h1>
          <p className="page-subtitle">
            Task details, visual attachments and AI-generated progress report.
          </p>
        </div>

        <div className="detail-actions">
          <Link className="secondary-button link-button" to="/tasks">
            Back
          </Link>

          {canManage(task) && (
            <Link
              className="primary-button link-button"
              to={`/tasks/${task.id}/edit`}
            >
              Edit task
            </Link>
          )}

          {canManage(task) && (
            <button className="danger-button" onClick={deleteTask}>
              Delete
            </button>
          )}
        </div>
      </div>

      {error && <div className="error-banner">{error}</div>}

      <div className="detail-main">

        <div className="detail-content">

          <div className="wire-card-top">
            <span className="task-id">
              TASK-{String(task.id).padStart(3, "0")}
            </span>

            <span
              className={`status-badge ${
                task.status === "completed"
                  ? "completed"
                  : task.status === "in progress"
                  ? "progress"
                  : "todo"
              }`}
            >
              {task.status}
            </span>
          </div>

          <h2>{task.title}</h2>

          <div className="detail-description">
            <h3>Task description</h3>
            <p>
              {task.description ||
                "No description has been added for this task."}
            </p>
          </div>

          {/* IMAGE PREVIEWS */}

          {images.length > 0 && (
            <div className="report-section">
              <div className="section-heading">
                <div>
                  <h2>Task images</h2>
                  <p>Visual attachments uploaded for this task</p>
                </div>

                <span className="count-pill">
                  {images.length} images
                </span>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fill, minmax(170px, 1fr))",
                  gap: "16px"
                }}
              >
                {images.map((doc) => (
                  <div
                    key={doc._id}
                    style={{
                      border: "1px solid var(--border-color, #e5e7eb)",
                      borderRadius: "12px",
                      overflow: "hidden",
                      background: "var(--card-background, #fff)"
                    }}
                  >
                    <a
                      href={doc.secureUrl}
                      target="_blank"
                      rel="noreferrer"
                      title={`Open ${doc.originalName}`}
                    >
                      <img
                        src={doc.secureUrl}
                        alt={doc.originalName}
                        loading="lazy"
                        style={{
                          width: "100%",
                          height: "150px",
                          objectFit: "cover",
                          display: "block"
                        }}
                      />
                    </a>

                    <div style={{ padding: "10px" }}>
                      <strong
                        style={{
                          display: "block",
                          fontSize: "13px",
                          overflowWrap: "anywhere"
                        }}
                      >
                        {doc.originalName}
                      </strong>

                      <small>
                        {(doc.bytes / 1024).toFixed(1)} KB
                      </small>

                      {canManage(task) && (
                        <button
                          className="text-danger"
                          onClick={() => removeDocument(doc._id)}
                          style={{ display: "block", marginTop: "8px" }}
                        >
                          Remove image
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* OTHER DOCUMENTS */}

          <div className="report-section">
            <div className="section-heading">
              <div>
                <h2>Project documents</h2>
                <p>Files stored in Cloudinary</p>
              </div>

              <span className="count-pill">
                {otherDocuments.length} files
              </span>
            </div>

            {otherDocuments.length > 0 ? (
              <div className="document-list">
                {otherDocuments.map((doc) => (
                  <div className="document-item" key={doc._id}>
                    <span className="document-icon">▤</span>

                    <div className="document-info">
                      <strong>{doc.originalName}</strong>
                      <small>
                        {(doc.bytes / 1024).toFixed(1)} KB ·{" "}
                        {new Date(doc.uploadedAt).toLocaleDateString()}
                      </small>
                    </div>

                    <a
                      href={doc.secureUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open
                    </a>

                    {canManage(task) && (
                      <button
                        className="text-danger"
                        onClick={() => removeDocument(doc._id)}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted-text">
                No other documents uploaded.
              </p>
            )}

            {!task.documents?.length && (
              <p className="muted-text">
                No attachments uploaded yet.{" "}
                <Link to={`/tasks/${task.id}/edit`}>
                  Edit task
                </Link>{" "}
                to attach files.
              </p>
            )}
          </div>

          {/* AI SUMMARY */}

          <div className="report-section ai-report">
            <div className="section-heading">
              <div>
                <p className="eyebrow">PULSEWORKS AI</p>
                <h2>AI task summary</h2>
                <p>
                  Professional report generated from task details and
                  supported document text.
                </p>
              </div>

              <button
                className="primary-button"
                onClick={summarize}
                disabled={
                  !canManage(task) ||
                  summarizing ||
                  !(task.description || task.documents?.length)
                }
              >
                {summarizing
                  ? "Generating..."
                  : task.aiSummary
                  ? "Regenerate summary"
                  : "✦ Generate summary"}
              </button>
            </div>

            {task.aiSummary ? (
              <div className="ai-summary">
                {task.aiSummary.split("\n").map((line, index) => {
                  const trimmed = line.trim();

                  if (!trimmed) {
                    return <div key={index} style={{ height: "8px" }} />;
                  }

                  if (/^\d+\.\s/.test(trimmed)) {
                    return (
                      <h3 key={index} style={{ marginTop: "18px" }}>
                        {trimmed.replace(/^\d+\.\s*/, "")}
                      </h3>
                    );
                  }

                  if (
                    /^[A-Z][A-Z\s&-]{2,}:?$/.test(trimmed) ||
                    /^\*\*.*\*\*$/.test(trimmed)
                  ) {
                    return (
                      <h3 key={index}>
                        {trimmed.replace(/\*\*/g, "").replace(/:$/, "")}
                      </h3>
                    );
                  }

                  if (/^[-*•]\s/.test(trimmed)) {
                    return (
                      <p key={index} style={{ paddingLeft: "12px" }}>
                        • {trimmed.replace(/^[-*•]\s*/, "")}
                      </p>
                    );
                  }

                  return <p key={index}>{trimmed}</p>;
                })}

                <small>
                  Last generated:{" "}
                  {task.summaryUpdatedAt
                    ? new Date(task.summaryUpdatedAt).toLocaleString()
                    : "—"}
                </small>
              </div>
            ) : (
              <div className="summary-placeholder">
                No AI summary yet. Add task details or a supported
                text-based document, then generate a summary.
              </div>
            )}
          </div>
        </div>

        {/* TASK INFORMATION */}

        <aside className="detail-side-panel">
          <h3>Task information</h3>

          <div className="detail-info-row">
            <span>Task ID</span>
            <strong>#{task.id}</strong>
          </div>

          <div className="detail-info-row">
            <span>Assigned to</span>
            <strong>{task.owner}</strong>
          </div>

          <div className="detail-info-row">
            <span>Status</span>
            <strong>{task.status}</strong>
          </div>

          <div className="detail-info-row">
            <span>Created</span>
            <strong>
              {task.createdAt
                ? new Date(task.createdAt).toLocaleDateString()
                : "—"}
            </strong>
          </div>

          <div className="detail-info-row">
            <span>Last updated</span>
            <strong>
              {task.updatedAt
                ? new Date(task.updatedAt).toLocaleDateString()
                : "—"}
            </strong>
          </div>

          <div className="detail-info-row">
            <span>Attachments</span>
            <strong>{task.documents?.length || 0}</strong>
          </div>

          <div className="detail-info-row">
            <span>Images</span>
            <strong>{images.length}</strong>
          </div>
        </aside>
      </div>
    </section>
  );
}
