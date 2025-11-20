/* eslint-disable @typescript-eslint/no-explicit-any */
import express from "express";
import { User } from "../models/users.model";
import bcrypt from "bcrypt";
import authMiddleware from "../middleware/authMiddleware";
import cookieParser from "cookie-parser";
import dotenv from "dotenv";
import {
  body,
  validationResult,
  matchedData,
} from "express-validator";
import logger from "../logger/loggerConfig";
const modulePrefix = "[UserRoutes]";
dotenv.config();

const router = express.Router();

router.use(cookieParser());

const confirmValidatorMiddleware = [
  body("token")
    .exists()
    .withMessage("Token-ul este necesar.")
    .bail()
    .isUUID()
    .withMessage("Format token invalid."),
];

router.post(
  "/confirm",
  confirmValidatorMiddleware,
  async (req: any, res: any) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { token } = matchedData(req, { locations: ["body"] }) as {
      token: string;
    };

    try {
      const user = await User.findOne({ where: {confirmationToken: token} });
      if (!user) {
        return res.status(400).json({ error: "Token invalid" });
      }
      if (user.isConfirmed) {
        return res.status(400).json({ error: "Contul este deja confirmat" });
      }

      user.isConfirmed = true;
      user.isActive = true;
      await user.save();
      return res.status(200).json({ message: "Email confirmat cu succes." });
    } catch (error) {
      logger.error(`${modulePrefix} eroare POST /confirm route:`, error);
      return res.status(500).json({ error: "Eroare server" });
    }
  }
);

router.get("/user-public-data", authMiddleware, async (req: any, res: any) => {
  const userId = req.user.id;
  try {
    const user = await User.findByPk(userId, {attributes: ['email', 'firstName', 'lastName']});
    if (!user) {
      return res.status(404).json({ error: "Utilizatorul nu există." });
    }
    return res.status(200).json({ user });
  } catch (error) {
    logger.error(`${modulePrefix} eroare GET /data :`, error);
    return res.status(500).json({ error: "Eroare server" });
  }
});

router.get("/light-profile-data", authMiddleware, async (req: any, res: any) => {
  const userId = req.user.id;
  try {
    const user = await User.findByPk(userId, {attributes: ["firstName", "userRole"]});
    if (!user) {
      return res.status(404).json({ error: "Utilizator negăsit." });
    }
    return res.status(200).json({
      firstName: user.firstName,
      role: user.userRole,
    });
  } catch (error) {
    logger.error(`${modulePrefix} eroare GET /light-profile-data :`, error);
    return res.status(500).json({ error: "Eroare server" });
  }
});

const changePasswordValidatorMiddleware = [
  body("currentPassword")
    .exists()
    .withMessage("Parola curentă este necesară.")
    .bail()
    .isString(),
  body("newPassword")
    .exists()
    .withMessage("Parola nouă este necesară.")
    .bail()
    .isString()
    .isStrongPassword({
      minLength: 8,
      minLowercase: 1,
      minUppercase: 1,
      minNumbers: 1,
      minSymbols: 1,
    })
    .withMessage(
      "Parola nouă trebuie să conțină cel puțin 8 caractere, o majusculă, o literă mică, un număr și un simbol."
    ),
];

router.post(
  "/change-password",
  authMiddleware,
  changePasswordValidatorMiddleware,
  async (req: any, res: any) => {
    const userId = req.user?.id;
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { currentPassword, newPassword } = matchedData(req, {
      locations: ["body"],
    }) as { currentPassword: string; newPassword: string };

    try {
      const user = await User.findByPk(userId, {attributes: ['passwordHash']});
      if (!user) {
        return res.status(404).json({ error: "Utilizatorul nu există." });
      }

      const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!isMatch) {
        return res.status(400).json({ error: "Parola curentă este greșită." });
      }

      const newHash = await bcrypt.hash(newPassword, 10);
      user.passwordHash = newHash;
      await user.save();

      return res.status(200).json({ message: "Parolă schimbată cu succes." });
    } catch (error) {
      logger.error(`${modulePrefix} Eroare POST /change-password :`, error);
      return res.status(500).json({ error: "Eroare server" });
    }
  }
);

