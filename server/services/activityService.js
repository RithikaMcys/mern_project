import Activity from "../models/Activity.js";
import Notification from "../models/Notification.js";
import {
  broadcastActivity,
  broadcastNotification
} from "../sockets/socketServer.js";

const objectIdString = (value) => String(value?._id || value);

export async function recordActivity({
  type,
  message,
  actorId,
  recipientIds = [],
  targetTeam = null,
  projectId = null,
  taskId = null,
  metadata = {},
  dedupeKey
}) {
  if (!type || !message || !actorId || !dedupeKey) {
    throw new Error("Activity type, message, actor, and dedupe key are required.");
  }

  const actor = objectIdString(actorId);
  const recipients = [...new Set(
    recipientIds
      .filter(Boolean)
      .map(objectIdString)
      .filter((id) => id !== actor)
  )];

  const activityValues = {
    type,
    message,
    performedBy: actor,
    targetUsers: recipients,
    targetTeam,
    project: projectId,
    task: taskId,
    metadata,
    dedupeKey
  };
  const activityResult = await Activity.updateOne(
    { dedupeKey },
    { $setOnInsert: activityValues },
    { upsert: true }
  );
  const activity = await Activity.findOne({ dedupeKey })
    .populate("performedBy", "name email")
    .populate("project", "name")
    .populate("task", "title")
    .lean();

  const notificationOperations = recipients.map((recipientId) => ({
    updateOne: {
      filter: { dedupeKey: `${dedupeKey}:${recipientId}` },
      update: {
        $setOnInsert: {
          recipient: recipientId,
          actor,
          activity: activity._id,
          type,
          message,
          project: projectId,
          task: taskId,
          dedupeKey: `${dedupeKey}:${recipientId}`
        }
      },
      upsert: true
    }
  }));
  let newNotificationIds = [];

  if (notificationOperations.length) {
    const notificationResult = await Notification.bulkWrite(
      notificationOperations,
      { ordered: false }
    );
    newNotificationIds = Object.values(notificationResult.upsertedIds || {});
  }

  if (activityResult.upsertedCount > 0) {
    broadcastActivity(activity, recipients);
  }

  if (newNotificationIds.length) {
    const notifications = await Notification.find({
      _id: { $in: newNotificationIds }
    })
      .populate("actor", "name")
      .populate("activity")
      .populate("project", "name")
      .populate("task", "title")
      .lean();

    notifications.forEach((notification) => {
      broadcastNotification(notification.recipient, notification);
    });
  }

  return activity;
}

export function uniqueIds(values = []) {
  return [...new Set(values.filter(Boolean).map(objectIdString))];
}
