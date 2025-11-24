/* eslint-disable @typescript-eslint/no-explicit-any */
import express from "express";
import { Project } from "../models/projects.model";
import { User } from "../models/users.model";
import { Task } from "../models/tasks.model";
import authMiddleware from "../middleware/authMiddleware";
import { body, matchedData, validationResult } from "express-validator";
import { Sprint } from "../models/sprints.model";
import { ProjectMembership } from "../models/projectMemberships.model";
import { FavoriteItem } from "../models/favorites.model";

const router = express.Router();

const createProjectValidator = [
  body("name")
    .exists()
    .withMessage("Numele proiectului este obligatoriu.")
    .isString()
    .isLength({ min: 3, max: 100 })
    .withMessage("Numele proiectului trebuie să aibă între 3 și 100 de caractere."),
  body("description")
    .exists()
    .withMessage("Descrierea proiectului este obligatorie.")
    .isString()
    .isLength({ min: 10, max: 500 })
    .withMessage("Descrierea proiectului trebuie să aibă între 10 și 500 de caractere."),
  body("priority")
    .optional()
    .isIn(["low", "medium", "high"])
    .withMessage("Prioritatea trebuie să fie low, medium sau high."),
  body("dueDate")
    .optional()
    .isISO8601()
    .withMessage("Data limită trebuie să fie în format valid (YYYY-MM-DD).")
    .custom((value) => {
      if (value && new Date(value) < new Date()) {
        throw new Error("Data limită trebuie să fie în viitor.");
      }
      return true;
    }),
];

router.post(
  "/create",
  authMiddleware,
  createProjectValidator,
  async (req: any, res: any) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, description, priority, dueDate } = req.body;
    const userId = req.user.id;

    // Verifică dacă utilizatorul este manager sau admin
    const user = await User.findByPk(userId);
    if (!user || (user.userRole !== "manager" && user.userRole !== "admin")) {
      return res
        .status(403)
        .json({ error: "Doar managerii sau adminii pot crea proiecte." });
    }

    try {
      const newProject = await Project.create({
        name,
        description,
        priority: priority || null,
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

router.get("/my-projects", authMiddleware, async (req: any, res: any) => {
  const userId = req.user.id;

  try {
    const memberships = await ProjectMembership.findAll({
      where: { userId },
      attributes: ["projectId", "userRoleInProject"],
    });

    const projectIds = memberships.map((m) => m.projectId);

    const createdProjects = await Project.findAll({
      where: { createdBy: userId },
      attributes: ["id"],
    });

    createdProjects.forEach((p) => {
      if (!projectIds.includes(p.id)) {
        projectIds.push(p.id);
      }
    });

    if (projectIds.length === 0) {
      return res.status(200).json({ projects: [] });
    }

    const projects = await Project.findAll({
      where: { id: projectIds },
    });

    const projectsWithRole = projects.map((project) => {
      const membership = memberships.find((m) => m.projectId === project.id);

      let userRoleInProject = "creator";
      if (membership) {
        userRoleInProject = membership.userRoleInProject;
      } else if (project.createdBy !== userId) {
        userRoleInProject = "member";
      }

      return {
        ...project.toJSON(),
        userRoleInProject,
      };
    });

    res.status(200).json({ projects: projectsWithRole });
  } catch (error: any) {
    console.error("Eroare la preluarea proiectelor:", error);
    res.status(500).json({ error: "Eroare server" });
  }
});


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
      const isProjectCreator = Number(project.createdBy) === loggedInUserId;
      //console.log("loggedInUserId:", loggedInUserId);
      //console.log("project.createdBy:", project.createdBy);
      //console.log("isProjectCreator:", isProjectCreator);
      
      const managerMembership = await ProjectMembership.findOne({
        where: {
          projectId,
          userId: loggedInUserId,
          userRoleInProject: "manager",
        },
      });      
      const isProjectManager = managerMembership ? true : false;
      //console.log("isProjectManager:", isProjectManager);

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

const addTaskValidator = [
  body("projectId")
    .exists()
    .withMessage("ID-ul proiectului este obligatoriu.")
    .isInt()
    .withMessage("ID-ul proiectului trebuie să fie un număr întreg."),
  body("title")
    .exists()
    .withMessage("Titlul taskului este obligatoriu.")
    .isString(),
  body("description")
  .exists()
  .withMessage("Descrierea task-ului este obligatorie.")
  .isString()
  .bail(),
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
  body("assignedTo").optional().isInt(),
  body("sprintId").optional().isInt(),
];


router.post(
  "/add-task",
  authMiddleware,
  addTaskValidator,
  async (req: any, res: any) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      projectId,
      title,
      description,
      status,
      priority,
      dueDate,
      assignedTo,
      sprintId,
    } = matchedData(req, { locations: ["body"] });
    const userId = req.user.id;

    try {
      // daca utilizatorul este managerul proiectului
      const project = await Project.findByPk(projectId);
      if (!project || project.createdBy !== userId) {
        return res.status(403).json({
          error: "Nu ai permisiunea să creezi taskuri în acest proiect.",
        });
      }

      if (sprintId) {
        const sprint = await Sprint.findByPk(sprintId);
        if (!sprint || sprint.projectId !== project.id) {
          return res
            .status(400)
            .json({ error: "Sprintul specificat nu există în acest proiect." });
        }
      }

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
        sprintId: sprintId || null,
        updatedBy: userId,
      });

      res.status(201).json({ task: newTask });
    } catch (error: any) {
      console.error("Eroare la crearea taskului:", error);
      res.status(500).json({ error: "Eroare server" });
    }
  }
);


