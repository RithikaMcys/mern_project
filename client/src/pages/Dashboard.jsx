import React from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Activity,
  LayoutDashboard,
  CheckSquare,
  FolderKanban,
  BrainCircuit,
  Bell,
  Users,
  LogOut,
  Plus,
} from "lucide-react";
import "./Dashboard.css";

export default function Dashboard() {
  const navigate = useNavigate();

  const user = JSON.parse(localStorage.getItem("pulseworksUser") || "{}");

  const logout = () => {
    localStorage.removeItem("pulseworksUser");
    navigate("/login");
  };

  return (
    <div className="dashboard-layout">
      <aside className="dashboard-sidebar">
        <Link to="/" className="dashboard-brand">
          <Activity /> PULSEWORKS
        </Link>

        <p className="sidebar-label">WORKSPACE</p>
        <a className="sidebar-active"><LayoutDashboard /> Overview</a>
        <a><CheckSquare /> My Tasks</a>
        <a><FolderKanban /> Projects</a>
        <a><Users /> Team Members</a>

        <p className="sidebar-label">INTELLIGENCE</p>
        <a><BrainCircuit /> AI Assistant</a>
        <a><Bell /> Notifications</a>

        <button className="sidebar-logout" onClick={logout}>
          <LogOut /> Logout
        </button>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-header">
          <div>
            <span>WORKSPACE / OVERVIEW</span>
            <h2>Dashboard</h2>
          </div>
          <div className="dashboard-user">
            <div className="user-avatar">
              {(user.name || user.email || "U").charAt(0).toUpperCase()}
            </div>
            <div>
              <strong>{user.name || "Workspace Member"}</strong>
              <small>{user.email || ""}</small>
            </div>
          </div>
        </header>

        <section className="welcome-banner">
          <div>
            <span>YOUR WORKSPACE</span>
            <h1>Welcome back, {user.name || "Member"}!</h1>
            <p>Let's make today productive and meaningful.</p>
          </div>
          <BrainCircuit size={65} />
        </section>

        <section className="dashboard-stats">
          <div className="stat-card">
            <span>Total Tasks</span>
            <h2>24</h2>
            <small>Across your workspace</small>
          </div>
          <div className="stat-card">
            <span>In Progress</span>
            <h2>08</h2>
            <small>Currently active</small>
          </div>
          <div className="stat-card">
            <span>Completed</span>
            <h2>12</h2>
            <small>Successfully finished</small>
          </div>
          <div className="stat-card">
            <span>Projects</span>
            <h2>05</h2>
            <small>Workspace projects</small>
          </div>
        </section>

        <section className="dashboard-content">
          <div className="dashboard-panel">
            <div className="panel-heading">
              <div>
                <span>WORK MANAGEMENT</span>
                <h3>Recent Tasks</h3>
              </div>
              <button className="add-task-button">
                <Plus size={17} /> Add Task
              </button>
            </div>

            <div className="dashboard-task">
              <div><strong>Review security documentation</strong><small>High priority</small></div>
              <span className="status-progress">In Progress</span>
            </div>

            <div className="dashboard-task">
              <div><strong>Prepare project presentation</strong><small>Medium priority</small></div>
              <span className="status-pending">Pending</span>
            </div>

            <div className="dashboard-task">
              <div><strong>Update team workspace</strong><small>Low priority</small></div>
              <span className="status-completed">Completed</span>
            </div>
          </div>

          <div className="dashboard-panel ai-insight">
            <BrainCircuit size={30} />
            <span>AI PRODUCTIVITY</span>
            <h3>Your workspace assistant</h3>
            <p>
              Get task summaries, document answers and productivity insights
              from one intelligent assistant.
            </p>
            <button>Explore AI Assistant <Plus size={16} /></button>
          </div>
        </section>
      </main>
    </div>
  );
}