// admin - deactivate user
router.patch(
  "/:userId/deactivate",
  authMiddleware,
  async (req: any, res: any) => {
    const { userId } = req.params;
    const adminId = req.user.id;

    try {
      // Verifică dacă utilizatorul este administrator
      const admin = await User.findByPk(adminId);
      if (!admin || admin.userRole !== "admin") {
        return res.status(403).json({ error: "Doar administratorii pot dezactiva utilizatori." });
      }

      // Dezactivează utilizatorul
      const user = await User.findByPk(userId);
      if (!user) {
        return res.status(404).json({ error: "Utilizatorul nu există." });
      }

      user.isActive = false;
      await user.save();

      res.status(200).json({ message: "Utilizatorul a fost dezactivat." });
    } catch (error: any) {
      console.error("Eroare la dezactivarea utilizatorului:", error);
      res.status(500).json({ error: "Eroare server" });
    }
  }
);


//admin - delete user
router.delete(
  "/:userId/delete",
  authMiddleware,
  async (req: any, res: any) => {
    const { userId } = req.params;
    const adminId = req.user.id;

    try {
      // Verifică dacă utilizatorul este administrator
      const admin = await User.findByPk(adminId);
      if (!admin || admin.userRole !== "admin") {
        return res.status(403).json({ error: "Doar administratorii pot șterge utilizatori." });
      }

      // Șterge utilizatorul
      const user = await User.findByPk(userId);
      if (!user) {
        return res.status(404).json({ error: "Utilizatorul nu există." });
      }

      await user.destroy();

      res.status(200).json({ message: "Utilizatorul a fost șters." });
    } catch (error: any) {
      console.error("Eroare la ștergerea utilizatorului:", error);
      res.status(500).json({ error: "Eroare server" });
    }
  }
);

const updateProfileValidatorMiddleware = [
  body("firstName")
    .optional()
    .isString()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage("Prenumele trebuie să aibă între 2 și 50 de caractere."),
  body("lastName")
    .optional()
    .isString()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage("Numele trebuie să aibă între 2 și 50 de caractere."),
  body("email")
    .optional()
    .isEmail()
    .withMessage("Format email invalid.")
    .normalizeEmail(),
];

router.put(
  "/update-profile",
  authMiddleware,
  updateProfileValidatorMiddleware,
  async (req: any, res: any) => {
    const userId = req.user?.id;
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const updateData = matchedData(req, { locations: ["body"] }) as {
      firstName?: string;
      lastName?: string;
      email?: string;
    };

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({
        error: "Niciun câmp valid nu a fost furnizat pentru actualizare.",
      });
    }

    try {
      const user = await User.findByPk(userId);
      if (!user) {
        return res.status(404).json({ error: "Utilizatorul nu există." });
      }

      if (updateData.email && updateData.email !== user.email) {
        const existingUser = await User.findOne({
          where: { email: updateData.email },
        });

        if (existingUser) {
          return res.status(409).json({ error: "Adresa de email este deja utilizată." });
        }

        // OPTIONAL: dacă vrei să resetezi confirmarea email-ului
        // await user.update({ isConfirmed: false, confirmationToken: nouToken });
      }

      await user.update(updateData);

      const updatedUser = await User.findByPk(userId, {
        attributes: ["email", "firstName", "lastName", "userRole", "isActive"],
      });

      return res.status(200).json({
        message: "Profil actualizat cu succes.",
        user: updatedUser,
      });
    } catch (error) {
      logger.error(`${modulePrefix} Eroare PUT /update-profile :`, error);
      return res.status(500).json({ error: "Eroare server" });
    }
  }
);

export default router;