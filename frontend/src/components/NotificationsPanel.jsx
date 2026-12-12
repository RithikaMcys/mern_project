import { X } from "lucide-react";

export default function NotificationsPanel({
  notifications,
  unreadCount,
  loaded,
  error,
  onMarkRead,
  onMarkAllRead,
  onClose
}) {
  return (
    <section
      id="workspace-notifications-panel"
      className="admin-notifications-panel"
      aria-label="Workspace notifications"
    >
      <header className="notifications-panel-header">
        <div>
          <h3>Notifications</h3>
          <p>{unreadCount} unread</p>
        </div>
        <div className="notifications-panel-actions">
          <button
            type="button"
            onClick={onMarkAllRead}
            disabled={!unreadCount}
          >
            Mark all read
          </button>
          <button
            type="button"
            className="notifications-close"
            aria-label="Close notifications"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>
      </header>

      {error && (
        <p className="notifications-error" role="alert">
          {error}
        </p>
      )}

      {!loaded ? (
        <p className="notifications-empty">Loading notifications...</p>
      ) : notifications.length ? (
        <div className="notifications-list">
          {notifications.map((notification) => (
            <button
              type="button"
              key={notification._id}
              className={`notification-item${notification.readAt ? "" : " notification-unread"}`}
              onClick={() => onMarkRead(notification._id)}
            >
              <strong>
                {notification.message ||
                  `${notification.actor?.name || "A team member"} updated ${
                    notification.task ? "a task" : "a project"
                  }`}
              </strong>
              {notification.previousStatus && notification.newStatus && (
                <span>
                  {notification.task?.title ||
                    notification.project?.name ||
                    "Workspace"}
                  : {notification.previousStatus} → {notification.newStatus}
                </span>
              )}
              <small>
                {new Date(notification.createdAt).toLocaleString()}
              </small>
            </button>
          ))}
        </div>
      ) : (
        <p className="notifications-empty">No notifications yet.</p>
      )}
    </section>
  );
}
