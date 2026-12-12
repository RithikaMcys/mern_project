import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import { test } from "node:test";
import { io as createSocketClient } from "socket.io-client";

import Activity from "../../backend/models/Activity.js";
import Notification from "../../backend/models/Notification.js";
import User from "../../backend/models/User.js";
import { recordActivity } from "../../backend/services/activityService.js";
import {
  attachSocketServer,
  broadcastActivity,
  broadcastNotification,
  disconnectUserSockets
} from "../../backend/sockets/socketServer.js";

function signAccessToken(id, role, secret) {
  const issuedAt = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({
    alg: "HS256",
    typ: "JWT"
  })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({
    id,
    role,
    iat: issuedAt,
    exp: issuedAt + 60
  })).toString("base64url");
  const unsignedToken = `${header}.${payload}`;
  const signature = createHmac("sha256", secret)
    .update(unsignedToken)
    .digest("base64url");

  return `${unsignedToken}.${signature}`;
}

test("authenticated rooms receive only targeted live events", async () => {
  const previousJwtSecret = process.env.JWT_SECRET;
  const secret = "socket-test-secret";
  process.env.JWT_SECRET = secret;
  const users = new Map([
    ["000000000000000000000001", {
      _id: "000000000000000000000001",
      role: "admin",
      isActive: true
    }],
    ["000000000000000000000002", {
      _id: "000000000000000000000002",
      role: "member",
      isActive: true
    }],
    ["000000000000000000000003", {
      _id: "000000000000000000000003",
      role: "member",
      isActive: true
    }]
  ]);
  const originalFindById = User.findById;
  User.findById = (id) => ({
    select() {
      return this;
    },
    lean: async () => users.get(String(id)) || null
  });

  const httpServer = createServer();
  const socketServer = attachSocketServer(httpServer, ["http://localhost"]);
  const clients = [];

  try {
    await new Promise((resolve) => httpServer.listen(0, resolve));
    const address = httpServer.address();
    const url = `http://localhost:${address.port}`;
    const tokenFor = (id, role) => signAccessToken(id, role, secret);
    const connect = (id, role) => {
      const client = createSocketClient(url, {
        extraHeaders: {
          Cookie: `pulseworks_access=${tokenFor(id, role)}`
        },
        transports: ["websocket"],
        reconnection: false,
        timeout: 3000
      });
      clients.push(client);
      return client;
    };

    const unauthenticated = createSocketClient(url, {
      transports: ["websocket"],
      reconnection: false,
      timeout: 3000
    });
    clients.push(unauthenticated);
    const [authError] = await once(unauthenticated, "connect_error");
    assert.match(authError.message, /Authentication required/);

    const admin = connect("000000000000000000000001", "admin");
    const recipient = connect("000000000000000000000002", "member");
    const otherMember = connect("000000000000000000000003", "member");
    await Promise.all([
      once(admin, "connect"),
      once(recipient, "connect"),
      once(otherMember, "connect")
    ]);

    const adminActivity = once(admin, "activity:new");
    const memberActivity = once(recipient, "activity:new");
    const otherMemberActivity = new Promise((resolve) => {
      otherMember.once("activity:new", resolve);
      setTimeout(() => resolve(null), 100);
    });
    const activity = {
      _id: "activity-1",
      type: "task.status_changed",
      message: "Task status changed."
    };
    broadcastActivity(activity, ["000000000000000000000002"]);

    assert.equal((await adminActivity)[0]._id, activity._id);
    assert.equal((await memberActivity)[0]._id, activity._id);
    assert.equal(await otherMemberActivity, null);

    const notificationReceived = once(recipient, "notification:new");
    broadcastNotification("000000000000000000000002", {
      _id: "notification-1",
      message: "A task was assigned."
    });
    assert.equal((await notificationReceived)[0]._id, "notification-1");

    const originalActivityUpdate = Activity.updateOne;
    const originalActivityFind = Activity.findOne;
    const originalNotificationBulkWrite = Notification.bulkWrite;
    const originalNotificationFind = Notification.find;
    let storedActivity = null;
    const storedNotifications = new Map();
    Activity.updateOne = async (_filter, update) => {
      if (storedActivity) return { upsertedCount: 0 };
      storedActivity = {
        _id: "activity-deduplicated",
        ...update.$setOnInsert
      };
      return { upsertedCount: 1 };
    };
    Activity.findOne = () => ({
      populate() {
        return this;
      },
      lean: async () => storedActivity
    });
    Notification.bulkWrite = async (operations) => {
      const upsertedIds = {};
      operations.forEach((operation, index) => {
        const { filter, update } = operation.updateOne;
        if (storedNotifications.has(filter.dedupeKey)) return;
        const notification = {
          _id: `notification-deduplicated-${storedNotifications.size}`,
          ...update.$setOnInsert
        };
        storedNotifications.set(filter.dedupeKey, notification);
        upsertedIds[index] = notification._id;
      });
      return { upsertedIds };
    };
    Notification.find = () => ({
      populate() {
        return this;
      },
      lean: async () => [...storedNotifications.values()]
    });

    try {
      const duplicateActivityCount = { value: 0 };
      const duplicateNotificationCount = { value: 0 };
      const countDuplicateActivity = () => {
        duplicateActivityCount.value += 1;
      };
      const countDuplicateNotification = () => {
        duplicateNotificationCount.value += 1;
      };

      const uniqueActivity = {
        type: "task.assigned",
        message: "A new task was assigned.",
        actorId: "000000000000000000000001",
        recipientIds: ["000000000000000000000002"],
        taskId: null,
        dedupeKey: "task:unique-event"
      };
      const firstAdminActivity = once(admin, "activity:new");
      const firstActivity = once(recipient, "activity:new");
      const firstNotification = once(recipient, "notification:new");
      await recordActivity(uniqueActivity);
      await Promise.all([
        firstAdminActivity,
        firstActivity,
        firstNotification
      ]);
      admin.on("activity:new", countDuplicateActivity);
      recipient.on("activity:new", countDuplicateActivity);
      recipient.on("notification:new", countDuplicateNotification);
      await recordActivity(uniqueActivity);
      await new Promise((resolve) => setTimeout(resolve, 50));
      assert.equal(duplicateActivityCount.value, 0);
      assert.equal(duplicateNotificationCount.value, 0);
      admin.off("activity:new", countDuplicateActivity);
      recipient.off("activity:new", countDuplicateActivity);
      recipient.off("notification:new", countDuplicateNotification);
    } finally {
      Activity.updateOne = originalActivityUpdate;
      Activity.findOne = originalActivityFind;
      Notification.bulkWrite = originalNotificationBulkWrite;
      Notification.find = originalNotificationFind;
    }

    const secondSession = connect("000000000000000000000002", "member");
    await once(secondSession, "connect");
    const recipientDisconnected = once(recipient, "disconnect");
    const secondSessionDisconnected = once(secondSession, "disconnect");
    disconnectUserSockets("000000000000000000000002");
    await Promise.all([recipientDisconnected, secondSessionDisconnected]);
  } finally {
    clients.forEach((client) => client.disconnect());
    socketServer.disconnectSockets(true);
    await new Promise((resolve) => socketServer.close(resolve));
    User.findById = originalFindById;
    if (previousJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = previousJwtSecret;
    }
  }
});
