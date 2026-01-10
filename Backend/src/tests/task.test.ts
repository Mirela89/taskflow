import request from "supertest";
import { app } from "../server";
import { User } from "../models/users.model";
import { Project } from "../models/projects.model";
import { Task } from "../models/tasks.model";
import { Sprint } from "../models/sprints.model";
import { ProjectMembership } from "../models/projectMemberships.model";
import { FavoriteItem } from "../models/favorites.model";
import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";

// Mock NotificationService pentru a nu trimite notificări în teste
jest.mock("../services/notificationService", () => ({
  NotificationService: {
    notify: jest.fn(),
  },
}));

describe("Task Routes", () => {
  let adminUser: User;
  let managerUser: User;
  let developerUser: User;
  let outsiderUser: User;
  let adminToken: string;
  let managerToken: string;
  let developerToken: string;
  let outsiderToken: string;
  let testProject: Project;
  let testSprint: Sprint;

  beforeAll(async () => {
    // Creează admin user (project creator)
    adminUser = await User.create({
      email: "taskadmin@test.com",
      firstName: "Task",
      lastName: "Admin",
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
      email: "taskmanager@test.com",
      firstName: "Task",
      lastName: "Manager",
      passwordHash: "hash",
      userRole: "user",
      isConfirmed: true,
      isActive: true,
      confirmationToken: uuidv4(),
    });
    managerToken = jwt.sign(
      { id: managerUser.id.toString() },
      process.env.JWT_SECRET || "secret_key"
    );

    // Creează developer user
    developerUser = await User.create({
      email: "taskdev@test.com",
      firstName: "Task",
      lastName: "Developer",
      passwordHash: "hash",
      userRole: "user",
      isConfirmed: true,
      isActive: true,
      confirmationToken: uuidv4(),
    });
    developerToken = jwt.sign(
      { id: developerUser.id.toString() },
      process.env.JWT_SECRET || "secret_key"
    );

    // Creează outsider user (nu face parte din proiect)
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
    outsiderToken = jwt.sign(
      { id: outsiderUser.id.toString() },
      process.env.JWT_SECRET || "secret_key"
    );

    // Creează proiect de test
    testProject = await Project.create({
      name: "Task Test Project",
      description: "For testing tasks",
      createdBy: adminUser.id,
    });

    // Adaugă manager în proiect
    await ProjectMembership.create({
      projectId: testProject.id,
      userId: managerUser.id,
      userRoleInProject: "manager",
    });

    // Adaugă developer în proiect
    await ProjectMembership.create({
      projectId: testProject.id,
      userId: developerUser.id,
      userRoleInProject: "member",
    });

    // Creează sprint de test
    testSprint = await Sprint.create({
      name: "Test Sprint",
      description: "Sprint for testing",
      projectId: testProject.id,
      createdBy: managerUser.id,
      startDate: new Date("2025-01-01"),
      endDate: new Date("2025-01-14"),
    });
  });

  afterAll(async () => {
    await FavoriteItem.destroy({ where: {} });
    await Task.destroy({ where: {} });
    await Sprint.destroy({ where: {} });
    await ProjectMembership.destroy({ where: {} });
    await Project.destroy({ where: {} });
    await User.destroy({ where: {} });
  });

  describe("POST /api/tasks/add", () => {
    afterEach(async () => {
      await Task.destroy({ where: { title: "New Test Task" } });
    });

    it("should create task as project creator", async () => {
      const response = await request(app)
        .post("/api/tasks/add")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          projectId: testProject.id,
          title: "New Test Task",
          description: "Task created by admin",
          status: "not_started",
          priority: "high",
          storyPointEstimate: 5,
        });

      expect(response.status).toBe(201);
      expect(response.body.task).toBeDefined();
      expect(response.body.task.title).toBe("New Test Task");
      expect(response.body.task.projectId).toBe(testProject.id);
      expect(response.body.task.createdBy).toBe(adminUser.id);
    });

    it("should create task as project manager", async () => {
      const response = await request(app)
        .post("/api/tasks/add")
        .set("Cookie", [`token=${managerToken}`])
        .send({
          projectId: testProject.id,
          title: "New Test Task",
          description: "Task created by manager",
          status: "in_progress",
        });

      expect(response.status).toBe(201);
      expect(response.body.task.title).toBe("New Test Task");
      expect(response.body.task.createdBy).toBe(managerUser.id);
    });

    it("should create task with sprint assignment", async () => {
      const response = await request(app)
        .post("/api/tasks/add")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          projectId: testProject.id,
          title: "New Test Task",
          description: "Task with sprint",
          status: "not_started",
          sprintId: testSprint.id,
        });

      expect(response.status).toBe(201);
      expect(response.body.task.sprintId).toBe(testSprint.id);
    });

    it("should create task with assignee", async () => {
      const response = await request(app)
        .post("/api/tasks/add")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          projectId: testProject.id,
          title: "New Test Task",
          description: "Task assigned",
          status: "not_started",
          assignedTo: developerUser.id,
        });

      expect(response.status).toBe(201);
      expect(response.body.task.assignedTo).toBe(developerUser.id);
      expect(response.body.task.assignedBy).toBe(adminUser.id);
    });

    it("should return 403 when developer tries to create task", async () => {
      const response = await request(app)
        .post("/api/tasks/add")
        .set("Cookie", [`token=${developerToken}`])
        .send({
          projectId: testProject.id,
          title: "New Test Task",
          description: "Should fail",
          status: "not_started",
        });

      expect(response.status).toBe(403);
      expect(response.body.error).toContain("Nu ai permisiunea");
    });

    it("should return 404 for non-existent project", async () => {
      const response = await request(app)
        .post("/api/tasks/add")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          projectId: 99999,
          title: "New Test Task",
          description: "Invalid project",
          status: "not_started",
        });

      expect(response.status).toBe(404);
      expect(response.body.error).toBe("Proiectul nu există.");
    });

    it("should return 400 for invalid sprint", async () => {
      const response = await request(app)
        .post("/api/tasks/add")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          projectId: testProject.id,
          title: "New Test Task",
          description: "Invalid sprint",
          status: "not_started",
          sprintId: 99999,
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain("Sprintul specificat nu există");
    });

    it("should return 400 with missing required fields", async () => {
      const response = await request(app)
        .post("/api/tasks/add")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          projectId: testProject.id,
          // Missing title, description, status
        });

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
    });

    it("should return 401 without token", async () => {
      const response = await request(app)
        .post("/api/tasks/add")
        .send({
          projectId: testProject.id,
          title: "New Test Task",
          description: "No auth",
          status: "not_started",
        });

      expect(response.status).toBe(401);
    });
  });

  describe("POST /api/tasks/assign-task", () => {
    let taskToAssign: Task;

    beforeEach(async () => {
      taskToAssign = await Task.create({
        projectId: testProject.id,
        title: "Task to Assign",
        description: "Will be assigned",
        status: "not_started",
        createdBy: adminUser.id,
      });
    });

    afterEach(async () => {
      await Task.destroy({ where: { id: taskToAssign.id } });
    });

    it("should assign task as project creator", async () => {
      const response = await request(app)
        .post("/api/tasks/assign-task")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          taskId: taskToAssign.id,
          memberId: developerUser.id,
        });

      expect(response.status).toBe(200);
      expect(response.body.message).toBe("Task asignat cu succes.");
      expect(response.body.task.assignedTo).toBe(developerUser.id);
      expect(response.body.task.assignedBy).toBe(adminUser.id);

      // Verifică în DB
      const updatedTask = await Task.findByPk(taskToAssign.id);
      expect(updatedTask?.assignedTo).toBe(developerUser.id);
    });

    it("should assign task as project manager", async () => {
      const response = await request(app)
        .post("/api/tasks/assign-task")
        .set("Cookie", [`token=${managerToken}`])
        .send({
          taskId: taskToAssign.id,
          memberId: developerUser.id,
        });

      expect(response.status).toBe(200);
      expect(response.body.task.assignedTo).toBe(developerUser.id);
      expect(response.body.task.assignedBy).toBe(managerUser.id);
    });


    it("should return 403 when developer tries to assign", async () => {
      const response = await request(app)
        .post("/api/tasks/assign-task")
        .set("Cookie", [`token=${developerToken}`])
        .send({
          taskId: taskToAssign.id,
          memberId: developerUser.id,
        });

      expect(response.status).toBe(403);
      expect(response.body.error).toContain("Nu ai permisiunea");
    });

    it("should return 400 when assigning to non-member", async () => {
      const response = await request(app)
        .post("/api/tasks/assign-task")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          taskId: taskToAssign.id,
          memberId: outsiderUser.id,
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain("nu face parte din acest proiect");
    });

    it("should return 404 for non-existent task", async () => {
      const response = await request(app)
        .post("/api/tasks/assign-task")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          taskId: 99999,
          memberId: developerUser.id,
        });

      expect(response.status).toBe(404);
      expect(response.body.error).toBe("Task-ul nu există.");
    });

    it("should return 401 without token", async () => {
      const response = await request(app)
        .post("/api/tasks/assign-task")
        .send({
          taskId: taskToAssign.id,
          memberId: developerUser.id,
        });

      expect(response.status).toBe(401);
    });
  });

  describe("GET /api/tasks/my-tasks", () => {
    let assignedTask: Task;
    let managedProjectTask: Task;
    let otherTask: Task;

    beforeEach(async () => {
      // Task asignat developerului
      assignedTask = await Task.create({
        projectId: testProject.id,
        title: "Assigned to Developer",
        description: "Developer's task",
        status: "in_progress",
        priority: "high",
        assignedTo: developerUser.id,
        createdBy: adminUser.id,
        sprintId: testSprint.id,
      });

      // Task în proiect managerat de manager
      managedProjectTask = await Task.create({
        projectId: testProject.id,
        title: "Task in Managed Project",
        description: "Manager can see this",
        status: "not_started",
        priority: "medium",
        createdBy: adminUser.id,
      });

      // Task într-un alt proiect (nu ar trebui să apară)
      const otherProject = await Project.create({
        name: "Other Project",
        description: "Not related",
        createdBy: outsiderUser.id,
      });

      otherTask = await Task.create({
        projectId: otherProject.id,
        title: "Other Task",
        description: "Should not appear",
        status: "completed",
        createdBy: outsiderUser.id,
      });

      // Adaugă task la favorite
      await FavoriteItem.create({
        userId: developerUser.id,
        taskId: assignedTask.id,
      });
    });

    afterEach(async () => {
      await FavoriteItem.destroy({ where: {} });
      await Task.destroy({ where: {} });
      await Project.destroy({ where: { name: "Other Project" } });
    });

    it("should return tasks assigned to developer", async () => {
      const response = await request(app)
        .get("/api/tasks/my-tasks")
        .set("Cookie", [`token=${developerToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.tasks).toBeDefined();
      
      const taskIds = response.body.tasks.map((t: any) => t.id.toString());
      expect(taskIds).toContain(assignedTask.id.toString());
    });


    it("should filter by status", async () => {
      const response = await request(app)
        .get("/api/tasks/my-tasks?status=in_progress")
        .set("Cookie", [`token=${developerToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.tasks.every((t: any) => t.status === "in_progress")).toBe(true);
    });

    it("should filter by priority", async () => {
      const response = await request(app)
        .get("/api/tasks/my-tasks?priority=high")
        .set("Cookie", [`token=${developerToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.tasks.every((t: any) => t.priority === "high")).toBe(true);
    });

    it("should filter by favorite", async () => {
      const response = await request(app)
        .get("/api/tasks/my-tasks?isFavorite=true")
        .set("Cookie", [`token=${developerToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.tasks.every((t: any) => t.isFavorite === true)).toBe(true);
      
      const taskIds = response.body.tasks.map((t: any) => t.id);
      expect(taskIds).toContain(assignedTask.id);
    });

    it("should include project, assignee, and sprint details", async () => {
      const response = await request(app)
        .get("/api/tasks/my-tasks")
        .set("Cookie", [`token=${developerToken}`]);

      expect(response.status).toBe(200);
      
      const task = response.body.tasks.find((t: any) => t.id === assignedTask.id);
      expect(task.project).toBeDefined();
      expect(task.project.id).toBe(testProject.id);
      expect(task.assignee).toBeDefined();
      expect(task.assignee.firstName).toBe("Task");
      expect(task.sprint).toBeDefined();
      expect(task.sprint.id).toBe(testSprint.id);
    });

    it("should return 401 without token", async () => {
      const response = await request(app).get("/api/tasks/my-tasks");

      expect(response.status).toBe(401);
    });

    it("should combine multiple filters", async () => {
      const response = await request(app)
        .get("/api/tasks/my-tasks?status=in_progress&priority=high&isFavorite=true")
        .set("Cookie", [`token=${developerToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.tasks.every((t: any) => 
        t.status === "in_progress" && 
        t.priority === "high" && 
        t.isFavorite === true
      )).toBe(true);
    });
  });
});