/* eslint-disable @typescript-eslint/no-explicit-any */
import express from "express";
import { Project } from "../../models/projects.model";
import { User } from "../../models/users.model";
import { Task } from "../../models/tasks.model";
import authMiddleware from "../../middleware/authMiddleware";
import { matchedData, validationResult } from "express-validator";
import { Sprint } from "../../models/sprints.model";
import { ProjectMembership } from "../../models/projectMemberships.model";
import { ProjectDetailsDto } from "../../interfaces/projectDetailsDto";
import {
  createProjectValidator,
  projectDetailsValidator,
} from "../validators/projectValidators";

const router = express.Router();

router.post(
  "/new-project",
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

router.get(
  "/:projectId",
  authMiddleware,
  projectDetailsValidator,
  async (req: any, res: any) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { projectId } = matchedData(req, {
      locations: ["params"],
    }) as { projectId: number };

    const loggedInUserId = Number(req.user.id);

    try {
      // 1) Proiectul există?
      const project = await Project.findByPk(projectId);
      if (!project) {
        return res.status(404).json({ error: "Proiectul nu există." });
      }

      // 2) Are utilizatorul logat acces? (creator sau membru al proiectului)
      const isProjectCreator = Number(project.createdBy) === loggedInUserId;

      const membership = await ProjectMembership.findOne({
        where: { projectId, userId: loggedInUserId },
      });

      if (!isProjectCreator && !membership) {
        return res.status(403).json({
          error:
            "Nu ai acces la acest proiect. Doar creatorul sau membrii proiectului pot vedea detaliile.",
        });
      }

      // 3) Date despre creatorul proiectului
      const projectCreator = await User.findByPk(project.createdBy, {
        attributes: ["id", "firstName", "lastName", "userRole"],
      });

      if (!projectCreator) {
        return res.status(500).json({
          error: "Creatorul proiectului nu a putut fi găsit.",
        });
      }

      // 4) Membrii proiectului
      const projectMemberships = await ProjectMembership.findAll({
        where: { projectId },
        include: [
          {
            model: User,
            attributes: ["id", "firstName", "lastName"],
          },
        ],
      });

      // 5) Task-urile din proiect (cu assignee + sprint)
      const tasks = await Task.findAll({
        where: { projectId },
        include: [
          {
            model: User,
            as: "taskAssignee",
            attributes: ["id", "firstName", "lastName"],
          },
          {
            model: Sprint,
            attributes: ["id", "name", "startDate", "endDate"],
          },
        ],
        order: [["createdAt", "ASC"]],
      });

      const allProjectSprints = await Sprint.findAll({
        where: { projectId },
        order: [["startDate", "ASC"]]
      });
      
      // 6) Construim DTO-ul de răspuns
      const responseBody: ProjectDetailsDto = {
        project: {
          id: project.id,
          name: project.name,
          description: project.description,
          dueDate: project.dueDate,
          projectPriority: project.priority,
          createdAt: project.createdAt,
          updatedAt: project.updatedAt,
          creator: {
            id: projectCreator.id,
            firstName: projectCreator.firstName,
            lastName: projectCreator.lastName,
            userRole: projectCreator.userRole,
          },
        },
        members: projectMemberships.map((membership) => {
          const memberUser = (membership as any).user as User;
          return {
            userId: memberUser.id,
            firstName: memberUser.firstName,
            lastName: memberUser.lastName,
            userRoleInProject: membership.userRoleInProject,
          };
        }),
        tasks: tasks.map((task) => {
          const assignee = (task as any).taskAssignee as User | null;
          const sprint = (task as any).sprint as Sprint | null;
          return {
            id: task.id,
            title: task.title,
            description: task.description,
            status: task.status,
            priority: task.priority,
            dueDate: task.dueDate,
            storyPointEstimate: task.storyPointEstimate,
            createdAt: task.createdAt,
            updatedAt: task.updatedAt,
            assignee: assignee
              ? {
                  id: assignee.id,
                  firstName: assignee.firstName,
                  lastName: assignee.lastName,
                }
              : null,
            sprint: sprint
              ? {
                  id: sprint.id,
                  name: sprint.name,
                  startDate: sprint.startDate,
                  endDate: sprint.endDate,
                }
              : null,
          };
        }),
        sprints: allProjectSprints.map((sprint) => ({
          id: sprint.id,
          name: sprint.name,
          startDate: sprint.startDate,
          description: sprint.description,
          endDate: sprint.endDate
          }))
      };

      return res.status(200).json(responseBody);
    } catch (error) {
      console.error("Eroare preluare date proiect:", error);
      return res.status(500).json({ error: "Eroare server" });
    }
  }
);

router.get(
  "/:projectId/progress",
  authMiddleware,
  projectDetailsValidator,
  async (req: any, res: any) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { projectId } = matchedData(req, {
      locations: ["params"],
    }) as { projectId: number };

    const loggedInUserId = Number(req.user.id);

    try {
      // 1) Proiectul există?
      const project = await Project.findByPk(projectId);
      if (!project) {
        return res.status(404).json({ error: "Proiectul nu există." });
      }

      // 2) Are utilizatorul logat acces? (creator sau membru al proiectului)
      const isProjectCreator = Number(project.createdBy) === loggedInUserId;

      const membership = await ProjectMembership.findOne({
        where: { projectId, userId: loggedInUserId },
      });

      if (!isProjectCreator && !membership) {
        return res.status(403).json({
          error:
            "Nu ai acces la acest proiect. Doar creatorul sau membrii proiectului pot vedea detaliile.",
        });
      }

      // 5) ia task-urile din proiect
       const { rows: taskRows, count: totalTasks } = await Task.findAndCountAll({
        where: { projectId },
        attributes: ["storyPointEstimate", "status"],
      });

      // --- Basic progress (by number of tasks) ---
      const completedTasks = taskRows.filter(
        (t) => t.status === "completed"
      ).length;
      const remainingTasks = totalTasks - completedTasks;

      const basicPercent =
        totalTasks === 0 ? 0 : (completedTasks / totalTasks) * 100;

      // --- Story points progress (done vs total) ---
      let totalStoryPoints = 0;
      let completedStoryPoints = 0;
      let estimatedTasks = 0;
      let unestimatedTasks = 0;

      for (const task of taskRows) {
        // BIGINT poate veni ca string în unele dialecte, așa că normalizăm
        const spRaw = (task as any).storyPointEstimate as
          | number
          | string
          | null;

        if (spRaw == null) {
          unestimatedTasks++;
          continue;
        }

        const sp =
          typeof spRaw === "string" ? Number(spRaw) : (spRaw as number);

        if (!Number.isFinite(sp)) continue; // defensiv

        estimatedTasks++;
        totalStoryPoints += sp;

        if (task.status === "completed") {
          completedStoryPoints += sp;
        }
      }

      const remainingStoryPoints = totalStoryPoints - completedStoryPoints;

      return res.status(200).json({
        progress: Number(basicPercent.toFixed(2)),
        tasks: {
          totalTasks,
          completedTasks,
          remainingTasks,
        },
        storyPoints: {
          totalStoryPoints,
          completedStoryPoints,
          remainingStoryPoints,
          estimatedTasks,
          unestimatedTasks,
        },
      });
    } catch (error) {
      console.error("Eroare preluare date proiect:", error);
      return res.status(500).json({ error: "Eroare server" });
    }
  }
);

export default router;
