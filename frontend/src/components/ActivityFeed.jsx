import { Activity } from "lucide-react";

export default function ActivityFeed({ activities, loading, error }) {
  return (
    <section className="dashboard-panel activity-feed-panel">
      <div className="panel-heading">
        <div>
          <span>WORKSPACE UPDATES</span>
          <h3>Activity Feed</h3>
        </div>
        <Activity size={21} aria-hidden="true" />
      </div>

      {error ? (
        <p className="activity-feed-error" role="alert">{error}</p>
      ) : loading ? (
        <p className="activity-feed-empty">Loading recent activity...</p>
      ) : activities.length ? (
        <ol className="activity-feed-list">
          {activities.map((activity) => (
            <li key={activity._id}>
              <span className="activity-feed-marker" aria-hidden="true" />
              <div>
                <p>{activity.message}</p>
                <small>
                  {activity.performedBy?.name || "Workspace"} ·{" "}
                  {new Date(activity.createdAt).toLocaleString()}
                </small>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="activity-feed-empty">No recent activity.</p>
      )}
    </section>
  );
}
