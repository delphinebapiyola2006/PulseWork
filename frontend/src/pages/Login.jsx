import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiFetch } from "../lib/api.js";

export default function Login() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const handleSubmit = async (e) => {
    e.preventDefault(); setError(""); setBusy(true);
    try {
      const data = await apiFetch("/api/auth/login", { method: "POST", body: JSON.stringify(form) });
      localStorage.setItem("pulseworksLoggedIn", "true");
      localStorage.setItem("pulseworksCurrentUser", data.user.name);
      localStorage.setItem("pulseworksRole", data.user.role);
      localStorage.setItem("pulseworksUserId", data.user.id);
      navigate("/tasks");
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return <div className="auth-page"><div className="auth-card">
    <div className="auth-brand"><div className="brand-mark">P</div><span>PulseWorks AI</span></div>
    <h1>Welcome back</h1><p className="auth-subtitle">Sign in to your workspace</p>
    <form onSubmit={handleSubmit} className="auth-form">
      <label>Email<input type="email" name="email" value={form.email} onChange={handleChange} placeholder="name@college.edu" autoComplete="email" required /></label>
      <label>Password<input type="password" name="password" value={form.password} onChange={handleChange} placeholder="Enter your password" autoComplete="current-password" required /></label>
      {error && <p className="auth-error">{error}</p>}
      <button className="auth-submit" type="submit" disabled={busy}>{busy ? "Signing in..." : "Log in"}</button>
    </form>
    <p className="auth-switch">New here? <Link to="/signup">Create a workspace</Link></p>
  </div></div>;
}
