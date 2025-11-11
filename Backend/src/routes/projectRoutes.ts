import express from "express";
import { Project } from "../models/projects.model";
import { User } from "../models/users.model";
import { Task } from "../models/tasks.model";
import authMiddleware from "../middleware/authMiddleware";
import { sequelize } from "../config/database";
import { body, validationResult } from "express-validator";

const router = express.Router();

router.post(
  "/add",
  authMiddleware,
  [
    body("name")
      .exists()
      .withMessage("Numele proiectului este obligatoriu.")
      .isString(),
    body("description")
      .exists()
      .withMessage("Descrierea proiectului este obligatorie.")
      .isString(),
    body("priority")
      .optional()
      .isIn(["low", "medium", "high"])
      .withMessage("Prioritatea trebuie să fie low, medium sau high."),
    body("dueDate")
      .optional()
      .isISO8601()
      .withMessage("Data limita trebuie să fie în format valid (YYYY-MM-DD)."),
  ],
  async (req: any, res: any) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, description, priority, dueDate } = req.body;
    const userId = req.user.id;

    // Verifică dacă utilizatorul este manager
    const user = await User.findByPk(userId);
    if (!user || user.userRole !== "manager") {
      return res.status(403).json({ error: "Doar managerii pot crea proiecte." });
    }

    try {
      const newProject = await Project.create({
        name,
        description,
        priority: priority || "medium",
        dueDate: dueDate ? new Date(dueDate) : null,
        createdBy: userId,
      });

      res.status(201).json({ project: newProject });
    } catch (error: any) {
      console.error("Eroare la crearea proiectului:", error);
      res.status(500).json({ error: "Eroare server" });
    }
  }
);

router.post(
  "/:projectId/add_member",
  authMiddleware,
  async (req: any, res: any) => {
    const { projectId } = req.params;
    const { userId } = req.body;
    const managerId = req.user.id;

    // Verifică dacă utilizatorul este manager
    const user = await User.findByPk(managerId);
    if (!user || user.userRole !== "manager") {
      return res.status(403).json({ error: "Doar managerii pot adăuga membri." });
    }

    try {
      // Verifică dacă utilizatorul este managerul proiectului
      const project: any[] = await sequelize.query(
        'SELECT * FROM projects WHERE id = ? AND "createdBy" = ?',
        {
          replacements: [projectId, managerId],
          type: 'SELECT',
        }
      );

      if (project.length === 0) {
        return res.status(403).json({ error: "Nu ai permisiunea să adaugi membri în acest proiect." });
      }

      // Verifică dacă utilizatorul există
      const user: any[] = await sequelize.query(
        "SELECT * FROM users WHERE id = ?",
        {
          replacements: [userId],
          type: 'SELECT',
        }
      );

      if (user.length === 0) {
        return res.status(400).json({ error: "Utilizatorul nu există." });
      }

      // Adaugă membru în proiect
      await sequelize.query(
        'INSERT INTO "ProjectMemberships" ("projectId", "userId", "createdAt", "updatedAt") VALUES (?, ?, NOW(), NOW())',
        {
          replacements: [projectId, userId],
        }
      );

      res.status(201).json({ message: "Membru adăugat cu succes." });
    } catch (error: any) {
      console.error("Eroare la adăugarea membrului:", error);
      res.status(500).json({ error: "Eroare server" });
    }
  }
);

router.post(
  "/:projectId/add_task",
  authMiddleware,
  [
    body("title")
      .exists()
      .withMessage("Titlul taskului este obligatoriu.")
      .isString(),
    body("description")
      .optional()
      .isString(),
    body("status")
      .exists()
      .withMessage("Statusul taskului este obligatoriu.")
      .isIn(["not_started", "in_progress", "stuck", "in_testing", "finished"]),
    body("priority")
      .optional()
      .isIn(["low", "medium", "high"])
      .withMessage("Prioritatea trebuie să fie low, medium sau high."),
    body("dueDate")
      .optional()
      .isISO8601()
      .withMessage("Data limită trebuie să fie în format valid (YYYY-MM-DD)."),
    body("assignedTo")
      .optional()
      .isInt(),
  ],
  async (req: any, res: any) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { projectId } = req.params;
    const { title, description, status, priority, dueDate, assignedTo } = req.body;
    const userId = req.user.id;

    try {
      // Verifică dacă utilizatorul este managerul proiectului
      const project = await Project.findByPk(projectId);
      if (!project || project.createdBy !== userId) {
        return res.status(403).json({ error: "Nu ai permisiunea să creezi taskuri în acest proiect." });
      }

      // Creează taskul
      const newTask = await Task.create({
        projectId,
        title,
        description,
        status,
        priority: priority || "medium",
        dueDate: dueDate ? new Date(dueDate) : null,
        assignedTo: assignedTo || null,
        assignedBy: userId,
        createdBy: userId,
        sprintId: null, // sau ID-ul sprintului, dacă există
        updatedBy: userId, // sau alt ID, dacă e cazul
        });

      res.status(201).json({ task: newTask });
    } catch (error: any) {
      console.error("Eroare la crearea taskului:", error);
      res.status(500).json({ error: "Eroare server" });
    }
  }
);

export default router;
