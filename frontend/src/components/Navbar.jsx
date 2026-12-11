import { NavLink } from "react-router-dom";

function Navbar() {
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
        <NavLink to="/tasks" className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>
          <span className="nav-icon">▦</span>
          Tasks
        </NavLink>
        <NavLink to="/users" className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>
          <span className="nav-icon">♙</span>
          Users
        </NavLink>
      </nav>

      <div className="sidebar-bottom">
        <div className="online-dot"></div>
        <span>API workspace</span>
        <span className="online-text">Local</span>
      </div>
    </aside>
  );
}

export default Navbar;
