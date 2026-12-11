
import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api.js";
import { connectWorkspaceSocket } from "../lib/socket.js";

const emptyForm = {
  name: "",
  email: "",
  username: "",
  password: ""
};

function getTaskList(data) {
  if (Array.isArray(data)) return data;
  return data?.tasks || [];
}


function isAssignedToUser(task, user) {
  const owner = (task.owner || "").trim().toLowerCase();

  return [
    user.name,
    user.email,
    user.username
  ]
    .filter(Boolean)
    .some(
      (identity) =>
        owner === identity.trim().toLowerCase()
    );
}

export default function Users() {
  const [users, setUsers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const getData = async () => {
    try {
      const [userData, taskData] = await Promise.all([
        apiFetch("/api/users"),
        apiFetch("/api/tasks")
      ]);

      setUsers(Array.isArray(userData) ? userData : userData.users || []);
      setTasks(getTaskList(taskData));
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    getData();

    const socket = connectWorkspaceSocket();
    if (!socket) return;

    const refresh = () => getData();

    [
      "user:created",
      "user:updated",
      "user:deleted",
      "task:created",
      "task:updated",
      "task:deleted"
    ].forEach((event) => socket.on(event, refresh));

    return () => {
      [
        "user:created",
        "user:updated",
        "user:deleted",
        "task:created",
        "task:updated",
        "task:deleted"
      ].forEach((event) => socket.off(event, refresh));
    };
  }, []);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const openAdd = () => {
    setEditingId(null);
    setForm(emptyForm);
    setError("");
    setShowForm(true);
  };

  const editUser = (user) => {
    setEditingId(user.id ?? user._id);
    setForm({
      name: user.name || "",
      email: user.email || "",
      username: user.username || "",
      password: ""
    });
    setError("");
    setShowForm(true);
  };

  const saveUser = async (e) => {
    e.preventDefault();
    setError("");

    try {
      const payload = { ...form };
      if (editingId && !payload.password) delete payload.password;

      const data = await apiFetch(
        editingId ? `/api/users/${editingId}` : "/api/users",
        {
          method: editingId ? "PUT" : "POST",
          body: JSON.stringify(payload)
        }
      );

      await getData();
      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm);
    } catch (err) {
      setError(err.message);
    }
  };

  const deleteUser = async (user) => {
    if (!window.confirm(`Delete ${user.name} from this workspace?`)) return;

    try {
      await apiFetch(`/api/users/${user.id ?? user._id}`, {
        method: "DELETE"
      });
      await getData();
    } catch (err) {
      setError(err.message);
    }
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm);
  };

  return (
    <section>
      <div className="page-heading">
        <div>
          <p className="eyebrow">WORKSPACE / USERS</p>
          <h1>Team members</h1>
          <p className="page-subtitle">
            View and manage everyone in your PulseWorks workspace.
          </p>
        </div>

        <button className="primary-button" onClick={openAdd}>
          ＋ Add user
        </button>
      </div>

      <div className="stats-row users-stats">
        <div className="stat-card">
          <span className="stat-label">Total users</span>
          <strong>{users.length}</strong>
          <span className="stat-foot">Workspace accounts</span>
        </div>
      </div>

      {error && <div className="error-banner">{error}</div>}

      {showForm && (
        <div className="form-panel">
          <div className="form-heading">
            <div>
              <p className="eyebrow">
                {editingId ? "UPDATE MEMBER" : "NEW MEMBER"}
              </p>
              <h2>{editingId ? "Edit user" : "Add a user"}</h2>
            </div>
            <button
              className="icon-button"
              onClick={closeForm}
              aria-label="Close form"
            >
              ×
            </button>
          </div>

          <form onSubmit={saveUser} className="data-form">
            <label>
              Full name
              <input
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="Enter full name"
                required
              />
            </label>

            <label>
              Email address
              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                placeholder="name@example.com"
                required
              />
            </label>

            <label>
              Username
              <input
                name="username"
                value={form.username}
                onChange={handleChange}
                placeholder="Choose a username"
                required
              />
            </label>

            <label>
              {editingId ? "New password (optional)" : "Temporary password"}
              <input
                type="password"
                name="password"
                value={form.password}
                onChange={handleChange}
                placeholder="At least 8 characters"
                minLength="8"
                required={!editingId}
              />
            </label>

            <div className="form-actions full-field">
              <button
                type="button"
                className="secondary-button"
                onClick={closeForm}
              >
                Cancel
              </button>
              <button type="submit" className="primary-button">
                {editingId ? "Save changes" : "Create user"}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="section-heading">
        <div>
          <h2>All users</h2>
          <p>Workspace member directory</p>
        </div>
        <span className="count-pill">{users.length} users</span>
      </div>

      {loading ? (
        <div className="empty-state">Loading users...</div>
      ) : users.length === 0 ? (
        <div className="empty-state">
          <h3>No users yet</h3>
          <p>Add the first workspace member.</p>
          <button className="primary-button" onClick={openAdd}>
            ＋ Add user
          </button>
        </div>
      ) : (
        <div className="card-grid user-grid">
          {users.map((user) => {
            const taskCount = tasks.filter((task) =>
              isAssignedToUser(task, user)
            ).length;

            return (
              <article
                className="user-card"
                key={user.id ?? user._id}
              >
                <div className="user-avatar">
                  {(user.name || "U").charAt(0).toUpperCase()}
                </div>

                <span className="user-id">WORKSPACE MEMBER</span>
                <h3>{user.name}</h3>
                <p className="user-username">
                  @{user.username || "member"}
                </p>

                <div className="user-email">{user.email}</div>

                <div className="user-task-count">
                  <span>Assigned tasks</span>
                  <strong>{taskCount}</strong>
                </div>

                <span className="role-pill">Workspace account</span>

                <div className="card-actions">
                  <button
                    className="secondary-button small-button"
                    onClick={() => editUser(user)}
                  >
                    Edit
                  </button>
                  <button
                    className="danger-button small-button"
                    onClick={() => deleteUser(user)}
                  >
                    Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
