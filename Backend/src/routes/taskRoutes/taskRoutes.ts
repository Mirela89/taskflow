/* eslint-disable @typescript-eslint/no-explicit-any */
import express from "express";
import { matchedData, validationResult } from "express-validator";
import {
  addTaskValidator,
  assignTaskToMemberValidator,
  myTasksFilterValidator
  , editTaskValidator
} from "../validators/taskValidators";
import authMiddleware from "../../middleware/authMiddleware";
import { Project } from "../../models/projects.model";
import { Sprint } from "../../models/sprints.model";
import { Task } from "../../models/tasks.model";
import { ProjectMembership } from "../../models/projectMemberships.model";
import { FavoriteItem } from "../../models/favorites.model";
import { Comment } from "../../models/comments.model";
import { User } from "../../models/users.model";
import { Notification } from "../../models/notifications.model";  

const router = express.Router();

router.post(
  "/add",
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
      storyPointEstimate,
      dueDate,
      assignedTo,
      sprintId,
    } = matchedData(req, { locations: ["body"] }) as {
      projectId: number;
      title: string;
      description: string;
      status: "not_started" | "in_progress" | "stuck" | "in_testing" | "completed";
      priority? : 'low' | 'medium' | 'high';
      storyPointEstimate? : number;
      dueDate? : string;
      assignedTo? : number;
      sprintId? : number;
    };

    const userId = Number(req.user.id);

    try {
      // 1) Verificăm că proiectul există
      const project = await Project.findByPk(projectId);
      if (!project) {
        return res.status(404).json({
          error: "Proiectul nu există.",
        });
      }

      // 2) Verificăm drepturile utilizatorului: creator sau manager în proiect
      const isProjectCreator = Number(project.createdBy) === userId;

      const managerMembership = await ProjectMembership.findOne({
        where: {
          projectId: project.id,
          userId: userId,
          userRoleInProject: "manager",
        },
      });

      const isProjectManager = !!managerMembership;

      if (!isProjectCreator && !isProjectManager) {
        return res.status(403).json({
          error:
            "Nu ai permisiunea să creezi taskuri în acest proiect. Doar creatorul proiectului sau un manager poate crea taskuri.",
        });
      }

      // 3) Verificăm sprintul (dacă există)
      if (sprintId) {
        const sprint = await Sprint.findByPk(sprintId);
        if (!sprint || sprint.projectId !== project.id) {
          return res
            .status(400)
            .json({ error: "Sprintul specificat nu există în acest proiect." });
        }
      }

      // 4) Creare task
      const newTask = await Task.create({
        projectId,
        title,
        description,
        status,
        priority: priority,
        storyPointEstimate: storyPointEstimate,
        dueDate: dueDate ? new Date(dueDate) : null,
        assignedTo: assignedTo,
        assignedBy: userId,
        createdBy: userId,
        sprintId: sprintId
      });

      res.status(201).json({ task: newTask });
    } catch (error: any) {
      console.error("Eroare la crearea taskului:", error);
      res.status(500).json({ error: "Eroare server" });
    }
  }
);

router.post(
  "/assign-task",
  authMiddleware,
  assignTaskToMemberValidator,
  async (req: any, res: any) => {
    // 1. Validare erori
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const loggedInUserId = Number(req.user.id);
    const { taskId, memberId } = matchedData(req, {
      locations: ["body"],
    }) as {
      taskId: number;
      memberId: number;
    };

    try {
      // 2. Verificări existență (Task, Proiect)
      const task = await Task.findByPk(taskId);
      if (!task) {
        return res.status(404).json({ error: "Task-ul nu există." });
      }

      const project = await Project.findByPk(task.projectId);
      if (!project) {
        return res.status(404).json({ error: "Proiectul nu există." });
      }

      // 3. Verificări Permisiuni (Doar Creatorul sau Managerul pot asigna)
      const isProjectCreator = Number(project.createdBy) === loggedInUserId;
      const managerMembership = await ProjectMembership.findOne({
        where: {
          projectId: project.id,
          userId: loggedInUserId,
          userRoleInProject: "manager",
        },
      });

      if (!isProjectCreator && !managerMembership) {
        return res.status(403).json({
          error: "Nu ai permisiunea să asignezi task-uri.",
        });
      }

      // 4. Verificăm dacă membrul țintă există și e în proiect
      // (Dacă memberId e null/0, înseamnă dez-asignare, deci sărim pasul)
      if (memberId) {
          const membership = await ProjectMembership.findOne({
            where: { projectId: project.id, userId: memberId },
          });
          if (!membership) {
            return res.status(400).json({ error: "Utilizatorul selectat nu face parte din acest proiect." });
          }
      }

      // 5. SALVARE EFECTIVĂ A ASIGNĂRII
      task.assignedTo = memberId || null; // Dacă e 0 sau null, devine null în DB
      task.assignedBy = loggedInUserId;
      await task.save();

      // 6. Notificare (Opțională - nu blochează asignarea dacă eșuează)
      if (memberId && memberId !== loggedInUserId) {
          try {
            const assigner = await User.findByPk(loggedInUserId);
            const assignerName = assigner ? `${assigner.firstName} ${assigner.lastName}` : "Un Manager";

            if (Notification) {
                await Notification.create({
                  userId: memberId,
                  message: `Task-ul "${task.title}" ți-a fost asignat de ${assignerName}.`,
                  notificationType: "task_assigned",
                  isRead: false,
                  // FIX CRITIC PENTRU EROAREA 500:
                  // Punem data curentă pentru că DB-ul tău nu acceptă NULL la readAt
                  readAt: new Date(), 
                });
            }
          } catch (notifError) {
            console.warn("Eroare la trimiterea notificării (ignorat):", notifError);
          }
      }

      // 7. Răspuns final cu succes
      return res.status(200).json({
        message: "Task asignat cu succes.",
        task,
      });

    } catch (error) {
      console.error("Eroare server assign-task:", error);
      return res.status(500).json({ error: "Eroare server." });
    }
  }
);

