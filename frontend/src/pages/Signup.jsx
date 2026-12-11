import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiFetch } from "../lib/api.js";

export default function Signup() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "", confirmPassword: "" });
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const handleSubmit = async (e) => {
    e.preventDefault(); setError("");
    if (form.password !== form.confirmPassword) return setError("Passwords do not match");
    setBusy(true);
    try {
      const data = await apiFetch("/api/auth/signup", { method: "POST", body: JSON.stringify({ name: form.name, email: form.email, password: form.password }) });
      localStorage.setItem("pulseworksLoggedIn", "true");
      localStorage.setItem("pulseworksCurrentUser", data.user.name); localStorage.setItem("pulseworksRole", data.user.role);
      localStorage.setItem("pulseworksUserId", data.user.id);
      navigate("/tasks");
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return <div className="auth-page"><div className="auth-card signup-card">
    <div className="auth-brand"><div className="brand-mark">P</div><span>PulseWorks AI</span></div>
    <h1>Create workspace</h1><p className="auth-subtitle">Set up your PulseWorks account</p>
    <form onSubmit={handleSubmit} className="auth-form">
      <label>Full name<input name="name" value={form.name} onChange={handleChange} placeholder="Your name" autoComplete="name" required /></label>
      <label>Email<input type="email" name="email" value={form.email} onChange={handleChange} placeholder="name@college.edu" autoComplete="email" required /></label>
      <label>Password<input type="password" name="password" value={form.password} onChange={handleChange} placeholder="At least 8 characters" minLength="8" autoComplete="new-password" required /></label>
      <label>Confirm password<input type="password" name="confirmPassword" value={form.confirmPassword} onChange={handleChange} placeholder="Re-enter password" minLength="8" autoComplete="new-password" required /></label>
      {error && <p className="auth-error">{error}</p>}
      <button className="auth-submit" type="submit" disabled={busy}>{busy ? "Creating..." : "Create account"}</button>
    </form>
    <p className="auth-switch">Already have an account? <Link to="/login">Log in</Link></p>
    <p className="auth-note">Your account joins the shared PulseWorks workspace.</p>
  </div></div>;
}
