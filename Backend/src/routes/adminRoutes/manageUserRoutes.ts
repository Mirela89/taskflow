/* eslint-disable @typescript-eslint/no-explicit-any */
import express from "express";
import { matchedData, validationResult } from "express-validator";
import authMiddleware from "../../middleware/authMiddleware";
import { User } from "../../models/users.model";
import { manageUserActivationValidator, changeUserRoleValidator, getUserByEmailValidator } from "../validators/adminValidators";

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const modulePrefix = "[AdminManageUserRoutes]";

const router = express.Router();

// --- PATCH /deactivate ---
router.patch(
  "/deactivate-user",
  authMiddleware,
  manageUserActivationValidator,
  async (req: any, res: any) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { targetEmail } = matchedData(req, { locations: ["body"] }) as { targetEmail: string };
    const adminId = req.user.id;

    try {
      const admin = await User.findByPk(adminId);
      if (!admin || admin.userRole !== "admin") {
        return res.status(403).json({ error: "Doar administratorii pot dezactiva utilizatori." });
      }

      const user = await User.findOne({ where: { email: targetEmail } });
      if (!user) {
        return res.status(404).json({ error: "Utilizatorul nu există." });
      }

      if(user.isActive === false){
        return res.status(400).json({ error: "Utilizatorul este deja inactiv." });
      }

      user.isActive = false;
      await user.save();

      res.status(200).json({ message: `Utilizatorul ${user.email} a fost dezactivat.` });
    } catch (error: any) {
      console.error("Eroare la dezactivarea utilizatorului:", error);
      res.status(500).json({ error: "Eroare server" });
    }
  }
);

router.patch(
  "/activate-user",
  authMiddleware,
  manageUserActivationValidator,
  async (req: any, res: any) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { targetEmail } = matchedData(req, { locations: ["body"] }) as { targetEmail: string };
    const adminId = req.user.id;

    try {
      const admin = await User.findByPk(adminId);
      if (!admin || admin.userRole !== "admin") {
        return res.status(403).json({ error: "Doar administratorii pot activa utilizatori." });
      }

      const user = await User.findOne({ where: { email: targetEmail } });
      if (!user) {
        return res.status(404).json({ error: "Utilizatorul nu există." });
      }

      if(user.isActive){
        return res.status(400).json({ error: "Utilizatorul este deja activ." });
      }

      user.isActive = true;
      await user.save();

      res.status(200).json({ message: `Utilizatorul ${user.email} a fost activat.` });
    } catch (error: any) {
      console.error("Eroare la dezactivarea utilizatorului:", error);
      res.status(500).json({ error: "Eroare server" });
    }
  }
);

router.delete(
  "/delete-user",
  authMiddleware,
  manageUserActivationValidator,
  async (req: any, res: any) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { targetEmail } = matchedData(req, { locations: ["body"] }) as { targetEmail: string };
    const adminId = req.user.id;

    try {
      const admin = await User.findByPk(adminId);
      if (!admin || admin.userRole !== "admin") {
        return res.status(403).json({ error: "Doar administratorii pot șterge utilizatori." });
      }

      const user = await User.findOne({ where: { email: targetEmail } });
      if (!user) {
        return res.status(404).json({ error: "Utilizatorul nu există." });
      }

      await user.destroy();
      res.status(200).json({ message: `Utilizatorul ${user.email} a fost șters.` });
    } catch (error: any) {
      console.error("Eroare la ștergerea utilizatorului:", error);
      res.status(500).json({ error: "Eroare server" });
    }
  }
);

// --- PATCH /userRole ---
router.patch(
  "/userRole",
  authMiddleware,
  changeUserRoleValidator,
  async (req: any, res: any) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { targetEmail, newRole } = matchedData(req, { locations: ["body"] }) as {
      targetEmail: string;
      newRole: "admin" | "manager" | "user";
    };
    const adminId = req.user.id;

    try {
      const admin = await User.findByPk(adminId);
      if (!admin || admin.userRole !== "admin") {
        return res.status(403).json({ error: "Doar administratorii pot schimba rolurile utilizatorilor." });
      }

      const user = await User.findOne({ where: { email: targetEmail } });
      if (!user) {
        return res.status(404).json({ error: "Utilizatorul nu există." });
      }

      if (Number(user.id) === adminId) {
        return res.status(403).json({ error: "Nu îți poți schimba propriul rol de administrator prin această rută." });
      }

      user.userRole = newRole;
      await user.save();

      res.status(200).json({
        message: `Rolul utilizatorului ${user.email} a fost schimbat în ${newRole}.`,
        user: {
          id: user.id,
          email: user.email,
          userRole: user.userRole,
        },
      });
    } catch (error: any) {
      console.error("Eroare la schimbarea rolului utilizatorului:", error);
      res.status(500).json({ error: "Eroare server" });
    }
  }
);

// --- GET /user-by-email ---
router.get(
  "/user-by-email",
  authMiddleware,
  getUserByEmailValidator,
  async (req: any, res: any) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email } = matchedData(req, { locations: ["query"] });
    const adminId = req.user.id;

    try {
      const admin = await User.findByPk(adminId);
      if (!admin || admin.userRole !== "admin") {
        return res.status(403).json({ error: "Doar administratorii pot vizualiza detaliile utilizatorilor." });
      }

      const user = await User.findOne({
        where: { email: email },
        attributes: { exclude: ["passwordHash", "confirmationToken"] },
      });

      if (!user) {
        return res.status(404).json({ error: "Utilizatorul nu există." });
      }

      res.status(200).json({ user: user.toJSON() });
    } catch (error: any) {
      console.error("Eroare la preluarea utilizatorului după email:", error);
      res.status(500).json({ error: "Eroare server" });
    }
  }
);

// --- GET /users ---
router.get("/users", authMiddleware, async (req: any, res: any) => {
  const adminId = req.user.id;

  try {
    const admin = await User.findByPk(adminId);
    if (!admin || admin.userRole !== "admin") {
      return res.status(403).json({ error: "Doar administratorii pot vizualiza lista de utilizatori." });
    }

    const users = await User.findAll({
      attributes: { exclude: ["passwordHash", "confirmationToken"] },
      order: [
        ["lastName", "ASC"],
        ["firstName", "ASC"],
      ],
    });

    res.status(200).json({ users });
  } catch (error: any) {
    console.error("Eroare la preluarea listei de utilizatori:", error);
    res.status(500).json({ error: "Eroare server" });
  }
});

export default router;
