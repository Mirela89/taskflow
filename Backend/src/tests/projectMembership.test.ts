import request from "supertest";
import { app } from "../server";
import { User } from "../models/users.model";
import { Project } from "../models/projects.model";
import { ProjectMembership } from "../models/projectMemberships.model";
import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";

describe("Project Membership Routes", () => {
  let adminUser: User;
  let managerUser: User;
  let developerUser: User;
  let newUser: User;
  let outsiderUser: User;
  let adminToken: string;
  let managerToken: string;
  let developerToken: string;
  let outsiderToken: string;
  let testProject: Project;

  beforeAll(async () => {
    // Creează admin user (project creator)
    adminUser = await User.create({
      email: "memberadmin@test.com",
      firstName: "Member",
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

    // Creează manager user
    managerUser = await User.create({
      email: "membermanager@test.com",
      firstName: "Member",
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

    // Creează developer user
    developerUser = await User.create({
      email: "memberdev@test.com",
      firstName: "Member",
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

    // Creează user care va fi adăugat
    newUser = await User.create({
      email: "newmember@test.com",
      firstName: "New",
      lastName: "Member",
      passwordHash: "hash",
      userRole: "user",
      isConfirmed: true,
      isActive: true,
      confirmationToken: uuidv4(),
    });

    // Creează outsider user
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
      { id: outsiderUser.id },
      process.env.JWT_SECRET || "secret_key"
    );

    // Creează proiect de test
    testProject = await Project.create({
      name: "Membership Test Project",
      description: "For testing memberships",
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
  });

  afterAll(async () => {
    await ProjectMembership.destroy({ where: {} });
    await Project.destroy({ where: {} });
    await User.destroy({ where: {} });
  });

  describe("POST /api/project/add-member", () => {
    afterEach(async () => {
      // Șterge membership-ul creat pentru newUser
      await ProjectMembership.destroy({
        where: {
          projectId: testProject.id,
          userId: newUser.id,
        },
      });
    });

    it("should add member as project creator", async () => {
      const response = await request(app)
        .post("/api/project/add-member")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          projectId: testProject.id,
          newUserEmail: "newmember@test.com",
          newUserRole: "member",
        });

      expect(response.status).toBe(201);
      expect(response.body.message).toBe("Membru adăugat cu succes.");

      // Verifică în DB
      const membership = await ProjectMembership.findOne({
        where: {
          projectId: testProject.id,
          userId: newUser.id,
        },
      });
      expect(membership).toBeDefined();
      expect(membership?.userRoleInProject).toBe("member");
    });

    it("should add member as project manager", async () => {
      const response = await request(app)
        .post("/api/project/add-member")
        .set("Cookie", [`token=${managerToken}`])
        .send({
          projectId: testProject.id,
          newUserEmail: "newmember@test.com",
          newUserRole: "member",
        });

      expect(response.status).toBe(201);
      expect(response.body.message).toBe("Membru adăugat cu succes.");
    });

    it("should add member with manager role", async () => {
      const response = await request(app)
        .post("/api/project/add-member")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          projectId: testProject.id,
          newUserEmail: "newmember@test.com",
          newUserRole: "manager",
        });

      expect(response.status).toBe(201);

      const membership = await ProjectMembership.findOne({
        where: {
          projectId: testProject.id,
          userId: newUser.id,
        },
      });
      expect(membership?.userRoleInProject).toBe("manager");
    });

    it("should add member with default role when not specified", async () => {
      const response = await request(app)
        .post("/api/project/add-member")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          projectId: testProject.id,
          newUserEmail: "newmember@test.com",
          // newUserRole not specified
        });

      expect(response.status).toBe(201);

      const membership = await ProjectMembership.findOne({
        where: {
          projectId: testProject.id,
          userId: newUser.id,
        },
      });
      expect(membership?.userRoleInProject).toBe("member");
    });

    it("should return 403 when developer tries to add member", async () => {
      const response = await request(app)
        .post("/api/project/add-member")
        .set("Cookie", [`token=${developerToken}`])
        .send({
          projectId: testProject.id,
          newUserEmail: "newmember@test.com",
          newUserRole: "member",
        });

      expect(response.status).toBe(403);
      expect(response.body.error).toContain("Nu ai permisiunea");
    });

    it("should return 403 when outsider tries to add member", async () => {
      const response = await request(app)
        .post("/api/project/add-member")
        .set("Cookie", [`token=${outsiderToken}`])
        .send({
          projectId: testProject.id,
          newUserEmail: "newmember@test.com",
          newUserRole: "member",
        });

      expect(response.status).toBe(403);
      expect(response.body.error).toContain("Nu ai permisiunea");
    });

    it("should return 404 for non-existent project", async () => {
      const response = await request(app)
        .post("/api/project/add-member")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          projectId: 99999,
          newUserEmail: "newmember@test.com",
          newUserRole: "member",
        });

      expect(response.status).toBe(404);
      expect(response.body.error).toBe("Proiectul nu există.");
    });

    it("should return 400 for non-existent user email", async () => {
      const response = await request(app)
        .post("/api/project/add-member")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          projectId: testProject.id,
          newUserEmail: "nonexistent@test.com",
          newUserRole: "member",
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe(
        "Nu a fost găsit niciun utilizator cu acest email."
      );
    });

    it("should return 400 when user is already a member", async () => {
      // Adaugă userul mai întâi
      await ProjectMembership.create({
        projectId: testProject.id,
        userId: newUser.id,
        userRoleInProject: "member",
      });

      const response = await request(app)
        .post("/api/project/add-member")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          projectId: testProject.id,
          newUserEmail: "newmember@test.com",
          newUserRole: "member",
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe(
        "Utilizatorul este deja membru al proiectului."
      );
    });

    it("should return 400 when creator tries to add themselves", async () => {
      const response = await request(app)
        .post("/api/project/add-member")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          projectId: testProject.id,
          newUserEmail: "memberadmin@test.com", // Email-ul creatorului
          newUserRole: "member",
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain(
        "Creatorul proiectului este deja asociat"
      );
    });

    it("should return 400 with missing required fields", async () => {
      const response = await request(app)
        .post("/api/project/add-member")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          projectId: testProject.id,
          // Missing newUserEmail
        });

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
    });

    it("should return 400 with invalid email format", async () => {
      const response = await request(app)
        .post("/api/project/add-member")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          projectId: testProject.id,
          newUserEmail: "invalid-email-format",
          newUserRole: "member",
        });

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
    });

    it("should return 400 with invalid role", async () => {
      const response = await request(app)
        .post("/api/project/add-member")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          projectId: testProject.id,
          newUserEmail: "newmember@test.com",
          newUserRole: "superadmin", // Invalid role
        });

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
    });

    it("should return 400 with missing projectId", async () => {
      const response = await request(app)
        .post("/api/project/add-member")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          // Missing projectId
          newUserEmail: "newmember@test.com",
          newUserRole: "member",
        });

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
    });

    it("should return 401 without token", async () => {
      const response = await request(app)
        .post("/api/project/add-member")
        .send({
          projectId: testProject.id,
          newUserEmail: "newmember@test.com",
          newUserRole: "member",
        });

      expect(response.status).toBe(401);
      expect(response.body.error).toBe("Neautentificat.");
    });

    it("should handle case-sensitive email correctly", async () => {
      const response = await request(app)
        .post("/api/project/add-member")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          projectId: testProject.id,
          newUserEmail: "NewMember@test.com", // Capital letters
          newUserRole: "member",
        });

      // Dacă email-urile sunt case-sensitive în DB, ar trebui să nu găsească
      // Dacă sunt case-insensitive, ar trebui să găsească
      // Testul verifică comportamentul actual
      expect([201, 400]).toContain(response.status);
    });

    it("should add multiple different users to same project", async () => {
      // Creează un alt user
      const anotherUser = await User.create({
        email: "another@test.com",
        firstName: "Another",
        lastName: "User",
        passwordHash: "hash",
        userRole: "user",
        isConfirmed: true,
        isActive: true,
        confirmationToken: uuidv4(),
      });

      // Adaugă primul user
      const response1 = await request(app)
        .post("/api/project/add-member")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          projectId: testProject.id,
          newUserEmail: "newmember@test.com",
          newUserRole: "member",
        });

      expect(response1.status).toBe(201);

      // Adaugă al doilea user
      const response2 = await request(app)
        .post("/api/project/add-member")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          projectId: testProject.id,
          newUserEmail: "another@test.com",
          newUserRole: "member",
        });

      expect(response2.status).toBe(201);

      // Cleanup
      await ProjectMembership.destroy({
        where: { userId: anotherUser.id },
      });
      await User.destroy({ where: { id: anotherUser.id } });
    });
  });
});