
import { useEffect, useState } from "react";

const API_URL = "http://localhost:3000/api/users";

const emptyForm = {
  name: "",
  email: "",
  username: ""
};

function Users() {
  const [users, setUsers] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [searchId, setSearchId] = useState("");

  // GET API - Fetch all users
  const getUsers = () => {
    setLoading(true);

    fetch(API_URL)
      .then((response) => {
        if (!response.ok) {
          throw new Error("Unable to load users");
        }
        return response.json();
      })
      .then((data) => setUsers(data))
      .catch(() => {
        setMessage("Could not connect to the backend. Check that the server is running.");
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    getUsers();
  }, []);

  // Handle input changes
  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  // Open Add User form
  const openAddForm = () => {
    setEditingId(null);
    setForm(emptyForm);
    setShowForm(true);
    setMessage("");
  };

  // Open Update User form
  const editUser = (user) => {
    setEditingId(user.id);

    setForm({
      name: user.name,
      email: user.email,
      username: user.username
    });

    setShowForm(true);
    setMessage("");
  };

  // POST API - Add user
  // PUT API - Update user
  const saveUser = (e) => {
    e.preventDefault();

    const url = editingId
      ? `${API_URL}/${editingId}`
      : API_URL;

    const method = editingId ? "PUT" : "POST";

    fetch(url, {
      method,
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(form)
    })
      .then((response) => {
        if (!response.ok) {
          throw new Error("Unable to save user");
        }
        return response.json();
      })
      .then((data) => {
        if (editingId) {
          setUsers((previousUsers) =>
            previousUsers.map((user) =>
              user.id === editingId ? data.user : user
            )
          );

          setMessage("User updated successfully.");
        } else {
          setUsers((previousUsers) => [
            ...previousUsers,
            data.user
          ]);

          setMessage("User added successfully.");
        }

        setShowForm(false);
        setEditingId(null);
        setForm(emptyForm);
      })
      .catch(() => {
        setMessage("Unable to save user. Please check the backend.");
      });
  };

  // DELETE API - Delete user
  const deleteUser = (id) => {
    if (!window.confirm("Are you sure you want to delete this user?")) {
      return;
    }

    fetch(`${API_URL}/${id}`, {
      method: "DELETE"
    })
      .then((response) => {
        if (!response.ok) {
          throw new Error("Unable to delete user");
        }
        return response.json();
      })
      .then(() => {
        setUsers((previousUsers) =>
          previousUsers.filter((user) => user.id !== id)
        );

        setMessage("User deleted successfully.");
      })
      .catch(() => {
        setMessage("Unable to delete user.");
      });
  };

  // Close form
  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm);
  };

  // Search users by ID
  const filteredUsers = users.filter((user) =>
    searchId.trim() === ""
      ? true
      : String(user.id) === searchId.trim()
  );

  return (
    <section>

      <div className="page-heading">
        <div>
          <p className="eyebrow">WORKSPACE / USERS</p>
          <h1>Team members</h1>
          <p className="page-subtitle">
            View and manage the people in your workspace.
          </p>
        </div>

        <button
          className="primary-button"
          onClick={openAddForm}
        >
          ＋ Add user
        </button>
      </div>

      <div className="stats-row users-stats">
        <div className="stat-card">
          <span className="stat-label">Total users</span>
          <strong>{users.length}</strong>
          <span className="stat-foot">Registered members</span>
        </div>
      </div>

      {message && (
        <div className="notice">
          {message}
        </div>
      )}

      {showForm && (
        <div className="form-panel">

          <div className="form-heading">
            <div>
              <p className="eyebrow">
                {editingId ? "UPDATE MEMBER" : "NEW MEMBER"}
              </p>

              <h2>
                {editingId ? "Edit user" : "Add a user"}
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

          <form onSubmit={saveUser} className="data-form">

            <label>
              Full name
              <input
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="e.g. Priya Kumar"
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

            <label className="full-field">
              Username
              <input
                name="username"
                value={form.username}
                onChange={handleChange}
                placeholder="e.g. priyak"
                required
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

              <button
                type="submit"
                className="primary-button"
              >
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

        <span className="count-pill">
          {filteredUsers.length} users
        </span>
      </div>

      {/* Search by User ID */}
      <div className="search-box">
        <input
          type="number"
          min="1"
          placeholder="Search users by ID (e.g. 1, 2, 3)..."
          value={searchId}
          onChange={(e) => setSearchId(e.target.value)}
        />
      </div>

      {loading ? (
        <div className="empty-state">
          Loading users...
        </div>
      ) : users.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">♙</div>
          <h3>No users yet</h3>
          <p>Add a member to your workspace.</p>

          <button
            className="primary-button"
            onClick={openAddForm}
          >
            ＋ Add user
          </button>
        </div>
      ) : filteredUsers.length === 0 ? (
        <div className="empty-state">
          <h3>No matching users found</h3>
          <p>Try searching with another user ID.</p>
        </div>
      ) : (
        <div className="card-grid user-grid">

          {filteredUsers.map((user) => (

            <article className="user-card" key={user.id}>

              <div className="user-avatar">
                {user.name.charAt(0).toUpperCase()}
              </div>

              <span className="user-id">
                MEMBER #{user.id}
              </span>

              <h3>{user.name}</h3>

              <p className="user-username">
                @{user.username}
              </p>

              <div className="user-email">
                {user.email}
              </div>

              <div className="card-actions">

                <button
                  className="secondary-button small-button"
                  onClick={() => editUser(user)}
                >
                  Edit
                </button>

                <button
                  className="danger-button small-button"
                  onClick={() => deleteUser(user.id)}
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

export default Users;
