
import { useEffect, useState } from "react";

const API_URL = "http://localhost:3000/api/tasks";

const emptyForm = {
  title: "",
  description: "",
  owner: "",
  status: "todo"
};

function Tasks() {
  const [tasks, setTasks] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);

  // GET API - Fetch all tasks
  const getTasks = () => {
    setLoading(true);

    fetch(API_URL)
      .then((response) => {
        if (!response.ok) {
          throw new Error("Unable to load tasks");
        }
        return response.json();
      })
      .then((data) => setTasks(data))
      .catch(() => {
        alert("Could not connect to the backend. Check that the server is running.");
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    getTasks();
  }, []);

  // Handle form input changes
  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  // Open Add Task form
  const openAddForm = () => {
    setEditingId(null);
    setForm(emptyForm);
    setShowForm(true);
  };

  // GET API - Fetch task by ID
  const editTask = (id) => {
    fetch(`${API_URL}/${id}`)
      .then((response) => {
        if (!response.ok) {
          throw new Error("Task not found");
        }
        return response.json();
      })
      .then((task) => {
        setEditingId(task.id);

        setForm({
          title: task.title,
          description: task.description || "",
          owner: task.owner || "",
          status: task.status
        });

        setShowForm(true);
      })
      .catch(() => {
        alert("Unable to load this task.");
      });
  };

  // POST API - Add task
  // PUT API - Update task
  const saveTask = (e) => {
    e.preventDefault();

    const requestUrl = editingId
      ? `${API_URL}/${editingId}`
      : API_URL;

    const method = editingId ? "PUT" : "POST";

    fetch(requestUrl, {
      method,
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(form)
    })
      .then((response) => {
        if (!response.ok) {
          throw new Error("Unable to save task");
        }
        return response.json();
      })
      .then((data) => {
        if (editingId) {
          setTasks((previousTasks) =>
            previousTasks.map((task) =>
              task.id === editingId ? data.task : task
            )
          );
        } else {
          setTasks((previousTasks) => [
            ...previousTasks,
            data.task
          ]);
        }

        setShowForm(false);
        setEditingId(null);
        setForm(emptyForm);
      })
      .catch(() => {
        alert("Unable to save task. Please check the backend.");
      });
  };

  // DELETE API - Delete task
  const deleteTask = (id) => {
    if (!window.confirm("Are you sure you want to delete this task?")) {
      return;
    }

    fetch(`${API_URL}/${id}`, {
      method: "DELETE"
    })
      .then((response) => {
        if (!response.ok) {
          throw new Error("Unable to delete task");
        }
        return response.json();
      })
      .then(() => {
        setTasks((previousTasks) =>
          previousTasks.filter((task) => task.id !== id)
        );
      })
      .catch(() => {
        alert("Unable to delete task.");
      });
  };

  // Close form
  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm);
  };

  return (
    <section>

      {/* Page Heading */}
      <div className="page-heading">
        <div>
          <p className="eyebrow">WORKSPACE / TASKS</p>
          <h1>Task management</h1>
          <p className="page-subtitle">
            Create, organize and track your team's work.
          </p>
        </div>

        <button
          className="primary-button"
          onClick={openAddForm}
        >
          ＋ Add task
        </button>
      </div>

      {/* Task Statistics */}
      <div className="stats-row">

        <div className="stat-card">
          <span className="stat-label">Total tasks</span>
          <strong>{tasks.length}</strong>
          <span className="stat-foot">
            Across your workspace
          </span>
        </div>

        <div className="stat-card">
          <span className="stat-label">To do</span>
          <strong>
            {tasks.filter((task) => task.status === "todo").length}
          </strong>
          <span className="stat-foot">
            Waiting to start
          </span>
        </div>

        <div className="stat-card">
          <span className="stat-label">In progress</span>
          <strong>
            {tasks.filter((task) => task.status === "in progress").length}
          </strong>
          <span className="stat-foot">
            Currently active
          </span>
        </div>

      </div>

      {/* Add / Edit Task Form */}
      {showForm && (
        <div className="form-panel">

          <div className="form-heading">
            <div>
              <p className="eyebrow">
                {editingId ? "UPDATE DETAILS" : "NEW WORK ITEM"}
              </p>

              <h2>
                {editingId ? "Edit task" : "Add a task"}
              </h2>
            </div>

            <button
              className="icon-button"
              onClick={closeForm}
              aria-label="Close form"
            >
              ×
            </button>
          </div>

          <form onSubmit={saveTask} className="data-form">

            <label>
              Task title
              <input
                name="title"
                value={form.title}
                onChange={handleChange}
                placeholder="e.g. Prepare project report"
                required
              />
            </label>

            <label>
              Owner
              <input
                name="owner"
                value={form.owner}
                onChange={handleChange}
                placeholder="e.g. Alex"
                required
              />
            </label>

            <label className="full-field">
              Description
              <textarea
                name="description"
                value={form.description}
                onChange={handleChange}
                placeholder="Add a short description..."
                rows="3"
              />
            </label>

            {editingId && (
              <label>
                Status
                <select
                  name="status"
                  value={form.status}
                  onChange={handleChange}
                >
                  <option value="todo">To do</option>
                  <option value="in progress">In progress</option>
                  <option value="completed">Completed</option>
                </select>
              </label>
            )}

            {!editingId && (
              <p className="form-hint">
                New tasks are automatically created with status "todo".
              </p>
            )}

            <div className="form-actions full-field">

              <button
                type="button"
                className="secondary-button"
                onClick={closeForm}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="primary-button"
              >
                {editingId ? "Save changes" : "Create task"}
              </button>

            </div>

          </form>
        </div>
      )}

      {/* All Tasks Heading */}
      <div className="section-heading">
        <div>
          <h2>All tasks</h2>
          <p>Manage your current work items</p>
        </div>

        <span className="count-pill">
          {tasks.length} tasks
        </span>
      </div>

      {/* Task Cards */}
      {loading ? (
        <div className="empty-state">
          Loading tasks...
        </div>
      ) : tasks.length === 0 ? (
        <div className="empty-state">

          <div className="empty-icon">▦</div>

          <h3>No tasks yet</h3>

          <p>
            Create your first task to get started.
          </p>

          <button
            className="primary-button"
            onClick={openAddForm}
          >
            ＋ Add task
          </button>

        </div>
      ) : (
        <div className="card-grid">

          {tasks.map((task) => (

            <article className="task-card" key={task.id}>

              <div className="task-card-top">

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

              <h3>{task.title}</h3>

              <p className="task-description">
                {task.description || "No description added."}
              </p>

              {/* Edit and Delete Buttons */}
              <div className="card-actions">

                <button
                  className="secondary-button small-button"
                  onClick={() => editTask(task.id)}
                >
                  Edit
                </button>

                <button
                  className="danger-button small-button"
                  onClick={() => deleteTask(task.id)}
                >
                  Delete
                </button>

              </div>

            </article>

          ))}

        </div>
      )}

    </section>
  );
}

export default Tasks;