// Versiunea veche - eroare la notificare din cauza câmpului readAt care nu accepta NULL
// router.post(
//   "/assign-task",
//   authMiddleware,
//   assignTaskToMemberValidator,
//   async (req: any, res: any) => {
//     const errors = validationResult(req);
//     if (!errors.isEmpty()) {
//       return res.status(400).json({ errors: errors.array() });
//     }

//     const loggedInUserId = Number(req.user.id);
//     const { taskId, memberId } = matchedData(req, {
//       locations: ["body"],
//     }) as {
//       taskId: number;
//       memberId: number;
//     };

//     try {
//       // 1) Verifică dacă task-ul există
//       const task = await Task.findByPk(taskId);
//       if (!task) {
//         return res.status(404).json({ error: "Task-ul nu există." });
//       }

//       // 2) Ia proiectul din task
//       const project = await Project.findByPk(task.projectId);
//       if (!project) {
//         return res
//           .status(404)
//           .json({ error: "Proiectul asociat task-ului nu există." });
//       }

//       const isProjectCreator = Number(project.createdBy) === loggedInUserId;
//       const managerMembership = await ProjectMembership.findOne({
//         where: {
//           projectId: project.id,
//           userId: loggedInUserId,
//           userRoleInProject: "manager",
//         },
//       });

//       const isProjectManager = !!managerMembership;
//       if (!isProjectCreator && !isProjectManager) {
//         return res.status(403).json({
//           error:
//             "Nu ai permisiunea să asignezi task-uri. Doar creatorul proiectului sau un manager al proiectului poate face acest lucru.",
//         });
//       }

//       // 4) Verifică dacă membrul selectat există
//       const member = await User.findByPk(memberId);
//       if (!member) {
//         return res.status(400).json({ error: "Utilizatorul nu există." });
//       }

//       // 5) Verifică dacă membrul este parte a proiectului
//       const membership = await ProjectMembership.findOne({
//         where: {
//           projectId: project.id,
//           userId: memberId,
//         },
//       });

//       if (!membership) {
//         return res.status(400).json({
//           error: "Utilizatorul selectat nu face parte din acest proiect.",
//         });
//       }

//       // 6) Asignează task-ul
//       task.assignedTo = memberId;
//       task.assignedBy = loggedInUserId;
//       await task.save();

//       // 7) Creează notificarea
//       const assignerDetails = await User.findByPk(loggedInUserId, {
//         attributes: ["firstName", "lastName"],
//       });

//       const assignerName = assignerDetails
//         ? `${assignerDetails.firstName} ${assignerDetails.lastName}`
//         : "Un Manager";

//       const notificationMessage = `Task-ul "${task.title}" din proiectul ${project.name} ți-a fost asignat de ${assignerName}.`;

//       await Notification.create({
//         userId: memberId,
//         message: notificationMessage,
//         notificationType: "task_assigned",
//         isRead: false,
//         readAt: null,
//       });

//       // 8) Răspuns
//       return res.status(200).json({
//         message: "Task asignat cu succes. Notificare trimisă noului Assignee.",
//         task,
//       });
//     } catch (error) {
//       console.error("Eroare la asignarea task-ului:", error);
//       return res.status(500).json({ error: "Eroare server" });
//     }
//   }
// );

