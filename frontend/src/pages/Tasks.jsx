
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiFetch } from "../lib/api.js";
import { connectWorkspaceSocket } from "../lib/socket.js";

export default function Tasks() {
  const navigate = useNavigate();

  const [tasks, setTasks] = useState([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [socketState, setSocketState] = useState("connecting");

  const getTasks = useCallback(async () => {
    try {
      const data = await apiFetch("/api/tasks");
      setTasks(Array.isArray(data) ? data : data.tasks || []);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    getTasks();

    const socket = connectWorkspaceSocket();

    if (!socket) {
      setSocketState("offline");
      return;
    }

    const connected = () => setSocketState("connected");
    const disconnected = () => setSocketState("offline");

    const refreshTasks = () => getTasks();

    socket.on("connect", connected);
    socket.on("disconnect", disconnected);
    socket.on("connect_error", disconnected);

    [
      "task:created",
      "task:updated",
      "task:deleted",
      "task:document-added",
      "task:document-removed",
      "task:summary-generated"
    ].forEach((event) => socket.on(event, refreshTasks));

    if (socket.connected) {
      setSocketState("connected");
    }

    return () => {
      socket.off("connect", connected);
      socket.off("disconnect", disconnected);
      socket.off("connect_error", disconnected);

      [
        "task:created",
        "task:updated",
        "task:deleted",
        "task:document-added",
        "task:document-removed",
        "task:summary-generated"
      ].forEach((event) => socket.off(event, refreshTasks));
    };
  }, [getTasks]);

  const deleteTask = async (id) => {
    if (
      !window.confirm(
        "Are you sure you want to delete this task and its uploaded documents?"
      )
    ) {
      return;
    }

    try {
      await apiFetch(`/api/tasks/${id}`, {
        method: "DELETE"
      });

      setTasks((items) =>
        items.filter((task) => task.id !== id)
      );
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

  const filtered = tasks.filter(
    (task) => filter === "all" || task.status === filter
  );

  const count = (status) =>
    tasks.filter((task) => task.status === status).length;

  return (
    <section>
      <div className="workspace-topbar">
        <strong>PulseWorks</strong>

        <span className={`live-indicator ${socketState}`}>
          <i />
          {socketState === "connected" ? "Live" : "Offline"}
        </span>
      </div>

      <div className="tasks-layout-heading">
        <div>
          <p className="eyebrow">WORKSPACE / TASKS</p>
          <h1>Tasks</h1>
          <p className="page-subtitle">
            Plan work, manage documents and review AI reports.
          </p>
        </div>

        <button
          className="primary-button"
          onClick={() => navigate("/tasks/new")}
        >
          ＋ New Task
        </button>
      </div>

      {/* TASK STATISTICS */}

      <div className="stats-row">
        <div className="stat-card">
          <span className="stat-label">Total tasks</span>
          <strong>{tasks.length}</strong>
          <span className="stat-foot">Workspace tasks</span>
        </div>

        <div className="stat-card">
          <span className="stat-label">To do</span>
          <strong>{count("todo")}</strong>
          <span className="stat-foot">Waiting to start</span>
        </div>

        <div className="stat-card">
          <span className="stat-label">Completed</span>
          <strong>{count("completed")}</strong>
          <span className="stat-foot">Finished tasks</span>
        </div>
      </div>

      {/* FILTERS */}

      <div className="task-filters">
        {[
          { value: "all", label: "All" },
          { value: "todo", label: "To do" },
          { value: "in progress", label: "Doing" },
          { value: "completed", label: "Done" }
        ].map((item) => (
          <button
            key={item.value}
            className={
              filter === item.value
                ? "filter-button selected"
                : "filter-button"
            }
            onClick={() => setFilter(item.value)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error && <div className="error-banner">{error}</div>}

      {/* TASK CARDS */}

      {loading ? (
        <div className="empty-state">Loading tasks...</div>
      ) : filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">▦</div>
          <h3>No tasks found</h3>
          <p>Create your first task to get started.</p>

          <button
            className="primary-button"
            onClick={() => navigate("/tasks/new")}
          >
            ＋ New Task
          </button>
        </div>
      ) : (
        <div className="wire-task-grid">
          {filtered.map((task) => {
            const documents = task.documents || [];

            const images = documents.filter(isImage);
            const otherDocuments = documents.filter(
              (doc) => !isImage(doc)
            );

            return (
              <article className="wire-task-card" key={task.id}>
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
                    {task.status === "in progress"
                      ? "Doing"
                      : task.status === "completed"
                      ? "Done"
                      : "To do"}
                  </span>
                </div>

                <h3>{task.title}</h3>

                {/* IMAGE PREVIEWS */}

                {images.length > 0 && (
                  <div
                    className="task-card-image-grid"
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        images.length === 1
                          ? "1fr"
                          : "repeat(2, minmax(0, 1fr))",
                      gap: "8px",
                      margin: "14px 0",
                      overflow: "hidden",
                      borderRadius: "12px"
                    }}
                  >
                    {images.slice(0, 2).map((doc) => (
                      <a
                        key={doc._id}
                        href={doc.secureUrl}
                        target="_blank"
                        rel="noreferrer"
                        title={`View ${doc.originalName}`}
                        style={{
                          display: "block",
                          position: "relative"
                        }}
                      >
                        <img
                          src={doc.secureUrl}
                          alt={doc.originalName}
                          loading="lazy"
                          style={{
                            width: "100%",
                            height: "150px",
                            objectFit: "cover",
                            display: "block",
                            borderRadius: "10px"
                          }}
                          onError={(event) => {
                            event.currentTarget.style.display = "none";
                          }}
                        />
                      </a>
                    ))}
                  </div>
                )}

                {images.length > 2 && (
                  <small className="muted-text">
                    +{images.length - 2} more images
                  </small>
                )}

                {images.length > 0 && (
                  <p className="muted-text">
                    <span>▧</span> {images.length} image
                    {images.length !== 1 ? "s" : ""} attached
                  </p>
                )}

                <div className="wire-status-lines">
                  <span
                    className={
                      task.status === "completed"
                        ? "line-green"
                        : "line-blue"
                    }
                  />
                  <span className="line-gold" />
                </div>

                <p className="wire-description">
                  {task.description || "No description added."}
                </p>

                <p className="muted-text task-owner-label">
                  Assigned to: {task.owner || "Not assigned"}
                </p>

                {/* ATTACHMENT INFORMATION */}

                <div className="task-card-meta">
                  <span>
                    ▤ {documents.length} attachments
                  </span>

                  <span>
                    {task.aiSummary
                      ? "✦ AI summary ready"
                      : "AI summary pending"}
                  </span>
                </div>

                {otherDocuments.length > 0 && (
                  <div className="task-documents-preview">
                    {otherDocuments.slice(0, 2).map((doc) => (
                      <a
                        key={doc._id}
                        href={doc.secureUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        ▤ {doc.originalName}
                      </a>
                    ))}

                    {otherDocuments.length > 2 && (
                      <small>
                        +{otherDocuments.length - 2} more documents
                      </small>
                    )}
                  </div>
                )}

                {/* CARD ACTIONS */}

                <div className="wire-card-actions">
                  <Link to={`/tasks/${task.id}`}>
                    View report
                  </Link>

                  <div className="card-action-links">
                    <Link to={`/tasks/${task.id}/edit`}>
                      Edit
                    </Link>

                    <button onClick={() => deleteTask(task.id)}>
                      Delete
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
