import request from "supertest";
import { app } from "../server";
import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";

import { User } from "../models/users.model";
import { Project } from "../models/projects.model";
import { ProjectMembership } from "../models/projectMemberships.model";
import { Task } from "../models/tasks.model";
import { Comment } from "../models/comments.model";

describe("Comment Routes", () => {
  let ownerUser: User;
  let managerUser: User;
  let memberUser: User;
  let outsiderUser: User;

  let ownerToken: string;
  let managerToken: string;
  let memberToken: string;
  let outsiderToken: string;

  let project: Project;
  let task: Task;
  let comment: Comment;

  beforeAll(async () => {
    ownerUser = await User.create({
      email: "owner@test.com",
      firstName: "Owner",
      lastName: "User",
      passwordHash: "hash",
      userRole: "admin",
      isConfirmed: true,
      isActive: true,
      confirmationToken: uuidv4(),
    });

    managerUser = await User.create({
      email: "manager@test.com",
      firstName: "Manager",
      lastName: "User",
      passwordHash: "hash",
      userRole: "user",
      isConfirmed: true,
      isActive: true,
      confirmationToken: uuidv4(),
    });

    memberUser = await User.create({
      email: "member@test.com",
      firstName: "Member",
      lastName: "User",
      passwordHash: "hash",
      userRole: "user",
      isConfirmed: true,
      isActive: true,
      confirmationToken: uuidv4(),
    });

    outsiderUser = await User.create({
      email: "outsider@test.com",
      firstName: "Outsider",
      lastName: "User",
      passwordHash: "hash",
      userRole: "user",
      isConfirmed: true,
      isActive: true,
      confirmationToken: uuidv4(),
    });

    ownerToken = jwt.sign(
      { id: ownerUser.id },
      process.env.JWT_SECRET || "secret"
    );
    managerToken = jwt.sign(
      { id: managerUser.id },
      process.env.JWT_SECRET || "secret"
    );
    memberToken = jwt.sign(
      { id: memberUser.id },
      process.env.JWT_SECRET || "secret"
    );
    outsiderToken = jwt.sign(
      { id: outsiderUser.id },
      process.env.JWT_SECRET || "secret"
    );

    project = await Project.create({
      name: "Comments Project",
      description: "Testing comments",
      createdBy: ownerUser.id,
    });

    await ProjectMembership.create({
      projectId: project.id,
      userId: managerUser.id,
      userRoleInProject: "manager",
    });

    await ProjectMembership.create({
      projectId: project.id,
      userId: memberUser.id,
      userRoleInProject: "member",
    });

    task = await Task.create({
      title: "Test Task",
      description: "Task for comments",
      status: "not_started",
      projectId: project.id,
      createdBy: ownerUser.id,
      assignedTo: memberUser.id,
    });
  });

  afterAll(async () => {
    await Comment.destroy({ where: {} });
    await Task.destroy({ where: {} });
    await ProjectMembership.destroy({ where: {} });
    await Project.destroy({ where: {} });
    await User.destroy({ where: {} });
  });

  describe("POST /api/comments/add", () => {
    it("should add comment as project member", async () => {
      const res = await request(app)
        .post("/api/tasks/comments/add")
        .set("Cookie", [`token=${memberToken}`])
        .send({
          taskId: task.id,
          content: "Comentariu test",
        });

      expect(res.status).toBe(201);
      expect(res.body.created).toBeDefined();
      expect(res.body.created.body).toBe("Comentariu test");

      comment = res.body.created;
    });

    it("should return 403 for outsider", async () => {
      const res = await request(app)
        .post("/api/tasks/comments/add")
        .set("Cookie", [`token=${outsiderToken}`])
        .send({
          taskId: task.id,
          content: "No access",
        });

      expect(res.status).toBe(403);
      expect(res.body.error).toContain("Nu aveți acces");
    });

    it("should return 400 for missing content", async () => {
      const res = await request(app)
        .post("/api/tasks/comments/add")
        .set("Cookie", [`token=${memberToken}`])
        .send({
          taskId: task.id,
        });

      expect(res.status).toBe(400);
      expect(res.body.errors).toBeDefined();
    });

    it("should return 401 without token", async () => {
      const res = await request(app)
        .post("/api/tasks/comments/add")
        .send({
          taskId: task.id,
          content: "No auth",
        });

      expect(res.status).toBe(401);
    });
  });

  describe("GET /api/comments/all/:taskId", () => {
    it("should return all comments for task", async () => {
      const res = await request(app)
        .get(`/api/tasks/comments/all/${task.id}`)
        .set("Cookie", [`token=${memberToken}`]);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.comments)).toBe(true);
      expect(res.body.comments.length).toBeGreaterThan(0);
    });

    it("should return 403 for outsider", async () => {
      const res = await request(app)
        .get(`/api/tasks/comments/all/${task.id}`)
        .set("Cookie", [`token=${outsiderToken}`]);

      expect(res.status).toBe(403);
    });

    it("should return 404 for invalid task", async () => {
      const res = await request(app)
        .get("/api/tasks/comments/all/999999")
        .set("Cookie", [`token=${memberToken}`]);

      expect(res.status).toBe(404);
    });
  });

  describe("DELETE /api/comments/delete/:commentId", () => {
    it("should allow author to delete comment", async () => {
      const res = await request(app)
        .delete(`/api/tasks/comments/delete/${comment.id}`)
        .set("Cookie", [`token=${memberToken}`]);

      expect(res.status).toBe(200);
      expect(res.body.message).toBe("Comentariu șters.");
    });

    it("should allow project manager to delete comment", async () => {
      const created = await Comment.create({
        taskId: task.id,
        authorId: memberUser.id,
        body: "Another comment",
      });

      const res = await request(app)
        .delete(`/api/tasks/comments/delete/${created.id}`)
        .set("Cookie", [`token=${managerToken}`]);

      expect(res.status).toBe(200);
    });

    it("should return 403 for outsider", async () => {
      const created = await Comment.create({
        taskId: task.id,
        authorId: memberUser.id,
        body: "Protected comment",
      });

      const res = await request(app)
        .delete(`/api/tasks/comments/delete/${created.id}`)
        .set("Cookie", [`token=${outsiderToken}`]);

      expect(res.status).toBe(403);
    });

    it("should return 404 for missing comment", async () => {
      const res = await request(app)
        .delete("/api/tasks/comments/delete/999999")
        .set("Cookie", [`token=${ownerToken}`]);

      expect(res.status).toBe(404);
    });
  });
});
