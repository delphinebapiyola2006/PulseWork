import { Navigate, Route, Routes } from "react-router-dom";
import Navbar from "./components/Navbar.jsx";
import Tasks from "./pages/Tasks.jsx";
import Users from "./pages/Users.jsx";
import Login from "./pages/Login.jsx";
import Signup from "./pages/Signup.jsx";
import CreateTask from "./pages/CreateTask.jsx";
import TaskDetail from "./pages/TaskDetail.jsx";

function ProtectedRoute({ children }) {
  const loggedIn = localStorage.getItem("pulseworksLoggedIn") === "true";
  return loggedIn ? children : <Navigate to="/login" replace />;
}
function PublicRoute({ children }) {
  const loggedIn = localStorage.getItem("pulseworksLoggedIn") === "true";
  return loggedIn ? <Navigate to="/tasks" replace /> : children;
}
function WorkspaceLayout({ children }) {
  return <div className="app-shell"><Navbar /><main className="main-content">{children}</main></div>;
}
export default function App() {
  return <Routes>
    <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
    <Route path="/signup" element={<PublicRoute><Signup /></PublicRoute>} />
    <Route path="/" element={<Navigate to="/tasks" replace />} />
    <Route path="/tasks" element={<ProtectedRoute><WorkspaceLayout><Tasks /></WorkspaceLayout></ProtectedRoute>} />
    <Route path="/tasks/new" element={<ProtectedRoute><WorkspaceLayout><CreateTask /></WorkspaceLayout></ProtectedRoute>} />
    <Route path="/tasks/:id/edit" element={<ProtectedRoute><WorkspaceLayout><CreateTask /></WorkspaceLayout></ProtectedRoute>} />
    <Route path="/tasks/:id" element={<ProtectedRoute><WorkspaceLayout><TaskDetail /></WorkspaceLayout></ProtectedRoute>} />
    <Route path="/users" element={<ProtectedRoute><WorkspaceLayout><Users /></WorkspaceLayout></ProtectedRoute>} />
    <Route path="*" element={<Navigate to="/tasks" replace />} />
  </Routes>;
}
