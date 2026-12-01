import React, { useEffect, useMemo, useState } from "react";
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
  Search,
  Pencil,
  Trash2,
  X,
  ClipboardList,
} from "lucide-react";

import "./Dashboard.css";

const initialTasks = [
  {
    id: 1,
    title: "Review security documentation",
    description: "Review the latest security documents.",
    priority: "High",
    status: "In Progress",
  },
  {
    id: 2,
    title: "Prepare project presentation",
    description: "Complete the project presentation.",
    priority: "Medium",
    status: "Pending",
  },
  {
    id: 3,
    title: "Update team workspace",
    description: "Update the workspace information.",
    priority: "Low",
    status: "Completed",
  },
];

const emptyForm = {
  title: "",
  description: "",
  priority: "Medium",
  status: "Pending",
};

export default function Dashboard() {
  const navigate = useNavigate();

  const user = JSON.parse(
    localStorage.getItem("pulseworksUser") || "{}"
  );

  const [tasks, setTasks] = useState(() => {
    try {
      const saved = localStorage.getItem("pulseworksTasks");
      return saved ? JSON.parse(saved) : initialTasks;
    } catch {
      return initialTasks;
    }
  });

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("All");

  useEffect(() => {
    localStorage.setItem("pulseworksTasks", JSON.stringify(tasks));
  }, [tasks]);

  const logout = () => {
    localStorage.removeItem("pulseworksUser");
    localStorage.removeItem("pulseworks_token");
    navigate("/login", { replace: true });
  };

  // Dashboard statistics
  const totalTasks = tasks.length;

  const inProgressTasks = tasks.filter(
    (task) => task.status === "In Progress"
  ).length;

  const completedTasks = tasks.filter(
    (task) => task.status === "Completed"
  ).length;

  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      const matchesStatus =
        filterStatus === "All" || task.status === filterStatus;
      const searchText = search.trim().toLowerCase();
      const matchesSearch =
        !searchText ||
        task.title.toLowerCase().includes(searchText) ||
        task.description.toLowerCase().includes(searchText);

      return matchesStatus && matchesSearch;
    });
  }, [tasks, search, filterStatus]);

  const openAddTask = () => {
    setEditingId(null);
    setForm(emptyForm);
    setShowModal(true);
  };

  const openEditTask = (task) => {
    setEditingId(task.id);
    setForm({
      title: task.title,
      description: task.description,
      priority: task.priority,
      status: task.status,
    });
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingId(null);
    setForm(emptyForm);
  };

  const saveTask = (event) => {
    event.preventDefault();

    if (!form.title.trim()) return;

    if (editingId !== null) {
      setTasks((currentTasks) =>
        currentTasks.map((task) =>
          task.id === editingId
            ? { ...task, ...form, title: form.title.trim(), description: form.description.trim() }
            : task
        )
      );
    } else {
      setTasks((currentTasks) => [
        ...currentTasks,
        {
          id: Date.now(),
          ...form,
          title: form.title.trim(),
          description: form.description.trim(),
        },
      ]);
    }

    closeModal();
  };

  const deleteTask = (taskId) => {
    setTasks((currentTasks) =>
      currentTasks.filter((task) => task.id !== taskId)
    );
  };

  const updateTaskStatus = (taskId, status) => {
    setTasks((currentTasks) =>
      currentTasks.map((task) =>
        task.id === taskId ? { ...task, status } : task
      )
    );
  };

  return (
    <div className="dashboard-layout">
      <aside className="dashboard-sidebar">
        <Link to="/dashboard" className="dashboard-brand">
          <Activity /> PULSEWORKS
        </Link>

        <p className="sidebar-label">WORKSPACE</p>
        <Link to="/dashboard" className="sidebar-active">
          <LayoutDashboard /> Overview
        </Link>
        <Link to="/dashboard">
          <CheckSquare /> My Tasks
        </Link>
        <Link to="/dashboard">
          <FolderKanban /> Projects
        </Link>
        <Link to="/dashboard">
          <Users /> Team Members
        </Link>

        <p className="sidebar-label">INTELLIGENCE</p>
        <Link to="/dashboard">
          <BrainCircuit /> AI Assistant
        </Link>
        <Link to="/dashboard">
          <Bell /> Notifications
        </Link>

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
            <h2>{totalTasks}</h2>
            <small>Across your workspace</small>
          </div>
          <div className="stat-card">
            <span>In Progress</span>
            <h2>{inProgressTasks}</h2>
            <small>Currently active</small>
          </div>
          <div className="stat-card">
            <span>Completed</span>
            <h2>{completedTasks}</h2>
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
              <button className="add-task-button" onClick={openAddTask}>
                <Plus size={17} /> Add Task
              </button>
            </div>

            <div className="task-controls">
              <div className="task-search">
                <Search size={17} />
                <input
                  type="search"
                  placeholder="Search tasks..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>
              <select
                value={filterStatus}
                onChange={(event) => setFilterStatus(event.target.value)}
              >
                <option>All</option>
                <option>Pending</option>
                <option>In Progress</option>
                <option>Completed</option>
              </select>
            </div>

            <div className="task-list">
              {filteredTasks.length === 0 ? (
                <div className="empty-tasks">
                  <ClipboardList size={38} />
                  <h3>No tasks found</h3>
                  <p>Try another search or add a new task.</p>
                </div>
              ) : (
                filteredTasks.map((task) => (
                  <div className="dashboard-task" key={task.id}>
                    <div className="task-information">
                      <strong>{task.title}</strong>
                      <small>{task.priority} priority</small>
                      {task.description && <p>{task.description}</p>}
                    </div>
                    <div className="task-actions">
                      <select
                        aria-label={`Status for ${task.title}`}
                        value={task.status}
                        onChange={(event) =>
                          updateTaskStatus(task.id, event.target.value)
                        }
                      >
                        <option>Pending</option>
                        <option>In Progress</option>
                        <option>Completed</option>
                      </select>
                      <button
                        type="button"
                        aria-label={`Edit ${task.title}`}
                        onClick={() => openEditTask(task)}
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${task.title}`}
                        onClick={() => deleteTask(task.id)}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))
              )}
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
            <button type="button">
              Explore AI Assistant <Plus size={16} />
            </button>
          </div>
        </section>
      </main>

      {showModal && (
        <div className="task-modal-overlay" onMouseDown={closeModal}>
          <div
            className="task-modal"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="task-modal-heading">
              <div>
                <span>TASK DETAILS</span>
                <h2>{editingId !== null ? "Edit Task" : "Add Task"}</h2>
              </div>
              <button
                type="button"
                className="modal-close"
                aria-label="Close"
                onClick={closeModal}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={saveTask}>
              <label htmlFor="task-title">Title</label>
              <input
                id="task-title"
                value={form.title}
                onChange={(event) =>
                  setForm((current) => ({ ...current, title: event.target.value }))
                }
                required
              />

              <label htmlFor="task-description">Description</label>
              <textarea
                id="task-description"
                value={form.description}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    description: event.target.value,
                  }))
                }
              />

              <div className="task-form-row">
                <div>
                  <label htmlFor="task-priority">Priority</label>
                  <select
                    id="task-priority"
                    value={form.priority}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        priority: event.target.value,
                      }))
                    }
                  >
                    <option>Low</option>
                    <option>Medium</option>
                    <option>High</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="task-status">Status</label>
                  <select
                    id="task-status"
                    value={form.status}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        status: event.target.value,
                      }))
                    }
                  >
                    <option>Pending</option>
                    <option>In Progress</option>
                    <option>Completed</option>
                  </select>
                </div>
              </div>

              <div className="task-modal-buttons">
                <button
                  type="button"
                  className="cancel-task-button"
                  onClick={closeModal}
                >
                  Cancel
                </button>
                <button type="submit" className="save-task-button">
                  {editingId !== null ? "Save Changes" : "Add Task"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}