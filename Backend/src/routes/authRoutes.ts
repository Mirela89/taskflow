/* eslint-disable @typescript-eslint/no-explicit-any */
import express from "express";
import { User } from "../models/users.model";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";
import { sendConfirmationEmail } from "../nodemailer/nodemailerSender";
import { matchedData, validationResult } from "express-validator";
import { registerValidatorMiddleware, loginValidationMiddleware } from "./validators/authValidators";
import dotenv from "dotenv";
import logger from "../logger/loggerConfig";
import authMiddleware from "../middleware/authMiddleware";
const modulePrefix = "[AuthRoutes]";

dotenv.config();

const router = express.Router();

router.post(
  "/register",
  registerValidatorMiddleware,
  async (req: any, res: any) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, lastName, firstName, password, userRole } = matchedData(
      req,
      { locations: ["body"] }
    ) as {
      email: string;
      lastName: string;
      firstName: string;
      password: string;
      userRole?: "user" | "admin" | "manager";
    };

    try {
      const userByEmail = await User.findOne({ where: {email} });
      if (userByEmail) {
        return res
          .status(400)
          .json({ error: "Adresa de email este deja asociată altui cont." });
      }

      const hashedPassword = await bcrypt.hash(password, 10);
      const token = uuidv4();

      const newUser = new User({
        email,
        lastName,
        firstName,
        passwordHash: hashedPassword,
        confirmationToken: token,
        isConfirmed: false,
        isActive: false,
        userRole: userRole ? userRole : "user",
      });

      await newUser.save();
      await sendConfirmationEmail(email, token);

      res.status(201).json({ message: "Înregistrat." });
    } catch (error: any) {
      logger.error(`${modulePrefix} eroare POST /register:`, error);
      res.status(500).json({ error: "Eroare server" });
    }
  }
);

router.post("/login", loginValidationMiddleware, async (req: any, res: any) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { email, password } = matchedData(req, { locations: ["body"] }) as {
    email: string;
    password: string;
  };

  try {
    const user = await User.findOne({ where: {email} });
    if (!user)
      return res.status(400).json({ error: "Email sau parolă invalide." });

    if (!user.isConfirmed)
      return res.status(403).json({ error: "Contul nu a fost confirmat." });

    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match)
      return res.status(400).json({ error: "Email sau parolă invalide." });

    const payload = {
      id: user.id,
      email: user.email
    };

    const token = jwt.sign(payload, process.env.JWT_SECRET as string, {
      expiresIn: "7d",
    });

    res.cookie("token", token, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.status(200).json({ message: "Autentificat." });
  } catch (error: any) {
    logger.error(`${modulePrefix} eroare la POST /login:`, error);
    return res.status(500).json({ error: "Eroare server." });
  }
});

router.post("/logout", (req: any, res: any) => {
  if (!req.cookies.token) {
    return res.status(200).json({ message: "Nu există cookie de șters." });
  }

  res.clearCookie("token", {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
  });

  return res.status(200).json({ message: "Deconectat." });
});

router.get("/check-session", authMiddleware, (_req: any, res: any) => {
  return res.status(200).json({ ok: true });
});

export default router;