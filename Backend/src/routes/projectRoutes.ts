/* eslint-disable @typescript-eslint/no-explicit-any */
import express from "express";
import { Project } from "../models/projects.model";
import { User } from "../models/users.model";
import { Task } from "../models/tasks.model";
import authMiddleware from "../middleware/authMiddleware";
import { body, matchedData, validationResult } from "express-validator";
import { Sprint } from "../models/sprints.model";
import { ProjectMembership } from "../models/projectMemberships.model";

const router = express.Router();

router.post(
  "/create",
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
      return res
        .status(403)
        .json({ error: "Doar managerii pot crea proiecte." });
    } // si adminii pot crea proiecte

    try {
      const newProject = await Project.create({
        name,
        description,
        priority: priority || null,
        dueDate: dueDate ? new Date(dueDate) : null,
        createdBy: userId,
      }); // am facut sa poata sa aiba si null

      res.status(201).json({ project: newProject });
    } catch (error: any) {
      console.error("Eroare la crearea proiectului:", error);
      res.status(500).json({ error: "Eroare server" });
    }
  }
);

const addMemberToProjectValidator = [
  body("projectId")
    .isInt({ min: 1 })
    .withMessage("projectId trebuie să fie un număr întreg pozitiv.")
    .toInt(),

  body("newUserId")
    .isInt({ min: 1 })
    .withMessage("userId trebuie să fie un număr întreg pozitiv.")
    .toInt(),

  body("newUserRole")
    .optional()
    .isIn(["member", "manager"])
    .withMessage("newUserRole trebuie să fie 'member' sau 'manager'.")
    .bail(),
];

router.post(
  "/add-member",
  authMiddleware,
  addMemberToProjectValidator,
  async (req: any, res: any) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const loggedInUserId = Number(req.user.id);

    const { projectId, newUserId, newUserRole } = matchedData(req, {
      locations: ["body"],
    }) as {
      projectId: number;
      newUserId: number;
      newUserRole?: "member" | "manager";
    };

    try {
      // 1) Verifică dacă proiectul există
      const project = await Project.findByPk(Number(projectId));

      if (!project) {
        return res.status(404).json({ error: "Proiectul nu există." });
      }
      // 2) Verifică dacă utilizatorul logat este creatorul proiectului sau manager în proiect
      const isProjectCreator = project.createdBy === loggedInUserId;

      const managerMembership = await ProjectMembership.findOne({
        where: {
          projectId,
          userId: loggedInUserId,
          userRoleInProject: "manager",
        },
      });

      const isProjectManager = managerMembership ? true : false;

      if (!isProjectCreator && !isProjectManager) {
        return res.status(403).json({
          error:
            "Nu ai permisiunea să adaugi membri în acest proiect. Doar creatorul proiectului sau un manager al proiectului pot face modificări.",
        });
      }

      // 3. Verifică dacă utilizatorul pe care vrei să-l adaugi există
      const userToAdd = await User.findByPk(newUserId);

      if (!userToAdd) {
        return res.status(400).json({ error: "Utilizatorul nu există." });
      }

      // 4. Verifică dacă utilizatorul este deja membru al proiectului

      if (newUserId === loggedInUserId && isProjectCreator) {
        return res.status(400).json({
          error: "Creatorul proiectului este deja asociat cu acest proiect.",
        });
      }

      const existingMembership = await ProjectMembership.findOne({
        where: {
          projectId,
          userId: newUserId,
        },
      });

      if (existingMembership) {
        return res
          .status(400)
          .json({ error: "Utilizatorul este deja membru al proiectului." });
      }

      // 5. Creează membership-ul în proiect (rol implicit: member)
      await ProjectMembership.create({
        projectId: projectId,
        userId: newUserId,
        userRoleInProject: newUserRole ? newUserRole : "member",
      });

      return res.status(201).json({ message: "Membru adăugat cu succes." });
    } catch (error) {
      console.error("Eroare la adăugarea membrului:", error);
      return res.status(500).json({ error: "Eroare server" });
    }
  }
);

router.post(
  "/:projectId/add-task",
  authMiddleware,
  [
    body("title")
      .exists()
      .withMessage("Titlul taskului este obligatoriu.")
      .isString(),
    body("description").optional().isString(),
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
      .withMessage("Data limită trebuie să fie în format valid (YYYY-MM-DD)."), // de verificat formatul
    body("assignedTo").optional().isInt(),
    body("sprintId").optional().isInt(),
  ],
  async (req: any, res: any) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { projectId } = req.params;
    const {
      title,
      description,
      status,
      priority,
      dueDate,
      assignedTo,
      sprintId,
    } = req.body;
    const userId = req.user.id;

    try {
      // Verifică dacă utilizatorul este managerul proiectului
      const project = await Project.findByPk(projectId);
      if (!project || project.createdBy !== userId) {
        return res.status(403).json({
          error: "Nu ai permisiunea să creezi taskuri în acest proiect.",
        });
      } // daca esti membrul proiectului, poti crea taskuri si tu, ca in Jira

      if (sprintId) {
        const sprint = await Sprint.findByPk(sprintId);
        if (!sprint || sprint.projectId !== project.id) {
          return res
            .status(400)
            .json({ error: "Sprintul specificat nu există în acest proiect." });
        }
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
        sprintId: sprintId || null, // sau ID-ul sprintului, dacă există (verificare ca sprintul apartine proiectului)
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
