import request from "supertest";
import { app } from "../server";
import { User } from "../models/users.model";
import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";

describe("Admin Routes", () => {
  let adminUser: User;
  let normalUser: User;
  let managerUser: User;
  let targetUser: User;
  let adminToken: string;
  let normalUserToken: string;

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
      { id: adminUser.id }, // NU converti la string
      process.env.JWT_SECRET || "secret_key"
    );

    // Creează normal user
    normalUser = await User.create({
      email: "normal@test.com",
      firstName: "Normal",
      lastName: "User",
      passwordHash: "hash",
      userRole: "user",
      isConfirmed: true,
      isActive: true,
      confirmationToken: uuidv4(),
    });
    normalUserToken = jwt.sign(
      { id: normalUser.id }, // NU converti la string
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
  });

  afterAll(async () => {
    await User.destroy({ where: {} });
  });

  describe("PATCH /api/admin/deactivate-user", () => {
    beforeEach(async () => {
      targetUser = await User.create({
        email: "target@test.com",
        firstName: "Target",
        lastName: "User",
        passwordHash: "hash",
        userRole: "user",
        isConfirmed: true,
        isActive: true,
        confirmationToken: uuidv4(),
      });
    });

    afterEach(async () => {
      await User.destroy({ where: { email: "target@test.com" } });
    });

    it("should deactivate user as admin", async () => {
      const response = await request(app)
        .patch("/api/admin/deactivate-user")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          targetEmail: "target@test.com",
        });

      expect(response.status).toBe(200);
      expect(response.body.message).toContain("a fost dezactivat");

      // Verifică în DB
      const updatedUser = await User.findOne({
        where: { email: "target@test.com" },
      });
      expect(updatedUser?.isActive).toBe(false);
    });

    it("should return 403 when non-admin tries to deactivate", async () => {
      const response = await request(app)
        .patch("/api/admin/deactivate-user")
        .set("Cookie", [`token=${normalUserToken}`])
        .send({
          targetEmail: "target@test.com",
        });

      expect(response.status).toBe(403);
      expect(response.body.error).toContain("Doar administratorii");
    });


    it("should return 400 if user already inactive", async () => {
      // Dezactivează userul mai întâi
      targetUser.isActive = false;
      await targetUser.save();

      const response = await request(app)
        .patch("/api/admin/deactivate-user")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          targetEmail: "target@test.com",
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe("Utilizatorul este deja inactiv.");
    });

    it("should return 400 with missing email", async () => {
      const response = await request(app)
        .patch("/api/admin/deactivate-user")
        .set("Cookie", [`token=${adminToken}`])
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
    });

    it("should return 401 without token", async () => {
      const response = await request(app)
        .patch("/api/admin/deactivate-user")
        .send({
          targetEmail: "target@test.com",
        });

      expect(response.status).toBe(401);
    });
  });

  describe("PATCH /api/admin/activate-user", () => {
    beforeEach(async () => {
      targetUser = await User.create({
        email: "inactive@test.com",
        firstName: "Inactive",
        lastName: "User",
        passwordHash: "hash",
        userRole: "user",
        isConfirmed: true,
        isActive: false,
        confirmationToken: uuidv4(),
      });
    });

    afterEach(async () => {
      await User.destroy({ where: { email: "inactive@test.com" } });
    });

    it("should activate user as admin", async () => {
      const response = await request(app)
        .patch("/api/admin/activate-user")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          targetEmail: "inactive@test.com",
        });

      expect(response.status).toBe(200);
      expect(response.body.message).toContain("a fost activat");

      const updatedUser = await User.findOne({
        where: { email: "inactive@test.com" },
      });
      expect(updatedUser?.isActive).toBe(true);
    });

    it("should return 403 when non-admin tries to activate", async () => {
      const response = await request(app)
        .patch("/api/admin/activate-user")
        .set("Cookie", [`token=${normalUserToken}`])
        .send({
          targetEmail: "inactive@test.com",
        });

      expect(response.status).toBe(403);
      expect(response.body.error).toContain("Doar administratorii");
    });

    it("should return 400 if user already active", async () => {
      targetUser.isActive = true;
      await targetUser.save();

      const response = await request(app)
        .patch("/api/admin/activate-user")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          targetEmail: "inactive@test.com",
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe("Utilizatorul este deja activ.");
    });

    it("should return 404 for non-existent user", async () => {
      const response = await request(app)
        .patch("/api/admin/activate-user")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          targetEmail: "nonexistent@test.com",
        });

      expect(response.status).toBe(404);
      expect(response.body.error).toBe("Utilizatorul nu există.");
    });
  });

  describe("DELETE /api/admin/delete-user", () => {
    beforeEach(async () => {
      targetUser = await User.create({
        email: "todelete@test.com",
        firstName: "ToDelete",
        lastName: "User",
        passwordHash: "hash",
        userRole: "user",
        isConfirmed: true,
        isActive: true,
        confirmationToken: uuidv4(),
      });
    });

    afterEach(async () => {
      await User.destroy({ where: { email: "todelete@test.com" } });
    });

    it("should delete user as admin", async () => {
      const response = await request(app)
        .delete("/api/admin/delete-user")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          targetEmail: "todelete@test.com",
        });

      expect(response.status).toBe(200);
      expect(response.body.message).toContain("a fost șters");

      const deletedUser = await User.findOne({
        where: { email: "todelete@test.com" },
      });
      expect(deletedUser).toBeNull();
    });

    it("should return 403 when non-admin tries to delete", async () => {
      const response = await request(app)
        .delete("/api/admin/delete-user")
        .set("Cookie", [`token=${normalUserToken}`])
        .send({
          targetEmail: "todelete@test.com",
        });

      expect(response.status).toBe(403);
      expect(response.body.error).toContain("Doar administratorii");
    });

    it("should return 404 for non-existent user", async () => {
      const response = await request(app)
        .delete("/api/admin/delete-user")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          targetEmail: "nonexistent@test.com",
        });

      expect(response.status).toBe(404);
      expect(response.body.error).toBe("Utilizatorul nu există.");
    });

    it("should return 401 without token", async () => {
      const response = await request(app)
        .delete("/api/admin/delete-user")
        .send({
          targetEmail: "todelete@test.com",
        });

      expect(response.status).toBe(401);
    });
  });

  describe("PATCH /api/admin/userRole", () => {
    beforeEach(async () => {
      targetUser = await User.create({
        email: "rolechange@test.com",
        firstName: "RoleChange",
        lastName: "User",
        passwordHash: "hash",
        userRole: "user",
        isConfirmed: true,
        isActive: true,
        confirmationToken: uuidv4(),
      });
    });

    afterEach(async () => {
      await User.destroy({ where: { email: "rolechange@test.com" } });
    });

    it("should change user role to manager as admin", async () => {
      const response = await request(app)
        .patch("/api/admin/userRole")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          targetEmail: "rolechange@test.com",
          newRole: "manager",
        });

      expect(response.status).toBe(200);
      expect(response.body.message).toContain("schimbat în manager");
      expect(response.body.user.userRole).toBe("manager");

      const updatedUser = await User.findOne({
        where: { email: "rolechange@test.com" },
      });
      expect(updatedUser?.userRole).toBe("manager");
    });

    it("should change user role to admin", async () => {
      const response = await request(app)
        .patch("/api/admin/userRole")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          targetEmail: "rolechange@test.com",
          newRole: "admin",
        });

      expect(response.status).toBe(200);
      expect(response.body.user.userRole).toBe("admin");
    });

    it("should return 403 when non-admin tries to change role", async () => {
      const response = await request(app)
        .patch("/api/admin/userRole")
        .set("Cookie", [`token=${normalUserToken}`])
        .send({
          targetEmail: "rolechange@test.com",
          newRole: "admin",
        });

      expect(response.status).toBe(403);
      expect(response.body.error).toContain("Doar administratorii");
    });

    it("should return 404 for non-existent user", async () => {
      const response = await request(app)
        .patch("/api/admin/userRole")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          targetEmail: "nonexistent@test.com",
          newRole: "manager",
        });

      expect(response.status).toBe(404);
      expect(response.body.error).toBe("Utilizatorul nu există.");
    });

    it("should return 400 with invalid role", async () => {
      const response = await request(app)
        .patch("/api/admin/userRole")
        .set("Cookie", [`token=${adminToken}`])
        .send({
          targetEmail: "rolechange@test.com",
          newRole: "superadmin",
        });

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
    });

    it("should return 401 without token", async () => {
      const response = await request(app)
        .patch("/api/admin/userRole")
        .send({
          targetEmail: "rolechange@test.com",
          newRole: "manager",
        });

      expect(response.status).toBe(401);
    });
  });

  describe("GET /api/admin/user-by-email", () => {
    
    it("should return 403 when non-admin tries to get user", async () => {
      const response = await request(app)
        .get(`/api/admin/user-by-email?email=${normalUser.email}`)
        .set("Cookie", [`token=${normalUserToken}`]);

      expect(response.status).toBe(403);
      expect(response.body.error).toContain("Doar administratorii");
    });


    it("should return 400 with missing email parameter", async () => {
      const response = await request(app)
        .get("/api/admin/user-by-email")
        .set("Cookie", [`token=${adminToken}`]);

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
    });

    it("should return 400 with invalid email format", async () => {
      const response = await request(app)
        .get("/api/admin/user-by-email?email=invalid-email")
        .set("Cookie", [`token=${adminToken}`]);

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
    });

    it("should return 401 without token", async () => {
      const response = await request(app).get(
        `/api/admin/user-by-email?email=${normalUser.email}`
      );

      expect(response.status).toBe(401);
    });
  });

  describe("GET /api/admin/users", () => {

    it("should return 403 when non-admin tries to get all users", async () => {
      const response = await request(app)
        .get("/api/admin/users")
        .set("Cookie", [`token=${normalUserToken}`]);

      expect(response.status).toBe(403);
      expect(response.body.error).toContain("Doar administratorii");
    });

    it("should return 401 without token", async () => {
      const response = await request(app).get("/api/admin/users");

      expect(response.status).toBe(401);
    });

    
  });
});