router.get("/my-tasks", authMiddleware, myTasksFilterValidator, async (req: any, res: any) => {
    const userId = req.user.id;

    // Validarea și extragerea filtrelor
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            errors: errors.array()
        });
    }

    const {
        status,
        priority,
        isFavorite
    } = matchedData(req, {
        locations: ["query"],
        includeOptionals: true,
    }) as {
        status ? : string;
        priority ? : 'low' | 'medium' | 'high';
        isFavorite ? : boolean;
    };

    try {
        // 1. Găsirea proiectelor create/manageriate
        const createdProjects = await Project.findAll({
            where: {
                createdBy: userId
            },
            attributes: ["id"]
        });
        const createdProjectIds = createdProjects.map((p) => p.id);

        const managedMemberships = await ProjectMembership.findAll({
            where: {
                userId: userId,
                userRoleInProject: "manager"
            },
            attributes: ["projectId"],
        });
        const managedProjectIds = managedMemberships.map((m) => m.projectId);

        const allManagedProjectIds = [
            ...new Set([...createdProjectIds, ...managedProjectIds]),
        ];

        // 2. Preluarea TOATE task-urilor (Ineficient pentru DB mari, dar necesar pentru filtrarea în JS)
        const tasks = await Task.findAll();

        // 3. Filtrare în JavaScript (aplicând condiția de bază ȘI filtrele din query)
        let relevantTasks = tasks.filter((task) => {
            const isAssignedToMe = Number(task.assignedTo) === Number(userId);
            const isInManagedProject = allManagedProjectIds.includes(
                Number(task.projectId)
            );

            // Filtre Query (Status & Priority)
            const matchesStatus = status ? task.status === status : true;
            const matchesPriority = priority ? task.priority === priority : true;

            // Condiția finală: (Asignat SAU Manageriat) ȘI (Status Match) ȘI (Priority Match)
            return (isAssignedToMe || isInManagedProject) && matchesStatus && matchesPriority;
        });

        // 4. Preluarea Favoritelor
        const userFavorites = await FavoriteItem.findAll({
            where: {
                userId: userId
            },
            attributes: ["taskId"],
        });
        const favoriteTaskIds = new Set(
            userFavorites.map((f: any) => Number(f.taskId))
        );

        // 5. Filtrare finală după Favorite (dacă isFavorite a fost cerut)
        if (isFavorite !== undefined) {
            relevantTasks = relevantTasks.filter(task => {
                const isTaskFavorite = favoriteTaskIds.has(Number(task.id));
                // Returnează doar task-urile unde starea de favorit se potrivește cu filtrul (true/false)
                return isFavorite === isTaskFavorite;
            });
        }

        // 6. Asamblarea datelor (Preluarea Proiectului și Assignee-ului)
        const tasksWithData = await Promise.all(
            relevantTasks.map(async (task) => {
                const project = await Project.findByPk(task.projectId);
                const sprint = task.sprintId ? await Sprint.findByPk(task.sprintId, {
                    attributes: ["id", "name", "startDate", "endDate"]
                }) : null;
                let assignee = null;
                if (task.assignedTo) {
                    assignee = await User.findByPk(task.assignedTo, {
                        attributes: ["firstName", "lastName"],
                    });
                }

                return {
                    ...task.toJSON(),
                    project: project ? project.toJSON() : null,
                    isFavorite: favoriteTaskIds.has(Number(task.id)),
                    assignee: assignee ? assignee.toJSON() : null,
                    sprint: sprint ? sprint.toJSON() : null
                };
            })
        );

        res.status(200).json({
            tasks: tasksWithData
        });
    } catch (error: any) {
        console.error("Eroare la preluarea taskurilor:", error);
        res.status(500).json({
            error: "Eroare server"
        });
    }
});
//edit status task
router.put("/:taskId", authMiddleware, async (req: any, res: any) => {
  const { taskId } = req.params;
  const { status } = req.body;
  const userId = req.user.id;

  try {
    const task = await Task.findByPk(taskId);
    if (!task) return res.status(404).json({ error: "Taskul nu există." });

    const project = await Project.findByPk(task.projectId);
    const isProjectCreator =
      project && Number(project.createdBy) === Number(userId);

    const membership = await ProjectMembership.findOne({
      where: { projectId: task.projectId, userId: userId },
    });

    if (!isProjectCreator && !membership) {
      return res
        .status(403)
        .json({ error: "Nu ai permisiunea să actualizezi acest task." });
    }

    await task.update({ status });
    res.status(200).json({ task });
  } catch (error: any) {
    console.error("Eroare update task:", error);
    res.status(500).json({ error: "Eroare server" });
  }
});

