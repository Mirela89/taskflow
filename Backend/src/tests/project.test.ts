import request from "supertest";
import { app } from "../server";
import { User } from "../models/users.model";
import { Project } from "../models/projects.model";
import { Task } from "../models/tasks.model";
import { Sprint } from "../models/sprints.model";
import { ProjectMembership } from "../models/projectMemberships.model";
import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";

describe("Project Routes", () => {
  let adminToken: string;
  let managerToken: string;
  let userToken: string;
  let adminUser: User;
  let managerUser: User;
  let normalUser: User;
  let testProject: Project;

  beforeAll(async () => {
    // Creează admin user
    adminUser = await User.create({
      email: "admin@test.com",
      firstName: "Admin",
      lastName: "User",
      passwordHash: "hash",
      userRole: "admin",
      isConfirmed: true,
      isActive: true,
      confirmationToken: uuidv4(),
    });
    adminToken = jwt.sign(
      { id: adminUser.id.toString() },
      process.env.JWT_SECRET || "secret_key"
    );

    // Creează manager user
    managerUser = await User.create({
      email: "manager@test.com",
      firstName: "Manager",
      lastName: "User",
      passwordHash: "hash",
      userRole: "manager",
      isConfirmed: true,
      isActive: true,
      confirmationToken: uuidv4(),
    });
    managerToken = jwt.sign(
      { id: managerUser.id.toString() },
      process.env.JWT_SECRET || "secret_key"
    );

    // Creează normal user
    normalUser = await User.create({
      email: "user@test.com",
      firstName: "Normal",
      lastName: "User",
      passwordHash: "hash",
      userRole: "user",
      isConfirmed: true,
      isActive: true,
      confirmationToken: uuidv4(),
    });
    userToken = jwt.sign(
      { id: normalUser.id.toString() },
      process.env.JWT_SECRET || "secret_key"
    );
  });

  afterAll(async () => {
    await Task.destroy({ where: {} });
    await Sprint.destroy({ where: {} });
    await ProjectMembership.destroy({ where: {} });
    await Project.destroy({ where: {} });
    await User.destroy({ where: {} });
  });

  describe("POST /api/project/new-project", () => {
    afterEach(async () => {
      await Project.destroy({ where: { name: "Test Project" } });
    });


    it("should create project as manager", async () => {
      const response = await request(app)
        .post("/api/project/new-project")
        .set("Cookie", [`token=${managerToken}`])
        .send({
          name: "Test Project",
          description: "Manager's project",
        });

      expect(response.status).toBe(201);
      expect(response.body.project.name).toBe("Test Project");
      expect(response.body.project.createdBy).toBe(managerUser.id);
    });

    it("should return 403 when normal user tries to create project", async () => {
      const response = await request(app)
        .post("/api/project/new-project")
        .set("Cookie", [`token=${userToken}`])
        .send({
          name: "Test Project",
          description: "Should fail",
        });

      expect(response.status).toBe(403);
      expect(response.body.error).toBe(
        "Doar managerii sau adminii pot crea proiecte."
      );
    });

    it("should return 401 without token", async () => {
      const response = await request(app)
        .post("/api/project/new-project")
        .send({
          name: "Test Project",
          description: "Should fail",
        });

      expect(response.status).toBe(401);
    });

    it("should return 400 with missing required fields", async () => {
      const response = await request(app)
        .post("/api/project/new-project")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          // Missing name
          description: "Test",
        });

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
    });

    it("should create project with optional fields as null", async () => {
      const response = await request(app)
        .post("/api/project/new-project")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          name: "Test Project",
          description: "Minimal project",
          // No priority, no dueDate
        });

      expect(response.status).toBe(201);
      expect(response.body.project.priority).toBeNull();
      expect(response.body.project.dueDate).toBeNull();
    });
  });

  describe("GET /api/project/:projectId", () => {
    let project: Project;
    let sprint: Sprint;
    let task: Task;
    let memberUser: User;
    let memberToken: string;

    beforeEach(async () => {
      // Creează un proiect
      project = await Project.create({
        name: "Details Test Project",
        description: "For testing details endpoint",
        priority: "medium",
        dueDate: new Date("2025-12-31"),
        createdBy: adminUser.id,
      });

      // Creează un membru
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
      memberToken = jwt.sign(
        { id: memberUser.id.toString() },
        process.env.JWT_SECRET || "secret_key"
      );

      await ProjectMembership.create({
        projectId: project.id,
        userId: memberUser.id,
        userRoleInProject: "member",
      });

      // Creează un sprint
      sprint = await Sprint.create({
        name: "Sprint 1",
        description: "First sprint",
        projectId: project.id,
        createdBy: managerUser.id,
        startDate: new Date("2025-01-01"),
        endDate: new Date("2025-01-14"),
      });

      // Creează un task
      task = await Task.create({
        title: "Test Task",
        description: "A test task",
        status: "in_progress",
        priority: "high",
        projectId: project.id,
        assignedTo: memberUser.id,
        createdBy: managerUser.id,
        sprintId: sprint.id,
        storyPointEstimate: 5,
        dueDate: new Date("2025-01-10"),
      });
    });

    afterEach(async () => {
      await Task.destroy({ where: {} });
      await Sprint.destroy({ where: {} });
      await ProjectMembership.destroy({ where: {} });
      await Project.destroy({ where: {} });
      await User.destroy({ where: { email: "member@test.com" } });
    });

    it("should return project details for creator", async () => {
      const response = await request(app)
        .get(`/api/project/${project.id}`)
        .set("Cookie", [`token=${adminToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.project).toBeDefined();
      expect(response.body.project.id).toBe(project.id);
      expect(response.body.project.name).toBe("Details Test Project");
      expect(response.body.project.creator.id).toBe(adminUser.id);
      expect(response.body.members).toHaveLength(1);
      expect(response.body.tasks).toHaveLength(1);
      expect(response.body.sprints).toHaveLength(1);
    });

    it("should return project details for member", async () => {
      const response = await request(app)
        .get(`/api/project/${project.id}`)
        .set("Cookie", [`token=${memberToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.project.id).toBe(project.id);
      expect(response.body.members[0].userId).toBe(memberUser.id);
    });

    it("should return 403 for non-member user", async () => {
      const response = await request(app)
        .get(`/api/project/${project.id}`)
        .set("Cookie", [`token=${userToken}`]);

      expect(response.status).toBe(403);
      expect(response.body.error).toContain("Nu ai acces la acest proiect");
    });

    it("should return 404 for non-existent project", async () => {
      const response = await request(app)
        .get("/api/project/99999")
        .set("Cookie", [`token=${adminToken}`]);

      expect(response.status).toBe(404);
      expect(response.body.error).toBe("Proiectul nu există.");
    });

    it("should return 401 without token", async () => {
      const response = await request(app).get(`/api/project/${project.id}`);

      expect(response.status).toBe(401);
    });

    it("should include task assignee and sprint details", async () => {
      const response = await request(app)
        .get(`/api/project/${project.id}`)
        .set("Cookie", [`token=${adminToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.tasks[0].assignee).toBeDefined();
      expect(response.body.tasks[0].assignee.id).toBe(memberUser.id);
      expect(response.body.tasks[0].sprint).toBeDefined();
      expect(response.body.tasks[0].sprint.id).toBe(sprint.id);
    });

    it("should return 400 with invalid projectId", async () => {
      const response = await request(app)
        .get("/api/project/invalid")
        .set("Cookie", [`token=${adminToken}`]);

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
    });
  });

  describe("GET /api/project/:projectId/progress", () => {
    let project: Project;

    beforeEach(async () => {
      project = await Project.create({
        name: "Progress Test Project",
        description: "For testing progress endpoint",
        createdBy: adminUser.id,
      });

      // Creează task-uri cu diferite statusuri
      await Task.create({
        title: "Completed Task 1",
        description: "Done",
        status: "completed",
        priority: "medium",
        createdBy: managerUser.id,
        projectId: project.id,
        storyPointEstimate: 5,
      });

      await Task.create({
        title: "Completed Task 2",
        description: "Done",
        status: "completed",
        priority: "medium",
        createdBy: managerUser.id,
        projectId: project.id,
        storyPointEstimate: 3,
      });

      await Task.create({
        title: "In Progress Task",
        description: "Working",
        status: "in_progress",
        priority: "high",
        projectId: project.id,
        createdBy: managerUser.id,
        storyPointEstimate: 8,
      });

      await Task.create({
        title: "Todo Task",
        description: "Not started",
        status: "not_started",
        priority: "low",
        projectId: project.id,
        createdBy: managerUser.id,
        storyPointEstimate: 2,
      });

      await Task.create({
        title: "Unestimated Task",
        description: "No estimate",
        status: "not_started",
        priority: "low",
        projectId: project.id,
        createdBy: managerUser.id,
        // No storyPointEstimate
      });
    });

    afterEach(async () => {
      await Task.destroy({ where: {} });
      await Project.destroy({ where: {} });
    });

    it("should return correct progress statistics", async () => {
      const response = await request(app)
        .get(`/api/project/${project.id}/progress`)
        .set("Cookie", [`token=${adminToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.progress).toBe(40); // 2/5 tasks completed = 40%
      expect(response.body.tasks.totalTasks).toBe(5);
      expect(response.body.tasks.completedTasks).toBe(2);
      expect(response.body.tasks.remainingTasks).toBe(3);
      expect(response.body.storyPoints.totalStoryPoints).toBe(18); // 5+3+8+2
      expect(response.body.storyPoints.completedStoryPoints).toBe(8); // 5+3
      expect(response.body.storyPoints.remainingStoryPoints).toBe(10); // 18-8
      expect(response.body.storyPoints.estimatedTasks).toBe(4);
      expect(response.body.storyPoints.unestimatedTasks).toBe(1);
    });

    it("should return 0% progress for project with no tasks", async () => {
      const emptyProject = await Project.create({
        name: "Empty Project",
        description: "No tasks",
        createdBy: adminUser.id,
      });

      const response = await request(app)
        .get(`/api/project/${emptyProject.id}/progress`)
        .set("Cookie", [`token=${adminToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.progress).toBe(0);
      expect(response.body.tasks.totalTasks).toBe(0);
      expect(response.body.storyPoints.totalStoryPoints).toBe(0);

      await Project.destroy({ where: { id: emptyProject.id } });
    });

    it("should return 403 for non-member user", async () => {
      const response = await request(app)
        .get(`/api/project/${project.id}/progress`)
        .set("Cookie", [`token=${userToken}`]);

      expect(response.status).toBe(403);
    });

    it("should return 404 for non-existent project", async () => {
      const response = await request(app)
        .get("/api/project/99999/progress")
        .set("Cookie", [`token=${adminToken}`]);

      expect(response.status).toBe(404);
    });

    it("should return 401 without token", async () => {
      const response = await request(app).get(
        `/api/project/${project.id}/progress`
      );

      expect(response.status).toBe(401);
    });

    it("should handle 100% completion correctly", async () => {
      // Marchează toate task-urile ca completate
      await Task.update(
        { status: "completed" },
        { where: { projectId: project.id } }
      );

      const response = await request(app)
        .get(`/api/project/${project.id}/progress`)
        .set("Cookie", [`token=${adminToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.progress).toBe(100);
      expect(response.body.tasks.completedTasks).toBe(5);
      expect(response.body.tasks.remainingTasks).toBe(0);
    });
  });
});