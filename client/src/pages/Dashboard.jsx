
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";

import { Link, useNavigate } from "react-router-dom";

import {
  Activity,
  FolderKanban,
  BrainCircuit,
  Bell,
  Users,
  LogOut,
  LayoutDashboard,
  CheckSquare,
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  ClipboardList,
  MessageSquare
} from "lucide-react";

import API from "../services/api";
import { clearAuthSession, getAuthUser } from "../services/authStorage";
import { useSocket } from "../context/SocketContext";
import ActivityFeed from "../components/ActivityFeed";
import NotificationsPanel from "../components/NotificationsPanel";
import "./Dashboard.css";

// Empty task form
const emptyForm = {
  title: "",
  description: "",
  priority: "Medium",
  status: "Pending",
  assignedTo: "",
  dueDate: ""
};

export default function Dashboard() {
  const navigate = useNavigate();
  const socket = useSocket();

  // Logged-in user
  const user = getAuthUser() || {};

  // Task states
  const [tasks, setTasks] = useState([]);
  const [teamMembers, setTeamMembers] = useState([]);
  const [loadingTasks, setLoadingTasks] = useState(true);
  const [savingTask, setSavingTask] = useState(false);
  const [taskError, setTaskError] = useState("");

  // Modal states
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);

  // Search and filter
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("All");
  const [notifications, setNotifications] = useState([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notificationsLoaded, setNotificationsLoaded] = useState(false);
  const [notificationError, setNotificationError] = useState("");
  const [activities, setActivities] = useState([]);
  const [activitiesLoaded, setActivitiesLoaded] = useState(false);
  const [activityError, setActivityError] = useState("");
  const [expandedCommentsTask, setExpandedCommentsTask] = useState(null);
  const [commentDrafts, setCommentDrafts] = useState({});
  const [savingCommentId, setSavingCommentId] = useState(null);
  const notificationIds = useRef(new Set());
  const activityIds = useRef(new Set());
  const isAdmin = user.role === "admin";

  // FETCH TASKS FROM MONGODB
  const fetchTasks = useCallback(async ({ showLoading = true } = {}) => {
    try {
      if (showLoading) setLoadingTasks(true);
      setTaskError("");

      const response = await API.get("/tasks");

      setTasks(response.data.tasks || []);

    } catch (error) {
      console.error("Fetch tasks error:", error);

      if (error.response?.status === 401) {
        setTaskError("Session expired. Please login again.");

        clearAuthSession();

        navigate("/login", { replace: true });
      } else {
        setTaskError(
          error.response?.data?.message ||
          "Failed to load tasks. Check backend connection."
        );
      }

    } finally {
      if (showLoading) setLoadingTasks(false);
    }
  }, [navigate]);

  // Load tasks when dashboard opens
  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  useEffect(() => {
    if (!isAdmin) return;

    API.get("/team")
      .then((response) => {
        setTeamMembers(
          (response.data.members || []).filter(
            (member) => member.role === "member" && member.isActive
          )
        );
      })
      .catch((error) => {
        console.error("Fetch task assignees error:", error);
        setTaskError(
          error.response?.data?.message ||
          "Unable to load team members for task assignment."
        );
      });
  }, [isAdmin]);

  const fetchNotifications = useCallback(async () => {
    try {
      const response = await API.get("/notifications");
      const fetchedNotifications = response.data.notifications || [];
      notificationIds.current = new Set(
        fetchedNotifications.map((notification) => notification._id)
      );
      setNotifications(fetchedNotifications);
      setUnreadNotifications(response.data.unreadCount || 0);
      setNotificationError("");
    } catch (error) {
      console.error("Fetch notifications error:", error);
      setNotificationError(
        error.response?.data?.message || "Unable to load notifications."
      );
    } finally {
      setNotificationsLoaded(true);
    }
  }, []);

  const fetchActivities = useCallback(async () => {
    try {
      const response = await API.get("/activities?limit=30");
      const fetchedActivities = response.data.activities || [];
      activityIds.current = new Set(
        fetchedActivities.map((activity) => activity._id)
      );
      setActivities(fetchedActivities);
      setActivityError("");
    } catch (error) {
      console.error("Fetch activity feed error:", error);
      setActivityError(
        error.response?.data?.message || "Unable to load recent activity."
      );
    } finally {
      setActivitiesLoaded(true);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
    fetchActivities();
  }, [fetchActivities, fetchNotifications]);

  useEffect(() => {
    if (!socket) return undefined;

    const handleNotification = (notification) => {
      if (!notification?._id || notificationIds.current.has(notification._id)) {
        return;
      }

      notificationIds.current.add(notification._id);
      setNotifications((current) => [notification, ...current].slice(0, 50));
      if (!notification.readAt) {
        setUnreadNotifications((count) => count + 1);
      }
    };

    const handleActivity = (activity) => {
      if (!activity?._id || activityIds.current.has(activity._id)) return;

      activityIds.current.add(activity._id);
      setActivities((current) => [activity, ...current].slice(0, 30));
      fetchTasks({ showLoading: false });
    };

    const refreshAfterReconnect = () => {
      fetchNotifications();
      fetchActivities();
      fetchTasks({ showLoading: false });
    };

    socket.on("notification:new", handleNotification);
    socket.on("activity:new", handleActivity);
    socket.on("connect", refreshAfterReconnect);
    if (socket.connected) refreshAfterReconnect();

    return () => {
      socket.off("notification:new", handleNotification);
      socket.off("activity:new", handleActivity);
      socket.off("connect", refreshAfterReconnect);
    };
  }, [fetchActivities, fetchNotifications, fetchTasks, socket]);

  const markNotificationRead = async (notificationId) => {
    try {
      await API.patch(`/notifications/${notificationId}/read`);
      setNotifications((current) => current.map((notification) => {
        if (notification._id !== notificationId || notification.readAt) {
          return notification;
        }
        return { ...notification, readAt: new Date().toISOString() };
      }));
      setUnreadNotifications((count) =>
        Math.max(0, count - (notifications.find(
          (notification) => notification._id === notificationId &&
            !notification.readAt
        ) ? 1 : 0))
      );
    } catch (error) {
      console.error("Mark notification read error:", error);
      setNotificationError(
        error.response?.data?.message || "Unable to update notification."
      );
    }
  };

  const markAllNotificationsRead = async () => {
    try {
      await API.patch("/notifications/read-all");
      const readAt = new Date().toISOString();
      setNotifications((current) => current.map((notification) => ({
        ...notification,
        readAt: notification.readAt || readAt
      })));
      setUnreadNotifications(0);
    } catch (error) {
      console.error("Mark all notifications read error:", error);
      setNotificationError(
        error.response?.data?.message || "Unable to update notifications."
      );
    }
  };

  const submitTaskComment = async (event, taskId) => {
    event.preventDefault();
    const text = (commentDrafts[taskId] || "").trim();
    if (!text) return;

    try {
      setSavingCommentId(taskId);
      const response = await API.post(`/tasks/${taskId}/comments`, { text });
      setTasks((currentTasks) => currentTasks.map((task) =>
        task._id === taskId
          ? { ...task, comments: [...(task.comments || []), response.data.comment] }
          : task
      ));
      setCommentDrafts((current) => ({ ...current, [taskId]: "" }));
      if (response.data.activityWarning) {
        window.alert(response.data.activityWarning);
      }
    } catch (error) {
      console.error("Add task comment error:", error);
      window.alert(
        error.response?.data?.message || "Unable to add task comment."
      );
    } finally {
      setSavingCommentId(null);
    }
  };

  // LOGOUT
  const logout = async () => {
    try {
      await API.post("/auth/logout");

      console.log("Logout successful");

    } catch (error) {
      console.error("Logout error:", error);

    } finally {
      clearAuthSession();

      navigate("/login", { replace: true });
    }
  };

  // DASHBOARD STATISTICS
  const totalTasks = tasks.length;

  const inProgressTasks = tasks.filter(
    (task) => task.status === "In Progress"
  ).length;

  const completedTasks = tasks.filter(
    (task) => task.status === "Completed"
  ).length;

  // SEARCH AND FILTER TASKS
  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      const matchesStatus =
        filterStatus === "All" ||
        task.status === filterStatus;

      const searchText = search.trim().toLowerCase();

      const matchesSearch =
        !searchText ||
        task.title.toLowerCase().includes(searchText) ||
        (task.description || "")
          .toLowerCase()
          .includes(searchText);

      return matchesStatus && matchesSearch;
    });
  }, [tasks, search, filterStatus]);

  // OPEN ADD TASK MODAL
  const openAddTask = () => {
    setEditingId(null);
    setForm({ ...emptyForm });
    setTaskError("");
    setShowModal(true);
  };

  // OPEN EDIT TASK MODAL
  const openEditTask = (task) => {
    setEditingId(task._id);

    setForm({
      title: task.title,
      description: task.description || "",
      priority: task.priority,
      status: task.status,
      assignedTo: task.user?._id || task.user || "",
      dueDate: task.dueDate
        ? new Date(task.dueDate).toISOString().slice(0, 10)
        : ""
    });

    setTaskError("");
    setShowModal(true);
  };

  // CLOSE MODAL
  const closeModal = () => {
    setShowModal(false);
    setEditingId(null);
    setForm(emptyForm);
    setTaskError("");
  };

  // ADD OR UPDATE TASK IN MONGODB
  const saveTask = async (event) => {
    event.preventDefault();

    if (!form.title.trim()) {
      setTaskError("Task title is required.");
      return;
    }

    try {
      setSavingTask(true);
      setTaskError("");

      const taskData = {
        title: form.title.trim(),
        description: form.description.trim(),
        priority: form.priority,
        status: form.status,
        assignedTo: form.assignedTo,
        dueDate: form.dueDate || null
      };

      const isEditing = editingId !== null;

      if (isAdmin && !form.assignedTo) {
        setTaskError("Select a member to assign this task.");
        setSavingTask(false);
        return;
      }

      let response;

      if (isEditing) {
        response = await API.put(
          `/tasks/${editingId}`,
          taskData
        );
      } else {
        response = await API.post(
          "/tasks",
          taskData
        );
      }

      if (response.data.activityWarning) {
        window.alert(response.data.activityWarning);
      }

      if (isEditing) {
        setTasks((currentTasks) =>
          currentTasks.map((task) =>
            task._id === editingId
              ? response.data.task
              : task
          )
        );
      } else {
        setTasks((currentTasks) => [
          response.data.task,
          ...currentTasks
        ]);
      }

      closeModal();

    } catch (error) {
      console.error("Save task error:", error);

      const message =
        error.response?.data?.message ||
        "Unable to save task.";

      setTaskError(message);
      alert(message);

    } finally {
      setSavingTask(false);
    }
  };

  // DELETE TASK FROM MONGODB
  const deleteTask = async (taskId) => {
    const confirmDelete = window.confirm(
      "Are you sure you want to delete this task?"
    );

    if (!confirmDelete) {
      return;
    }

    try {
      await API.delete(`/tasks/${taskId}`);

      setTasks((currentTasks) =>
        currentTasks.filter(
          (task) => task._id !== taskId
        )
      );

    } catch (error) {
      console.error("Delete task error:", error);

      alert(
        error.response?.data?.message ||
        "Unable to delete task."
      );
    }
  };

  // UPDATE TASK STATUS IN MONGODB
  const updateTaskStatus = async (taskId, status) => {
    try {
      const response = await API.put(
        `/tasks/${taskId}`,
        { status }
      );

      setTasks((currentTasks) =>
        currentTasks.map((task) =>
          task._id === taskId
            ? response.data.task
            : task
        )
      );
      if (response.data.activityWarning) {
        window.alert(response.data.activityWarning);
      }

    } catch (error) {
      console.error("Update status error:", error);

      alert(
        error.response?.data?.message ||
        "Unable to update task status."
      );

      fetchTasks();
    }
  };

  return (
    <div className="dashboard-layout">

      {/* SIDEBAR */}
      <aside className="dashboard-sidebar">

        <Link
          to="/dashboard"
          className="dashboard-brand"
        >
          <Activity /> PULSEWORKS
        </Link>

        <p className="sidebar-label">
          WORKSPACE
        </p>

        <Link
          to="/dashboard"
          className="sidebar-active"
        >
          <LayoutDashboard /> Overview
        </Link>

        <Link to="/dashboard">
          <CheckSquare /> My Tasks
        </Link>

        {/* PROJECTS */}
        <Link to="/projects">
          <FolderKanban /> Projects
        </Link>

        {/* TEAM MEMBERS */}
        <Link to="/team">
          <Users /> Team Members
        </Link>

        <p className="sidebar-label">
          INTELLIGENCE
        </p>

        <Link to="/assistant">
          <BrainCircuit /> AI Assistant
        </Link>

        <button
          type="button"
          className="sidebar-notifications"
          onClick={() => setShowNotifications((show) => !show)}
          aria-expanded={showNotifications}
          aria-controls="workspace-notifications-panel"
        >
          <Bell />
          <span>Notifications</span>
          {unreadNotifications > 0 && (
            <span className="notification-badge">
              {unreadNotifications > 99 ? "99+" : unreadNotifications}
            </span>
          )}
        </button>

        {/* LOGOUT BUTTON */}
        <button
          className="sidebar-logout"
          onClick={logout}
        >
          <LogOut /> Logout
        </button>

      </aside>

      {showNotifications && (
        <NotificationsPanel
          notifications={notifications}
          unreadCount={unreadNotifications}
          loaded={notificationsLoaded}
          error={notificationError}
          onMarkRead={markNotificationRead}
          onMarkAllRead={markAllNotificationsRead}
          onClose={() => setShowNotifications(false)}
        />
      )}

      {/* MAIN DASHBOARD */}
      <main className="dashboard-main">

        {/* HEADER */}
        <header className="dashboard-header">

          <div>
            <span>WORKSPACE / OVERVIEW</span>
            <h2>Dashboard</h2>
          </div>

          <div className="dashboard-user">

            <div className="user-avatar">
              {(user.name || user.email || "U")
                .charAt(0)
                .toUpperCase()}
            </div>

            <div>
              <strong>
                {user.name || "Workspace Member"}
              </strong>

              <small>
                {user.email || ""}
              </small>
            </div>

          </div>

        </header>

        {/* WELCOME BANNER */}
        <section className="welcome-banner">

          <div>
            <span>YOUR WORKSPACE</span>

            <h1>
              Welcome back, {user.name || "Member"}!
            </h1>

            <p>
              Let's make today productive and meaningful.
            </p>
          </div>

          <BrainCircuit size={65} />

        </section>

        {/* STATISTICS */}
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

        {/* DASHBOARD CONTENT */}
        <section className="dashboard-content">

          {/* RECENT TASKS */}
          <div className="dashboard-panel">

            <div className="panel-heading">

              <div>
                <span>WORK MANAGEMENT</span>
                <h3>{isAdmin ? "All Recent Tasks" : "My Assigned Tasks"}</h3>
              </div>

              {isAdmin && (
                <button
                  className="add-task-button"
                  onClick={openAddTask}
                >
                  <Plus size={17} /> Add Task
                </button>
              )}

            </div>

            {/* SEARCH AND FILTER */}
            <div className="task-controls">

              <div className="task-search">

                <Search size={17} />

                <input
                  type="search"
                  placeholder="Search tasks..."
                  value={search}
                  onChange={(event) =>
                    setSearch(event.target.value)
                  }
                />

              </div>

              <select
                value={filterStatus}
                onChange={(event) =>
                  setFilterStatus(event.target.value)
                }
              >
                <option>All</option>
                <option>Pending</option>
                <option>In Progress</option>
                <option>Completed</option>
              </select>

            </div>

            {/* TASK LIST */}
            <div className="task-list">

              {loadingTasks ? (

                <p>Loading tasks from database...</p>

              ) : taskError && tasks.length === 0 ? (

                <div className="empty-tasks">
                  <ClipboardList size={38} />

                  <h3>Unable to load tasks</h3>

                  <p>{taskError}</p>

                  <button
                    type="button"
                    onClick={fetchTasks}
                  >
                    Try Again
                  </button>
                </div>

              ) : filteredTasks.length === 0 ? (

                <div className="empty-tasks">

                  <ClipboardList size={38} />

                  <h3>No tasks found</h3>

                  <p>
                    Try another search or add a new task.
                  </p>

                </div>

              ) : (

                filteredTasks.map((task) => (

                  <div
                    className="dashboard-task"
                    key={task._id}
                  >

                    <div className="task-information">

                      <strong>{task.title}</strong>

                      <small>
                        {task.priority} priority
                      </small>

                      {task.description && (
                        <p>{task.description}</p>
                      )}

                      {isAdmin && (
                        <small className="task-assignment">
                          Assigned to: {task.user?.name || "Unknown member"}
                          {task.project?.name
                            ? ` · ${task.project.name}`
                            : ""}
                        </small>
                      )}

                      <button
                        type="button"
                        className="task-comments-toggle"
                        onClick={() => setExpandedCommentsTask(
                          expandedCommentsTask === task._id ? null : task._id
                        )}
                        aria-expanded={expandedCommentsTask === task._id}
                      >
                        <MessageSquare size={15} />
                        Comments ({task.comments?.length || 0})
                      </button>

                      {expandedCommentsTask === task._id && (
                        <div className="task-comments">
                          {task.comments?.length ? (
                            <ul>
                              {task.comments.map((comment) => (
                                <li key={comment._id}>
                                  <p>{comment.text}</p>
                                  <small>
                                    {comment.author?.name || "Workspace member"} ·{" "}
                                    {new Date(comment.createdAt).toLocaleString()}
                                  </small>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="task-comments-empty">
                              No comments yet.
                            </p>
                          )}
                          <form onSubmit={(event) =>
                            submitTaskComment(event, task._id)
                          }>
                            <textarea
                              value={commentDrafts[task._id] || ""}
                              maxLength={2000}
                              placeholder="Add a comment or update..."
                              aria-label={`Add a comment to ${task.title}`}
                              onChange={(event) => setCommentDrafts(
                                (current) => ({
                                  ...current,
                                  [task._id]: event.target.value
                                })
                              )}
                            />
                            <button
                              type="submit"
                              disabled={
                                savingCommentId === task._id ||
                                !(commentDrafts[task._id] || "").trim()
                              }
                            >
                              {savingCommentId === task._id
                                ? "Sending..."
                                : "Add comment"}
                            </button>
                          </form>
                        </div>
                      )}

                    </div>

                    <div className="task-actions">

                      <select
                        aria-label={`Status for ${task.title}`}
                        value={task.status}
                        onChange={(event) =>
                          updateTaskStatus(
                            task._id,
                            event.target.value
                          )
                        }
                      >
                        <option>Pending</option>
                        <option>In Progress</option>
                        <option>Completed</option>
                      </select>

                      {isAdmin && (
                        <>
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
                            onClick={() => deleteTask(task._id)}
                          >
                            <Trash2 size={16} />
                          </button>
                        </>
                      )}

                    </div>

                  </div>

                ))

              )}

            </div>

          </div>

          {/* AI ASSISTANT */}
          <div className="dashboard-panel ai-insight">

            <BrainCircuit size={30} />

            <span>AI PRODUCTIVITY</span>

            <h3>Your workspace assistant</h3>

            <p>
              Get task summaries, document answers and
              productivity insights from one intelligent
              assistant.
            </p>

            <button
              type="button"
              onClick={() => navigate("/assistant")}
            >
              Explore AI Assistant <Plus size={16} />
            </button>

          </div>

        </section>

        {isAdmin && (
          <section className="dashboard-panel completed-work-panel">
            <div className="panel-heading">
              <div>
                <span>WORK MANAGEMENT</span>
                <h3>Completed Tasks</h3>
              </div>
              <strong className="completed-work-count">
                {completedTasks}
              </strong>
            </div>

            {tasks.filter((task) => task.status === "Completed").length ? (
              <div className="completed-work-list">
                {tasks
                  .filter((task) => task.status === "Completed")
                  .map((task) => (
                    <article className="completed-work-item" key={task._id}>
                      <div>
                        <strong>{task.title}</strong>
                        <span>
                          Assigned to: {task.user?.name || "Unknown member"}
                        </span>
                        {task.project?.name && (
                          <small>Project: {task.project.name}</small>
                        )}
                      </div>
                      <span className="completed-work-status">Completed</span>
                    </article>
                  ))}
              </div>
            ) : (
              <p className="completed-work-empty">
                Completed tasks will appear here with their assigned member.
              </p>
            )}
          </section>
        )}

        <ActivityFeed
          activities={activities}
          loading={!activitiesLoaded}
          error={activityError}
        />

      </main>

      {/* ADD / EDIT TASK MODAL */}
      {showModal && (

        <div
          className="task-modal-overlay"
          onMouseDown={closeModal}
        >

          <div
            className="task-modal"
            onMouseDown={(event) =>
              event.stopPropagation()
            }
          >

            <div className="task-modal-heading">

              <div>
                <span>TASK DETAILS</span>

                <h2>
                  {editingId !== null
                    ? "Edit Task"
                    : "Add Task"}
                </h2>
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

            {/* TASK FORM */}
            <form onSubmit={saveTask}>

              <label htmlFor="task-title">
                Title
              </label>

              <input
                id="task-title"
                type="text"
                value={form.title}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    title: event.target.value
                  }))
                }
                placeholder="Enter task title"
                required
              />

              <label htmlFor="task-description">
                Description
              </label>

              <textarea
                id="task-description"
                value={form.description}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    description: event.target.value
                  }))
                }
                placeholder="Enter task description"
              />

              {isAdmin && (
                <>
                  <label htmlFor="task-assignee">Assign to member</label>
                  <select
                    id="task-assignee"
                    value={form.assignedTo}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        assignedTo: event.target.value
                      }))
                    }
                    required
                  >
                    <option value="">Select a member</option>
                    {teamMembers.map((member) => (
                      <option key={member._id} value={member._id}>
                        {member.name} ({member.email})
                      </option>
                    ))}
                  </select>
                </>
              )}

              <div className="task-form-row">

                <div>

                  <label htmlFor="task-priority">
                    Priority
                  </label>

                  <select
                    id="task-priority"
                    value={form.priority}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        priority: event.target.value
                      }))
                    }
                  >
                    <option>Low</option>
                    <option>Medium</option>
                    <option>High</option>
                  </select>

                </div>

                <div>

                  <label htmlFor="task-status">
                    Status
                  </label>

                  <select
                    id="task-status"
                    value={form.status}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        status: event.target.value
                      }))
                    }
                  >
                    <option>Pending</option>
                    <option>In Progress</option>
                    <option>Completed</option>
                  </select>

                </div>

                <div>
                  <label htmlFor="task-due-date">
                    Due date
                  </label>
                  <input
                    id="task-due-date"
                    type="date"
                    value={form.dueDate}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        dueDate: event.target.value
                      }))
                    }
                  />
                </div>

              </div>

              {taskError && (
                <p style={{ color: "red" }}>
                  {taskError}
                </p>
              )}

              <div className="task-modal-buttons">

                <button
                  type="button"
                  className="cancel-task-button"
                  onClick={closeModal}
                  disabled={savingTask}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="save-task-button"
                  disabled={savingTask}
                >
                  {savingTask
                    ? "Saving..."
                    : editingId !== null
                      ? "Save Changes"
                      : "Add Task"}
                </button>

              </div>

            </form>

          </div>

        </div>

      )}

    </div>
  );
}
