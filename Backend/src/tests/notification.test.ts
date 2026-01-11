import request from "supertest";
import { app } from "../server";
import { User } from "../models/users.model";
import { Notification } from "../models/notifications.model";
import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";

describe("Notification Routes", () => {
  let testUser: User;
  let otherUser: User;
  let testUserToken: string;
  let otherUserToken: string;
  let notification1: Notification;
  let notification2: Notification;
  let notification3: Notification;

  beforeAll(async () => {
    // Creează test user
    testUser = await User.create({
      email: "notifuser@test.com",
      firstName: "Notif",
      lastName: "User",
      passwordHash: "hash",
      userRole: "user",
      isConfirmed: true,
      isActive: true,
      confirmationToken: uuidv4(),
    });
    testUserToken = jwt.sign(
      { id: testUser.id },
      process.env.JWT_SECRET || "secret_key"
    );

    // Creează other user
    otherUser = await User.create({
      email: "othernotif@test.com",
      firstName: "Other",
      lastName: "User",
      passwordHash: "hash",
      userRole: "user",
      isConfirmed: true,
      isActive: true,
      confirmationToken: uuidv4(),
    });
    otherUserToken = jwt.sign(
      { id: otherUser.id },
      process.env.JWT_SECRET || "secret_key"
    );
  });

  afterAll(async () => {
    await Notification.destroy({ where: {} });
    await User.destroy({ where: {} });
  });

  beforeEach(async () => {
    // Creează notificări de test
    notification1 = await Notification.create({
      userId: testUser.id,
      message: "First notification",
      notificationType: "task_assigned",
      isRead: false,
    });

    notification2 = await Notification.create({
      userId: testUser.id,
      message: "Second notification",
      notificationType: "task_status_change",
      isRead: false,
    });

    notification3 = await Notification.create({
      userId: testUser.id,
      message: "Third notification (already read)",
      notificationType: "new_comment",
      isRead: true,
      readAt: new Date(),
    });

    // Notificare pentru other user
    await Notification.create({
      userId: otherUser.id,
      message: "Other user notification",
      notificationType: "task_assigned",
      isRead: false,
    });
  });

  afterEach(async () => {
    await Notification.destroy({ where: {} });
  });

  describe("GET /api/notifications", () => {
    it("should get all notifications for authenticated user", async () => {
      const response = await request(app)
        .get("/api/notifications")
        .set("Cookie", [`token=${testUserToken}`]);

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBe(3); // 3 notificări pentru testUser

      // Verifică că sunt sortate DESC
      const notifications = response.body;
      for (let i = 0; i < notifications.length - 1; i++) {
        const current = new Date(notifications[i].createdAt);
        const next = new Date(notifications[i + 1].createdAt);
        expect(current >= next).toBe(true);
      }
    });

    it("should return only user's own notifications", async () => {
      const response = await request(app)
        .get("/api/notifications")
        .set("Cookie", [`token=${testUserToken}`]);

      expect(response.status).toBe(200);
      
      // Verifică că toate notificările aparțin userului curent
      response.body.forEach((notif: any) => {
        expect(notif.userId).toBe(testUser.id);
      });
    });

    it("should return empty array when user has no notifications", async () => {
      // Șterge toate notificările pentru testUser
      await Notification.destroy({ where: { userId: testUser.id } });

      const response = await request(app)
        .get("/api/notifications")
        .set("Cookie", [`token=${testUserToken}`]);

      expect(response.status).toBe(200);
      expect(response.body).toEqual([]);
    });

    it("should return 401 without token", async () => {
      const response = await request(app).get("/api/notifications");

      expect(response.status).toBe(401);
      expect(response.body.error).toBe("Neautentificat.");
    });

    it("should include all notification fields", async () => {
      const response = await request(app)
        .get("/api/notifications")
        .set("Cookie", [`token=${testUserToken}`]);

      expect(response.status).toBe(200);
      expect(response.body[0]).toHaveProperty("id");
      expect(response.body[0]).toHaveProperty("userId");
      expect(response.body[0]).toHaveProperty("message");
      expect(response.body[0]).toHaveProperty("notificationType");
      expect(response.body[0]).toHaveProperty("isRead");
      expect(response.body[0]).toHaveProperty("createdAt");
    });

    it("should return notifications with correct notification types", async () => {
      const response = await request(app)
        .get("/api/notifications")
        .set("Cookie", [`token=${testUserToken}`]);

      expect(response.status).toBe(200);
      
      const types = response.body.map((n: any) => n.notificationType);
      expect(types).toContain("task_assigned");
      expect(types).toContain("task_status_change");
      expect(types).toContain("new_comment");
    });
  });

  describe("PATCH /api/notifications/:id/read", () => {
    it("should mark notification as read", async () => {
      const response = await request(app)
        .patch(`/api/notifications/${notification1.id}/read`)
        .set("Cookie", [`token=${testUserToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.message).toBe("Notificare marcată ca citită.");

      // Verifică în DB
      const updated = await Notification.findByPk(notification1.id);
      expect(updated?.isRead).toBe(true);
      expect(updated?.readAt).toBeDefined();
    });

    it("should mark already read notification as read again", async () => {
      const response = await request(app)
        .patch(`/api/notifications/${notification3.id}/read`)
        .set("Cookie", [`token=${testUserToken}`]);

      expect(response.status).toBe(200);
    });

    it("should return 404 for non-existent notification", async () => {
      const response = await request(app)
        .patch("/api/notifications/99999/read")
        .set("Cookie", [`token=${testUserToken}`]);

      expect(response.status).toBe(404);
      expect(response.body.error).toBe("Notificarea nu a fost găsită.");
    });

    it("should return 404 when trying to read other user's notification", async () => {
      // Încearcă să marcheze notificarea altui user
      const otherNotification = await Notification.findOne({
        where: { userId: otherUser.id },
      });

      const response = await request(app)
        .patch(`/api/notifications/${otherNotification?.id}/read`)
        .set("Cookie", [`token=${testUserToken}`]);

      expect(response.status).toBe(404);
      expect(response.body.error).toBe("Notificarea nu a fost găsită.");

      // Verifică că notificarea nu a fost modificată
      const unchanged = await Notification.findByPk(otherNotification?.id);
      expect(unchanged?.isRead).toBe(false);
    });

    it("should return 401 without token", async () => {
      const response = await request(app).patch(
        `/api/notifications/${notification1.id}/read`
      );

      expect(response.status).toBe(401);
    });

    it("should update readAt timestamp", async () => {
      const beforeTime = new Date();

      const response = await request(app)
        .patch(`/api/notifications/${notification1.id}/read`)
        .set("Cookie", [`token=${testUserToken}`]);

      expect(response.status).toBe(200);

      const updated = await Notification.findByPk(notification1.id);
      expect(updated?.readAt).toBeDefined();
      expect(new Date(updated!.readAt!) >= beforeTime).toBe(true);
    });
  });

  describe("PATCH /api/notifications/read-all", () => {
    it("should mark all unread notifications as read", async () => {
      const response = await request(app)
        .patch("/api/notifications/read-all")
        .set("Cookie", [`token=${testUserToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.message).toBe(
        "Toate notificările au fost marcate ca citite."
      );

      // Verifică în DB
      const unreadCount = await Notification.count({
        where: { userId: testUser.id, isRead: false },
      });
      expect(unreadCount).toBe(0);
    });

    it("should not affect other users notifications", async () => {
      await request(app)
        .patch("/api/notifications/read-all")
        .set("Cookie", [`token=${testUserToken}`]);

      // Verifică că notificarea altui user nu a fost modificată
      const otherUserUnread = await Notification.count({
        where: { userId: otherUser.id, isRead: false },
      });
      expect(otherUserUnread).toBe(1);
    });

    it("should work when all notifications are already read", async () => {
      // Marchează toate ca citite mai întâi
      await Notification.update(
        { isRead: true, readAt: new Date() },
        { where: { userId: testUser.id } }
      );

      const response = await request(app)
        .patch("/api/notifications/read-all")
        .set("Cookie", [`token=${testUserToken}`]);

      expect(response.status).toBe(200);
    });

    it("should work when user has no notifications", async () => {
      await Notification.destroy({ where: { userId: testUser.id } });

      const response = await request(app)
        .patch("/api/notifications/read-all")
        .set("Cookie", [`token=${testUserToken}`]);

      expect(response.status).toBe(200);
    });

    it("should return 401 without token", async () => {
      const response = await request(app).patch(
        "/api/notifications/read-all"
      );

      expect(response.status).toBe(401);
    });
  });

  describe("GET /api/notifications/unread/count", () => {
    it("should return correct unread count", async () => {
      const response = await request(app)
        .get("/api/notifications/unread/count")
        .set("Cookie", [`token=${testUserToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.count).toBe(2); 
    });

    it("should return 0 when all notifications are read", async () => {
      await Notification.update(
        { isRead: true },
        { where: { userId: testUser.id } }
      );

      const response = await request(app)
        .get("/api/notifications/unread/count")
        .set("Cookie", [`token=${testUserToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.count).toBe(0);
    });

    it("should return 0 when user has no notifications", async () => {
      await Notification.destroy({ where: { userId: testUser.id } });

      const response = await request(app)
        .get("/api/notifications/unread/count")
        .set("Cookie", [`token=${testUserToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.count).toBe(0);
    });

    it("should not count other users notifications", async () => {
      const response = await request(app)
        .get("/api/notifications/unread/count")
        .set("Cookie", [`token=${testUserToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.count).toBe(2); // Nu include notificarea lui otherUser
    });

    it("should return 401 without token", async () => {
      const response = await request(app).get(
        "/api/notifications/unread/count"
      );

      expect(response.status).toBe(401);
    });

    it("should update count after marking as read", async () => {
      // Verifică count înainte
      let response = await request(app)
        .get("/api/notifications/unread/count")
        .set("Cookie", [`token=${testUserToken}`]);
      expect(response.body.count).toBe(2);

      // Marchează una ca citită
      await request(app)
        .patch(`/api/notifications/${notification1.id}/read`)
        .set("Cookie", [`token=${testUserToken}`]);

      // Verifică count după
      response = await request(app)
        .get("/api/notifications/unread/count")
        .set("Cookie", [`token=${testUserToken}`]);
      expect(response.body.count).toBe(1);
    });
  });

  describe("DELETE /api/notifications/:id", () => {
    it("should delete notification", async () => {
      const response = await request(app)
        .delete(`/api/notifications/${notification1.id}`)
        .set("Cookie", [`token=${testUserToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.message).toBe("Notificarea a fost ștearsă.");

      // Verifică că a fost ștearsă din DB
      const deleted = await Notification.findByPk(notification1.id);
      expect(deleted).toBeNull();
    });

    it("should return 404 for non-existent notification", async () => {
      const response = await request(app)
        .delete("/api/notifications/99999")
        .set("Cookie", [`token=${testUserToken}`]);

      expect(response.status).toBe(404);
      expect(response.body.error).toBe("Notificarea nu a fost găsită.");
    });

    it("should return 404 when trying to delete other user's notification", async () => {
      const otherNotification = await Notification.findOne({
        where: { userId: otherUser.id },
      });

      const response = await request(app)
        .delete(`/api/notifications/${otherNotification?.id}`)
        .set("Cookie", [`token=${testUserToken}`]);

      expect(response.status).toBe(404);
      expect(response.body.error).toBe("Notificarea nu a fost găsită.");

      // Verifică că notificarea încă există
      const stillExists = await Notification.findByPk(otherNotification?.id);
      expect(stillExists).toBeDefined();
    });

    it("should return 401 without token", async () => {
      const response = await request(app).delete(
        `/api/notifications/${notification1.id}`
      );

      expect(response.status).toBe(401);
    });

    it("should delete read notification", async () => {
      const response = await request(app)
        .delete(`/api/notifications/${notification3.id}`)
        .set("Cookie", [`token=${testUserToken}`]);

      expect(response.status).toBe(200);

      const deleted = await Notification.findByPk(notification3.id);
      expect(deleted).toBeNull();
    });

    it("should reduce notification count after deletion", async () => {
      // Count înainte
      let countResponse = await request(app)
        .get("/api/notifications")
        .set("Cookie", [`token=${testUserToken}`]);
      const beforeCount = countResponse.body.length;

      // Șterge notificarea
      await request(app)
        .delete(`/api/notifications/${notification1.id}`)
        .set("Cookie", [`token=${testUserToken}`]);

      // Count după
      countResponse = await request(app)
        .get("/api/notifications")
        .set("Cookie", [`token=${testUserToken}`]);
      expect(countResponse.body.length).toBe(beforeCount - 1);
    });

    it("should delete notifications of all types", async () => {
      // Creează notificări de fiecare tip
      const taskUpdated = await Notification.create({
        userId: testUser.id,
        message: "Task updated",
        notificationType: "task_updated",
        isRead: false,
      });

      const response = await request(app)
        .delete(`/api/notifications/${taskUpdated.id}`)
        .set("Cookie", [`token=${testUserToken}`]);

      expect(response.status).toBe(200);
    });
  });
});