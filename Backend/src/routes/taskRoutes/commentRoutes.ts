/* eslint-disable @typescript-eslint/no-explicit-any */
import express from "express";
import { matchedData, validationResult } from "express-validator";
import {
  addCommentValidator,
  deleteCommentValidator,
  getAllCommentsValidator,
} from "../validators/commentValidators";
import authMiddleware from "../../middleware/authMiddleware";
import { Task } from "../../models/tasks.model";
import { ProjectMembership } from "../../models/projectMemberships.model";
import { Comment } from "../../models/comments.model";
import { User } from "../../models/users.model";
import logger from "../../logger/loggerConfig";
import { Project } from "../../models/projects.model";
import { NotificationService } from "../../services/notificationService";

const router = express.Router();

async function getTaskAccess(taskId: string | number, userId: string | number) {
  const task = await Task.findByPk(taskId);
  if (!task)
    return { ok: false as const, status: 404, error: "Task-ul nu există." };

  const projectId = (task as any).projectId;
  if (!projectId)
    return { ok: false as const, status: 500, error: "Lipsește projectId" };

  const project = await Project.findByPk(projectId);
  if (!project)
    return { ok: false as const, status: 404, error: "Proiectul nu există." };

  const taskOwner = (task as any).createdBy;
  if (String(taskOwner) === String(userId)) {
    return { ok: true as const, task, membership: "OWNER_TASK" };
  }

  const projectOwner = (project as any).createdBy;
  if (String(projectOwner) === String(userId)) {
    return { ok: true as const, task, membership: "OWNER_PRJ" };
  }

  const membership = await ProjectMembership.findOne({
    where: { projectId, userId },
  });

  if (!membership)
    return { ok: false as const, status: 403, error: "Nu aveți acces." };

  return { ok: true as const, task, membership: membership.userRoleInProject };
}

router.get(
  "/all/:taskId",
  authMiddleware,
  getAllCommentsValidator,
  async (req: any, res: any) => {
    try {
      const userId = req.user?.id;
      const { taskId } = matchedData(req, { locations: ["params"] }) as {
        taskId: number;
      };

      const access = await getTaskAccess(taskId, userId);
      if (!access.ok)
        return res.status(access.status).json({ error: access.error });

      const comments = await Comment.findAll({
        where: { taskId },
        order: [["createdAt", "ASC"]],
        include: [
          {
            model: User,
            attributes: ["id", "firstName", "lastName", "email"],
          },
        ],
      });

      return res.json({ comments });
    } catch (err: any) {
      logger.error("Eroare la preluarea comentariilor:", err);
      return res
        .status(500)
        .json({ error: "Eroare la preluarea comentariilor" });
    }
  }
);

router.post(
  "/add",
  authMiddleware,
  addCommentValidator,
  async (req: any, res: any) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty())
        return res.status(400).json({ errors: errors.array() });

      const userId = req.user?.id;
      const data = matchedData(req, { locations: ["body"] }) as {
        taskId: number;
        content: string;
      };

      const taskId = data.taskId;
      const content = data.content;

      const access = await getTaskAccess(taskId, userId);
      if (!access.ok)
        return res.status(access.status).json({ error: access.error });

      const created = await Comment.create({
        taskId,
        authorId: userId,
        body: content,
      });

      const task = await Task.findByPk(taskId);
      const author = await User.findByPk(userId);
      const authorName = author ? `${author.firstName} ${author.lastName}` : "Un coleg";

      if (task) {
        
        const targets = new Set<number>();

        if (task.assignedTo && Number(task.assignedTo) !== userId) {
          targets.add(Number(task.assignedTo));
        }

        if (task.createdBy && Number(task.createdBy) !== userId) {
          targets.add(Number(task.createdBy));
        }

        for (const targetId of targets) {
          NotificationService.notify(
            targetId,
            `${authorName} a lăsat un comentariu la task-ul "${task.title}".`,
            "new_comment"
          );
        }
      }
      
      return res.status(201).json({ created });
    } catch (err: any) {
      logger.error("Eroare la adăugarea comentariului:", err);
      return res
        .status(500)
        .json({ error: "Eroare la adăugarea comentariului." });
    }
  }
);

router.delete(
  "/delete/:commentId",
  authMiddleware,
  deleteCommentValidator,
  async (req: any, res: any) => {
    try {
      const userId = (req as any).user?.id;
      const { commentId } = req.params;

      const comment = await Comment.findByPk(commentId);
      if (!comment)
        return res.status(404).json({ error: "Comentariul nu există." });

      const taskId = (comment as any).taskId;
      const access = await getTaskAccess(taskId, userId);
      if (!access.ok)
        return res.status(access.status).json({ error: access.error });

      const isAuthor = String((comment as any).authorId) === String(userId);

      const role = access.membership;
      const isPrivileged =
        role &&
        ["OWNER_TASK", "ADMIN", "MANAGER", "OWNER_PRJ"].includes(
          String(role).toUpperCase()
        );

      console.log({ isAuthor, isPrivileged, role });

      if (!isAuthor && !isPrivileged) {
        return res.status(403).json({
          error: "Nu aveți permisiunea să ștergeți acest comentariu.",
        });
      }
      // comentariul poate fi sters de catre owner-ul task-ului, owner-ul proiectului, un admin sau un manager in proiect sau de autorul comentariului

      await comment.destroy();
      return res.json({ message: "Comentariu șters." });
    } catch (err: any) {
      logger.error("Eroare la ștergere comentariu:", err);
      return res.status(500).json({ error: "Eroare la ștergere comentariu." });
    }
  }
);

export default router;
