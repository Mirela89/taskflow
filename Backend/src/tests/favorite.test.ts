/* eslint-disable @typescript-eslint/no-explicit-any */
import request from "supertest";
import { app } from "../server";
import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";

import { User } from "../models/users.model";
import { Project } from "../models/projects.model";
import { ProjectMembership } from "../models/projectMemberships.model";
import { Task } from "../models/tasks.model";
import { FavoriteItem } from "../models/favorites.model";

describe("Favorite Task Routes", () => {
  let memberUser: User;
  let outsiderUser: User;

  let memberToken: string;
  let outsiderToken: string;

  let project: Project;
  let task: Task;

  beforeAll(async () => {
    memberUser = await User.create({
      email: "favmember@test.com",
      firstName: "Fav",
      lastName: "Member",
      passwordHash: "hash",
      userRole: "user",
      isConfirmed: true,
      isActive: true,
      confirmationToken: uuidv4(),
    });

    outsiderUser = await User.create({
      email: "favoutsider@test.com",
      firstName: "Fav",
      lastName: "Outsider",
      passwordHash: "hash",
      userRole: "user",
      isConfirmed: true,
      isActive: true,
      confirmationToken: uuidv4(),
    });

    memberToken = jwt.sign(
      { id: memberUser.id },
      process.env.JWT_SECRET || "secret"
    );

    outsiderToken = jwt.sign(
      { id: outsiderUser.id },
      process.env.JWT_SECRET || "secret"
    );

    project = await Project.create({
      name: "Favorite Project",
      description: "Testing favorites",
      createdBy: memberUser.id,
    });

    await ProjectMembership.create({
      projectId: project.id,
      userId: memberUser.id,
      userRoleInProject: "member",
    });

    task = await Task.create({
      title: "Favorite Task",
      description: "Task for favorites",
      status: "not_started",
      projectId: project.id,
      createdBy: memberUser.id,
      assignedTo: memberUser.id,
    });
  });

  afterAll(async () => {
    await FavoriteItem.destroy({ where: {} });
    await Task.destroy({ where: {} });
    await ProjectMembership.destroy({ where: {} });
    await Project.destroy({ where: {} });
    await User.destroy({ where: {} });
  });

  describe("POST /api/tasks/favorites/add", () => {
    it("should add task to favorites", async () => {
      const res = await request(app)
        .post("/api/tasks/favorites/add")
        .set("Cookie", [`token=${memberToken}`])
        .send({ taskId: task.id });

      expect(res.status).toBe(201);
      expect(res.body.message).toBe("Adăugat la favorite.");
    });

    it("should not duplicate favorite", async () => {
      const res = await request(app)
        .post("/api/tasks/favorites/add")
        .set("Cookie", [`token=${memberToken}`])
        .send({ taskId: task.id });

      expect(res.status).toBe(200);
      expect(res.body.message).toBe("Deja favorit.");
    });

    it("should return 400 for missing taskId", async () => {
      const res = await request(app)
        .post("/api/tasks/favorites/add")
        .set("Cookie", [`token=${memberToken}`])
        .send({});

      expect(res.status).toBe(400);
    });

    it("should return 401 without token", async () => {
      const res = await request(app)
        .post("/api/tasks/favorites/add")
        .send({ taskId: task.id });

      expect(res.status).toBe(401);
    });
  });

  describe("DELETE /api/tasks/favorites/:taskId", () => {
    it("should remove task from favorites", async () => {
      const res = await request(app)
        .delete(`/api/tasks/favorites/${task.id}`)
        .set("Cookie", [`token=${memberToken}`]);

      expect(res.status).toBe(200);
      expect(res.body.message).toBe("Șters de la favorite.");
    });

    it("should return 401 without token", async () => {
      const res = await request(app)
        .delete(`/api/tasks/favorites/${task.id}`);

      expect(res.status).toBe(401);
    });
  });
});
