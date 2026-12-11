import { NavLink, useNavigate } from "react-router-dom";
import { disconnectWorkspaceSocket } from "../lib/socket.js";
import { apiFetch } from "../lib/api.js";

export default function Navbar() {
  const navigate = useNavigate();

  const logout = () => {
    apiFetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    disconnectWorkspaceSocket();

    [
      "pulseworksLoggedIn",
      "pulseworksCurrentUser",
      "pulseworksRole",
      "pulseworksUserId"
    ].forEach((key) => localStorage.removeItem(key));

    navigate("/login");
  };

  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark">P</div>
        <div>
          <h2>PulseWorks</h2>
          <span>AI WORKSPACE</span>
        </div>
      </div>

      <div className="nav-label">WORKSPACE</div>

      <nav className="nav-links">
        <NavLink
          to="/tasks"
          end
          className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}
        >
          <span className="nav-icon">▦</span> Tasks
        </NavLink>

        <NavLink
          to="/users"
          className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}
        >
          <span className="nav-icon">♙</span> Users
        </NavLink>
      </nav>

      <div className="sidebar-bottom">
        <div className="online-dot" />
        <span>API workspace</span>
        <span className="online-text">Live</span>
      </div>

      <button className="logout-button" onClick={logout}>
        ↪ Log out
      </button>
    </aside>
  );
}
