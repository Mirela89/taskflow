import request from "supertest";
import { app } from "../server";
import { User } from "../models/users.model";
import { sequelize } from "../config/database";
import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";
import bcrypt from "bcrypt";

// Mock nodemailer pentru a nu trimite emailuri reale în teste
jest.mock("../nodemailer/nodemailerSender", () => ({
  sendConfirmationEmail: jest.fn().mockResolvedValue(true),
}));

describe("Auth Routes", () => {

  describe("POST /api/auth/register", () => {
    afterEach(async () => {
      await User.destroy({ where: { email: "newuser@test.com" } });
    });

    it("should register a new user successfully", async () => {
      const response = await request(app)
        .post("/api/auth/register")
        .send({
          email: "newuser@test.com",
          firstName: "New",
          lastName: "User",
          password: "StrongPass123!",
        });

      expect(response.status).toBe(201);
      expect(response.body.message).toBe("Înregistrat.");

      // Verifică că userul a fost creat în DB
      const user = await User.findOne({ where: { email: "newuser@test.com" } });
      expect(user).toBeDefined();
      expect(user?.firstName).toBe("New");
      expect(user?.lastName).toBe("User");
      expect(user?.isConfirmed).toBe(false);
      expect(user?.isActive).toBe(false);
      expect(user?.userRole).toBe("user");
      expect(user?.confirmationToken).toBeDefined();
    });

    it("should register user with specified role", async () => {
      const response = await request(app)
        .post("/api/auth/register")
        .send({
          email: "newuser@test.com",
          firstName: "Admin",
          lastName: "User",
          password: "StrongPass123!",
          userRole: "admin",
        });

      expect(response.status).toBe(201);

      const user = await User.findOne({ where: { email: "newuser@test.com" } });
      expect(user?.userRole).toBe("admin");
    });

    it("should return 400 if email already exists", async () => {
      // Creează userul mai întâi
      await User.create({
        email: "newuser@test.com",
        firstName: "Existing",
        lastName: "User",
        passwordHash: "hash",
        userRole: "user",
        isConfirmed: false,
        isActive: false,
        confirmationToken: uuidv4(),
      });

      const response = await request(app)
        .post("/api/auth/register")
        .send({
          email: "newuser@test.com",
          firstName: "Another",
          lastName: "User",
          password: "StrongPass123!",
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe("Adresa de email este deja asociată altui cont.");
    });

    it("should return 400 with invalid email format", async () => {
      const response = await request(app)
        .post("/api/auth/register")
        .send({
          email: "invalid-email",
          firstName: "Test",
          lastName: "User",
          password: "StrongPass123!",
        });

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
    });

    it("should return 400 with weak password", async () => {
      const response = await request(app)
        .post("/api/auth/register")
        .send({
          email: "newuser@test.com",
          firstName: "Test",
          lastName: "User",
          password: "weak",
        });

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
    });

    it("should return 400 with missing required fields", async () => {
      const response = await request(app)
        .post("/api/auth/register")
        .send({
          email: "newuser@test.com",
          // Missing firstName, lastName, password
        });

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
    });
  });

  describe("POST /api/auth/login", () => {
    const testPassword = "TestPass123!";
    let testUser: User;

    beforeEach(async () => {
      const hashedPassword = await bcrypt.hash(testPassword, 10);
      testUser = await User.create({
        email: "login@test.com",
        firstName: "Login",
        lastName: "Test",
        passwordHash: hashedPassword,
        userRole: "user",
        isConfirmed: true,
        isActive: true,
        confirmationToken: uuidv4(),
      });
    });

    afterEach(async () => {
      await User.destroy({ where: { email: "login@test.com" } });
    });

    it("should login successfully with valid credentials", async () => {
      const response = await request(app)
        .post("/api/auth/login")
        .send({
          email: "login@test.com",
          password: testPassword,
        });

      expect(response.status).toBe(200);
      expect(response.body.message).toBe("Autentificat.");
      
      // Verifică că cookie-ul a fost setat
      expect(response.headers['set-cookie']).toBeDefined();
      const cookies = response.headers['set-cookie'];
      expect(cookies[0]).toContain('token=');
    });

    it("should return 400 with invalid email", async () => {
      const response = await request(app)
        .post("/api/auth/login")
        .send({
          email: "nonexistent@test.com",
          password: testPassword,
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe("Email sau parolă invalide.");
    });

    it("should return 400 with invalid password", async () => {
      const response = await request(app)
        .post("/api/auth/login")
        .send({
          email: "login@test.com",
          password: "WrongPassword123!",
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe("Email sau parolă invalide.");
    });

    it("should return 403 if account not confirmed", async () => {
      // Setează userul ca neconfirmat
      testUser.isConfirmed = false;
      await testUser.save();

      const response = await request(app)
        .post("/api/auth/login")
        .send({
          email: "login@test.com",
          password: testPassword,
        });

      expect(response.status).toBe(403);
      expect(response.body.error).toBe("Contul nu a fost confirmat.");
    });

    it("should return 400 with missing credentials", async () => {
      const response = await request(app)
        .post("/api/auth/login")
        .send({
          email: "login@test.com",
          // Missing password
        });

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
    });

    it("should return 400 with invalid email format", async () => {
      const response = await request(app)
        .post("/api/auth/login")
        .send({
          email: "invalid-email",
          password: testPassword,
        });

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
    });
  });

  describe("POST /api/auth/logout", () => {
    let token: string;

    beforeEach(async () => {
      const user = await User.create({
        email: "logout@test.com",
        firstName: "Logout",
        lastName: "Test",
        passwordHash: "hash",
        userRole: "user",
        isConfirmed: true,
        isActive: true,
        confirmationToken: uuidv4(),
      });

      token = jwt.sign(
        { id: user.id.toString(), email: user.email },
        process.env.JWT_SECRET || "secret_key"
      );
    });

    afterEach(async () => {
      await User.destroy({ where: { email: "logout@test.com" } });
    });

    it("should logout successfully and clear cookie", async () => {
      const response = await request(app)
        .post("/api/auth/logout")
        .set("Cookie", [`token=${token}`]);

      expect(response.status).toBe(200);
      expect(response.body.message).toBe("Deconectat.");

      // Verifică că cookie-ul a fost șters
      const cookies = response.headers['set-cookie'];
      expect(cookies).toBeDefined();
      expect(cookies[0]).toContain('token=;');
    });

    it("should return 200 even without token cookie", async () => {
      const response = await request(app).post("/api/auth/logout");

      expect(response.status).toBe(200);
      expect(response.body.message).toBe("Nu există cookie de șters.");
    });
  });

  describe("GET /api/auth/check-session", () => {
    let token: string;

    beforeEach(async () => {
      const user = await User.create({
        email: "session@test.com",
        firstName: "Session",
        lastName: "Test",
        passwordHash: "hash",
        userRole: "user",
        isConfirmed: true,
        isActive: true,
        confirmationToken: uuidv4(),
      });

      token = jwt.sign(
        { id: user.id.toString(), email: user.email },
        process.env.JWT_SECRET || "secret_key"
      );
    });

    afterEach(async () => {
      await User.destroy({ where: { email: "session@test.com" } });
    });

    it("should return 200 with valid session token", async () => {
      const response = await request(app)
        .get("/api/auth/check-session")
        .set("Cookie", [`token=${token}`]);

      expect(response.status).toBe(200);
      expect(response.body.ok).toBe(true);
    });

    it("should return 401 without token", async () => {
      const response = await request(app).get("/api/auth/check-session");

      expect(response.status).toBe(401);
      expect(response.body.error).toBe("Neautentificat.");
    });

    it("should return 403 with invalid token", async () => {
      const response = await request(app)
        .get("/api/auth/check-session")
        .set("Cookie", ["token=invalid_token_here"]);

      expect(response.status).toBe(403);
      expect(response.body.error).toBe("Sesiune invalidă.");
    });

    it("should return 403 with expired token", async () => {
      // Creează token expirat
      const expiredToken = jwt.sign(
        { id: "123", email: "test@test.com" },
        process.env.JWT_SECRET || "secret_key",
        { expiresIn: '0s' } // Expiră imediat
      );

      // Așteaptă puțin ca să fie sigur că e expirat
      await new Promise(resolve => setTimeout(resolve, 100));

      const response = await request(app)
        .get("/api/auth/check-session")
        .set("Cookie", [`token=${expiredToken}`]);

      expect(response.status).toBe(403);
      expect(response.body.error).toBe("Sesiune invalidă.");
    });
  });
});