router.put(
  "/edit-task/:taskId",
  authMiddleware,
  editTaskValidator, // îl creezi la fel ca addTaskValidator, dar toate câmpurile opționale
  async (req: any, res: any) => {

    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const taskId = Number(req.params.taskId);
    const userId = Number(req.user.id);

    const {
      title,
      description,
      status,
      priority,
      storyPointEstimate,
      dueDate,
      assignedTo,
      sprintId,
    } = matchedData(req, { locations: ["body"] }) as {
      title?: string;
      description?: string;
      status?: "not_started" | "in_progress" | "stuck" | "in_testing" | "completed";
      priority?: "low" | "medium" | "high";
      storyPointEstimate?: number;
      dueDate?: string;
      assignedTo?: number;
      sprintId?: number;
    };

    try {
      // 1) Verificăm task-ul
      const task = await Task.findByPk(taskId);
      if (!task) {
        return res.status(404).json({ error: "Task-ul nu există." });
      }

      // 2) Verificăm proiectul
      const project = await Project.findByPk(task.projectId);
      if (!project) {
        return res.status(404).json({ error: "Proiectul nu există." });
      }

      // 3) Permisiuni
      const isProjectCreator = Number(project.createdBy) === userId;

      const managerMembership = await ProjectMembership.findOne({
        where: {
          projectId: project.id,
          userId: userId,
          userRoleInProject: "manager",
        },
      });

      if (!isProjectCreator && !managerMembership) {
        return res.status(403).json({
          error: "Nu ai permisiunea să editezi un task în acest proiect.",
        });
      }

      // 4) Validare Sprint nou (dacă e trimis)
      if (sprintId) {
        const sprint = await Sprint.findByPk(sprintId);
        if (!sprint || sprint.projectId !== project.id) {
          return res.status(400).json({
            error: "Sprintul specificat nu există în acest proiect.",
          });
        }
      }

      if (title !== undefined) task.title = title;
if (description !== undefined) task.description = description;
if (status !== undefined) task.status = status;
if (priority !== undefined) task.priority = priority;
if (storyPointEstimate !== undefined)
  task.storyPointEstimate = storyPointEstimate;
if (sprintId !== undefined) task.sprintId = sprintId;

if (dueDate !== undefined) {
  task.dueDate = dueDate ? new Date(dueDate) : null;
}

// 6) Validare user asignat (dacă este trimis)
if (assignedTo !== undefined) {
  if (assignedTo === null || assignedTo === 0) {
    task.assignedTo = null;
  } else {
    const memberExists = await User.findByPk(assignedTo);
    if (!memberExists) {
      return res.status(400).json({
        error: "Utilizatorul specificat pentru asignare nu există.",
      });
    }

    const isInProject = await ProjectMembership.findOne({
      where: { projectId: project.id, userId: assignedTo },
    });

    if (!isInProject) {
      return res.status(400).json({
        error: "Utilizatorul nu face parte din acest proiect.",
      });
    }

    task.assignedTo = assignedTo;
  }
}

await task.save();

      return res.status(200).json({
        message: "Task editat cu succes.",
        task,
      });
    } catch (error) {
      console.error("Eroare server edit-task:", error);
      return res.status(500).json({ error: "Eroare server." });
    }
  }
);


router.delete("/:taskId", authMiddleware, async (req: any, res: any) => {
  const { taskId } = req.params;
  const loggedInUserId = Number(req.user.id);

  try {
    
    const task = await Task.findByPk(taskId);
    if (!task) {
      return res.status(404).json({ error: "Task-ul nu există." });
    }

    const project = await Project.findByPk(task.projectId);
    if (!project) {
      return res.status(404).json({ error: "Proiectul asociat task-ului nu există." });
    }

    // 3) Verifică drepturile utilizatorului: Creator sau Manager
    const isProjectCreator = Number(project.createdBy) === loggedInUserId;

    const managerMembership = await ProjectMembership.findOne({
      where: {
        projectId: project.id,
        userId: loggedInUserId,
        userRoleInProject: "manager",
      },
    });

    const isProjectManager = !!managerMembership;

    if (!isProjectCreator && !isProjectManager) {
      return res.status(403).json({
        error: "Nu ai permisiunea să ștergi acest task. Doar creatorul proiectului sau un manager al proiectului poate face acest lucru.",
      });
    }

    await FavoriteItem.destroy({ where: { taskId: taskId } });
    await Comment.destroy({ where: { taskId: taskId } });
    await task.destroy();

    return res.status(200).json({
      message: `Task-ul cu ID-ul ${taskId} a fost șters cu succes.`,
    });

  } catch (error: any) {
    console.error("Eroare la ștergerea task-ului:", error);
    return res.status(500).json({ error: "Eroare server" });
  }
});

export default router;
