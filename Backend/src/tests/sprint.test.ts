import request from "supertest";
import { app } from "../server";
import { User } from "../models/users.model";
import { Project } from "../models/projects.model";
import { Sprint } from "../models/sprints.model";
import { ProjectMembership } from "../models/projectMemberships.model";
import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";

/**
 * Helper pentru date mereu valide (viitor)
 */
const getValidSprintDates = (startOffsetDays = 1, durationDays = 14) => {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() + startOffsetDays);

  const endDate = new Date(startDate);
  endDate.setDate(endDate.getDate() + durationDays);

  return {
    startDate: startDate.toISOString(),
    endDate: endDate.toISOString(),
  };
};

describe("Sprint Routes", () => {
  let adminUser: User;
  let managerUser: User;
  let developerUser: User;
  let outsiderUser: User;

  let adminToken: string;
  let managerToken: string;
  let developerToken: string;
  let outsiderToken: string;

  let testProject: Project;

  beforeAll(async () => {
    // Admin (creator proiect)
    adminUser = await User.create({
      email: "sprintadmin@test.com",
      firstName: "Sprint",
      lastName: "Admin",
      passwordHash: "hash",
      userRole: "admin",
      isConfirmed: true,
      isActive: true,
      confirmationToken: uuidv4(),
    });

    adminToken = jwt.sign(
      { id: adminUser.id },
      process.env.JWT_SECRET || "secret_key"
    );

    // Manager
    managerUser = await User.create({
      email: "sprintmanager@test.com",
      firstName: "Sprint",
      lastName: "Manager",
      passwordHash: "hash",
      userRole: "user",
      isConfirmed: true,
      isActive: true,
      confirmationToken: uuidv4(),
    });

    managerToken = jwt.sign(
      { id: managerUser.id },
      process.env.JWT_SECRET || "secret_key"
    );

    // Developer
    developerUser = await User.create({
      email: "sprintdev@test.com",
      firstName: "Sprint",
      lastName: "Developer",
      passwordHash: "hash",
      userRole: "user",
      isConfirmed: true,
      isActive: true,
      confirmationToken: uuidv4(),
    });

    developerToken = jwt.sign(
      { id: developerUser.id },
      process.env.JWT_SECRET || "secret_key"
    );

    // Outsider
    outsiderUser = await User.create({
      email: "sprintoutsider@test.com",
      firstName: "Sprint",
      lastName: "Outsider",
      passwordHash: "hash",
      userRole: "user",
      isConfirmed: true,
      isActive: true,
      confirmationToken: uuidv4(),
    });

    outsiderToken = jwt.sign(
      { id: outsiderUser.id },
      process.env.JWT_SECRET || "secret_key"
    );

    // Proiect test
    testProject = await Project.create({
      name: "Sprint Test Project",
      description: "For testing sprints",
      createdBy: adminUser.id,
    });

    await ProjectMembership.create({
      projectId: testProject.id,
      userId: managerUser.id,
      userRoleInProject: "manager",
    });

    await ProjectMembership.create({
      projectId: testProject.id,
      userId: developerUser.id,
      userRoleInProject: "member",
    });
  });

  afterAll(async () => {
    await Sprint.destroy({ where: {} });
    await ProjectMembership.destroy({ where: {} });
    await Project.destroy({ where: {} });
    await User.destroy({ where: {} });
  });

  describe("POST /api/sprints/add-sprint", () => {
    afterEach(async () => {
      await Sprint.destroy({ where: { name: "Test Sprint" } });
    });

    it("should create sprint as project creator", async () => {
      const { startDate, endDate } = getValidSprintDates();

      const response = await request(app)
        .post("/api/sprints/add-sprint")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          projectId: testProject.id,
          name: "Test Sprint",
          description: "Sprint created by admin",
          startDate,
          endDate,
        });

      expect(response.status).toBe(201);
      expect(response.body.message).toBe("Sprint creat cu succes");
      expect(response.body.sprint).toBeDefined();
      expect(response.body.sprint.name).toBe("Test Sprint");
      expect(response.body.sprint.projectId).toBe(testProject.id);
      expect(response.body.sprint.createdBy).toBe(adminUser.id);

      const sprint = await Sprint.findOne({ where: { name: "Test Sprint" } });
      expect(sprint).toBeDefined();
      expect(sprint?.description).toBe("Sprint created by admin");
    });

    it("should create sprint as project manager", async () => {
      const { startDate, endDate } = getValidSprintDates();

      const response = await request(app)
        .post("/api/sprints/add-sprint")
        .set("Cookie", [`token=${managerToken}`])
        .send({
          projectId: testProject.id,
          name: "Test Sprint",
          description: "Sprint created by manager",
          startDate,
          endDate,
        });

      expect(response.status).toBe(201);
      expect(response.body.sprint.createdBy).toBe(managerUser.id);
    });

    it("should return 403 when developer tries to create sprint", async () => {
      const { startDate, endDate } = getValidSprintDates();

      const response = await request(app)
        .post("/api/sprints/add-sprint")
        .set("Cookie", [`token=${developerToken}`])
        .send({
          projectId: testProject.id,
          name: "Test Sprint",
          description: "Should fail",
          startDate,
          endDate,
        });

      expect(response.status).toBe(403);
      expect(response.body.error).toContain(
        "Doar creatorul proiectului sau un manager"
      );
    });

    it("should return 403 when outsider tries to create sprint", async () => {
      const { startDate, endDate } = getValidSprintDates();

      const response = await request(app)
        .post("/api/sprints/add-sprint")
        .set("Cookie", [`token=${outsiderToken}`])
        .send({
          projectId: testProject.id,
          name: "Test Sprint",
          description: "Should fail",
          startDate,
          endDate,
        });

      expect(response.status).toBe(403);
      expect(response.body.error).toContain(
        "Doar creatorul proiectului sau un manager"
      );
    });

    it("should return 404 for non-existent project", async () => {
      const { startDate, endDate } = getValidSprintDates();

      const response = await request(app)
        .post("/api/sprints/add-sprint")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          projectId: 999999,
          name: "Test Sprint",
          description: "Non-existent project",
          startDate,
          endDate,
        });

      expect(response.status).toBe(404);
      expect(response.body.error).toBe("Proiectul nu există.");
    });

    it("should return 400 with missing required fields", async () => {
      const response = await request(app)
        .post("/api/sprints/add-sprint")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          projectId: testProject.id,
          name: "Test Sprint",
        });

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
    });

    it("should return 400 with invalid date format", async () => {
      const response = await request(app)
        .post("/api/sprints/add-sprint")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          projectId: testProject.id,
          name: "Test Sprint",
          description: "Invalid dates",
          startDate: "invalid-date",
          endDate: "invalid-date",
        });

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
    });

    it("should return 400 when endDate is before startDate", async () => {
      const { startDate } = getValidSprintDates();
      const endDate = new Date(startDate);
      endDate.setDate(endDate.getDate() - 1);

      const response = await request(app)
        .post("/api/sprints/add-sprint")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          projectId: testProject.id,
          name: "Test Sprint",
          description: "End before start",
          startDate,
          endDate: endDate.toISOString(),
        });

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
    });

    it("should return 401 without token", async () => {
      const { startDate, endDate } = getValidSprintDates();

      const response = await request(app)
        .post("/api/sprints/add-sprint")
        .send({
          projectId: testProject.id,
          name: "Test Sprint",
          description: "No auth",
          startDate,
          endDate,
        });

      expect(response.status).toBe(401);
      expect(response.body.error).toBe("Neautentificat.");
    });

    it("should create sprint with same name in different projects", async () => {
      const { startDate, endDate } = getValidSprintDates();

      const anotherProject = await Project.create({
        name: "Another Project",
        description: "Second project",
        createdBy: adminUser.id,
      });

      const response = await request(app)
        .post("/api/sprints/add-sprint")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          projectId: anotherProject.id,
          name: "Test Sprint",
          description: "Same name, different project",
          startDate,
          endDate,
        });

      expect(response.status).toBe(201);
      expect(response.body.sprint.projectId).toBe(anotherProject.id);

      await Sprint.destroy({ where: { projectId: anotherProject.id } });
      await Project.destroy({ where: { id: anotherProject.id } });
    });

    it("should accept ISO date strings", async () => {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() + 2);

      const endDate = new Date(startDate);
      endDate.setDate(endDate.getDate() + 10);

      const response = await request(app)
        .post("/api/sprints/add-sprint")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          projectId: testProject.id,
          name: "Test Sprint",
          description: "ISO dates",
          startDate: startDate.toISOString(),
          endDate: endDate.toISOString(),
        });

      expect(response.status).toBe(201);
      expect(response.body.sprint.startDate).toBeDefined();
      expect(response.body.sprint.endDate).toBeDefined();
    });
  });
});
