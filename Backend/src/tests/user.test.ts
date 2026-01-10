import request from "supertest";
import { app } from "../server";
import { User } from "../models/users.model";
import { sequelize } from "../config/database";
import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";
import bcrypt from "bcrypt";

describe("User Routes", () => {
  let token: string;
  let userId: number;
  let confirmationToken: string;


  describe("POST /api/user/confirm", () => {
    beforeEach(async () => {
      // Creează user neconfirmat pentru fiecare test
      confirmationToken = uuidv4();
      await User.create({
        email: "unconfirmed@test.com",
        firstName: "Unconfirmed",
        lastName: "User",
        passwordHash: "hash",
        userRole: "user",
        isConfirmed: false,
        isActive: false,
        confirmationToken: confirmationToken,
      });
    });

    afterEach(async () => {
      await User.destroy({ where: { email: "unconfirmed@test.com" } });
    });

    it("should confirm email with valid token", async () => {
      const response = await request(app)
        .post("/api/user/confirm")
        .send({ token: confirmationToken });

      expect(response.status).toBe(200);
      expect(response.body.message).toBe("Email confirmat cu succes.");

      // Verifică că userul a fost confirmat
      const user = await User.findOne({ where: { email: "unconfirmed@test.com" } });
      expect(user?.isConfirmed).toBe(true);
      expect(user?.isActive).toBe(true);
    });

    it("should return 400 with invalid token", async () => {
      const response = await request(app)
        .post("/api/user/confirm")
        .send({ token: uuidv4() }); // Token inexistent

      expect(response.status).toBe(400);
      expect(response.body.error).toBe("Token invalid");
    });

    it("should return 400 if account already confirmed", async () => {
      // Confirmă userul mai întâi
      const user = await User.findOne({ where: { confirmationToken } });
      if (user) {
        user.isConfirmed = true;
        await user.save();
      }

      const response = await request(app)
        .post("/api/user/confirm")
        .send({ token: confirmationToken });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe("Contul este deja confirmat");
    });

    it("should return 400 with missing token", async () => {
      const response = await request(app)
        .post("/api/user/confirm")
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
    });
  });

  describe("GET /api/user/user-public-data", () => {
    beforeEach(async () => {
      const user = await User.create({
        email: "public@test.com",
        firstName: "Public",
        lastName: "User",
        passwordHash: "hash",
        userRole: "user",
        isConfirmed: true,
        isActive: true,
        confirmationToken: uuidv4(),
      });

      userId = user.id;
      token = jwt.sign({ id: user.id.toString() }, process.env.JWT_SECRET || "secret_key");
    });

    afterEach(async () => {
      await User.destroy({ where: { email: "public@test.com" } });
    });

    it("should return user public data with valid token", async () => {
      const response = await request(app)
        .get("/api/user/user-public-data")
        .set("Cookie", [`token=${token}`]);

      expect(response.status).toBe(200);
      expect(response.body.user).toEqual({
        email: "public@test.com",
        firstName: "Public",
        lastName: "User",
      });
    });

    it("should return 401 without token", async () => {
      const response = await request(app).get("/api/user/user-public-data");

      expect(response.status).toBe(401);
      expect(response.body.error).toBe("Neautentificat.");
    });

    it("should return 403 with invalid token", async () => {
      const response = await request(app)
        .get("/api/user/user-public-data")
        .set("Cookie", ["token=invalid_token"]);

      expect(response.status).toBe(403);
      expect(response.body.error).toBe("Sesiune invalidă.");
    });
  });

  describe("GET /api/user/light-profile-data", () => {
    beforeEach(async () => {
      const user = await User.create({
        email: "light@test.com",
        firstName: "Light",
        lastName: "User",
        passwordHash: "hash",
        userRole: "admin",
        isConfirmed: true,
        isActive: true,
        confirmationToken: uuidv4(),
      });

      userId = user.id;
      token = jwt.sign({ id: user.id.toString() }, process.env.JWT_SECRET || "secret_key");
    });

    afterEach(async () => {
      await User.destroy({ where: { email: "light@test.com" } });
    });

    it("should return light profile data with valid token", async () => {
      const response = await request(app)
        .get("/api/user/light-profile-data")
        .set("Cookie", [`token=${token}`]);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        email: "light@test.com",
        firstName: "Light",
        role: "admin",
      });
    });

    it("should return 401 without token", async () => {
      const response = await request(app).get("/api/user/light-profile-data");

      expect(response.status).toBe(401);
    });
  });

  describe("POST /api/user/change-password", () => {
    const currentPassword = "OldPassword123!";
    let passwordHash: string;

    beforeEach(async () => {
      passwordHash = await bcrypt.hash(currentPassword, 10);

      const user = await User.create({
        email: "changepass@test.com",
        firstName: "Change",
        lastName: "Password",
        passwordHash: passwordHash,
        userRole: "user",
        isConfirmed: true,
        isActive: true,
        confirmationToken: uuidv4(),
      });

      userId = user.id;
      token = jwt.sign({ id: user.id.toString() }, process.env.JWT_SECRET || "secret_key");
    });

    afterEach(async () => {
      await User.destroy({ where: { email: "changepass@test.com" } });
    });

    it("should change password with valid credentials", async () => {
      const response = await request(app)
        .post("/api/user/change-password")
        .set("Cookie", [`token=${token}`])
        .send({
          currentPassword: currentPassword,
          newPassword: "NewPassword123!",
        });

      expect(response.status).toBe(200);
      expect(response.body.message).toBe("Parolă schimbată cu succes.");

      // Verifică că parola a fost schimbată
      const user = await User.findByPk(userId);
      const isMatch = await bcrypt.compare("NewPassword123!", user!.passwordHash);
      expect(isMatch).toBe(true);
    });

    it("should return 400 with incorrect current password", async () => {
      const response = await request(app)
        .post("/api/user/change-password")
        .set("Cookie", [`token=${token}`])
        .send({
          currentPassword: "WrongPassword123!",
          newPassword: "NewPassword123!",
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe("Parola curentă este greșită.");
    });

    it("should return 400 with invalid new password format", async () => {
      const response = await request(app)
        .post("/api/user/change-password")
        .set("Cookie", [`token=${token}`])
        .send({
          currentPassword: currentPassword,
          newPassword: "weak", // Parolă prea slabă
        });

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
    });

    it("should return 401 without token", async () => {
      const response = await request(app)
        .post("/api/user/change-password")
        .send({
          currentPassword: currentPassword,
          newPassword: "NewPassword123!",
        });

      expect(response.status).toBe(401);
    });
  });

  describe("PUT /api/user/update-profile", () => {
    beforeEach(async () => {
      const user = await User.create({
        email: "update@test.com",
        firstName: "Original",
        lastName: "Name",
        passwordHash: "hash",
        userRole: "user",
        isConfirmed: true,
        isActive: true,
        confirmationToken: uuidv4(),
      });

      userId = user.id;
      token = jwt.sign({ id: user.id.toString() }, process.env.JWT_SECRET || "secret_key");
    });

    afterEach(async () => {
      await User.destroy({ where: { email: "update@test.com" } });
    });

    it("should update firstName and lastName", async () => {
      const response = await request(app)
        .put("/api/user/update-profile")
        .set("Cookie", [`token=${token}`])
        .send({
          firstName: "Updated",
          lastName: "User",
        });

      expect(response.status).toBe(200);
      expect(response.body.message).toContain("Profil actualizat cu succes");
      expect(response.body.user.firstName).toBe("Updated");
      expect(response.body.user.lastName).toBe("User");
      expect(response.body.user.email).toBe("update@test.com"); // Email nu se schimbă
    });

    it("should update only firstName", async () => {
      const response = await request(app)
        .put("/api/user/update-profile")
        .set("Cookie", [`token=${token}`])
        .send({
          firstName: "OnlyFirst",
        });

      expect(response.status).toBe(200);
      expect(response.body.user.firstName).toBe("OnlyFirst");
      expect(response.body.user.lastName).toBe("Name"); // Rămâne neschimbat
    });

    it("should NOT update email even if provided", async () => {
      const response = await request(app)
        .put("/api/user/update-profile")
        .set("Cookie", [`token=${token}`])
        .send({
          firstName: "Test",
          email: "newemail@test.com", // Încercare de schimbare email
        });

      expect(response.status).toBe(200);
      expect(response.body.user.email).toBe("update@test.com"); // Email rămâne același
      expect(response.body.user.firstName).toBe("Test");
    });

    it("should return 400 with no valid fields", async () => {
      const response = await request(app)
        .put("/api/user/update-profile")
        .set("Cookie", [`token=${token}`])
        .send({
          email: "only@email.com", // Doar email, care e ignorat
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain("Niciun câmp valid");
    });

    it("should return 400 with invalid data format", async () => {
      const response = await request(app)
        .put("/api/user/update-profile")
        .set("Cookie", [`token=${token}`])
        .send({
          firstName: "", // Nume gol
        });

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
    });

    it("should return 401 without token", async () => {
      const response = await request(app)
        .put("/api/user/update-profile")
        .send({
          firstName: "Test",
        });

      expect(response.status).toBe(401);
    });
  });
});