router.get("/my-tasks", authMiddleware, async (req: any, res: any) => {
  const userId = req.user.id;

  try {
    const createdProjects = await Project.findAll({
      where: { createdBy: userId },
      attributes: ["id"],
    });
    const createdProjectIds = createdProjects.map((p) => p.id);

    const managedMemberships = await ProjectMembership.findAll({
      where: { userId: userId, userRoleInProject: "manager" },
      attributes: ["projectId"],
    });
    const managedProjectIds = managedMemberships.map((m) => m.projectId);

    const allManagedProjectIds = [
      ...new Set([...createdProjectIds, ...managedProjectIds]),
    ];

    // 3. Căutăm task-urile:
    // Fie sunt asignate mie, FIE fac parte dintr-un proiect pe care îl manageriez
    // NOTĂ: Dacă nu ai operatorul Op importat, poți face două query-uri și le unești, 
    // dar varianta cu Op.or este cea mai curată.
    // Dacă "import { Op } from 'sequelize'" dă eroare, verifică cum e configurat proiectul.
    
    // Varianta sigură fără Op complex (dacă nu ești sigur de importuri):
    // Luăm toate taskurile care îndeplinesc una din condiții
    const tasks = await Task.findAll(); 
    
    const relevantTasks = tasks.filter(task => {
        const isAssignedToMe = Number(task.assignedTo) === Number(userId);
        const isInManagedProject = allManagedProjectIds.includes(Number(task.projectId));
        return isAssignedToMe || isInManagedProject;
    });

    const userFavorites = await FavoriteItem.findAll({
      where: { userId: userId },
      attributes: ["taskId"],
    });
    const favoriteTaskIds = new Set(userFavorites.map((f: any) => Number(f.taskId)));

    const tasksWithData = await Promise.all(
      relevantTasks.map(async (task) => {
        const project = await Project.findByPk(task.projectId);
        
        let assignee = null;
        if (task.assignedTo) {
            assignee = await User.findByPk(task.assignedTo, {
                attributes: ['firstName', 'lastName'] 
            });
        }

        return {
          ...task.toJSON(),
          project: project ? project.toJSON() : null,
          isFavorite: favoriteTaskIds.has(Number(task.id)),
          assignee: assignee ? assignee.toJSON() : null 
        };
      })
    );

    res.status(200).json({ tasks: tasksWithData });
  } catch (error: any) {
    console.error("Eroare la preluarea taskurilor:", error);
    res.status(500).json({ error: "Eroare server" });
  }
});

// versiunea veche fara favorite
// router.get(
//   "/my-tasks",
//   authMiddleware,
//   async (req: any, res: any) => {
//     const userId = req.user.id;

//     try {
//       const tasks = await Task.findAll({
//         where: {
//           assignedTo: userId,
//         },
//       });

//       const tasksWithProject = await Promise.all(
//         tasks.map(async (task) => {
//           const project = await Project.findByPk(task.projectId);
//           return {
//             ...task.toJSON(),
//             project: project ? project.toJSON() : null,
//           };
//         })
//       );

//       res.status(200).json({ tasks: tasksWithProject });
//     } catch (error: any) {
//       console.error("Eroare la preluarea taskurilor:", error);
//       res.status(500).json({ error: "Eroare server" });
//     }
//   }
// );

//edit status task
router.put("/tasks/:taskId", authMiddleware, async (req: any, res: any) => {
    const { taskId } = req.params;
    const { status } = req.body;
    const userId = req.user.id;

    try {
        const task = await Task.findByPk(taskId);
        if (!task) return res.status(404).json({ error: "Taskul nu există." });

        const project = await Project.findByPk(task.projectId);
        const isProjectCreator = project && Number(project.createdBy) === Number(userId);

        const membership = await ProjectMembership.findOne({ where: { projectId: task.projectId, userId: userId } });

        if (!isProjectCreator && !membership) {
            return res.status(403).json({ error: "Nu ai permisiunea să actualizezi acest task." });
        }

        await task.update({ status });
        res.status(200).json({ task });
    } catch (error: any) {
        console.error("Eroare update task:", error);
        res.status(500).json({ error: "Eroare server" });
    }
});

// Adaugă la favorite
router.post("/favorites", authMiddleware, async (req: any, res: any) => {
  const userId = req.user.id;
  const { taskId } = req.body;

  if (!taskId) return res.status(400).json({ error: "Lipseste taskId." });

  try {
    const existing = await FavoriteItem.findOne({ where: { userId, taskId } });
    if (existing) return res.status(200).json({ message: "Deja favorit." });

    await FavoriteItem.create({ userId, taskId });
    res.status(201).json({ message: "Adăugat la favorite." });
  } catch (error: any) {
    console.error("Eroare add favorite:", error);
    res.status(500).json({ error: "Eroare server" });
  }
});

// Șterge de la favorite
router.delete("/favorites/:taskId", authMiddleware, async (req: any, res: any) => {
  const userId = req.user.id;
  const { taskId } = req.params;

  try {
    await FavoriteItem.destroy({ where: { userId, taskId } });
    res.status(200).json({ message: "Șters de la favorite." });
  } catch (error: any) {
    console.error("Eroare remove favorite:", error);
    res.status(500).json({ error: "Eroare server" });
  }
});

export default router;
