/* eslint-disable @typescript-eslint/no-explicit-any */
import express from "express";
import { Project } from "../../models/projects.model";
import { User } from "../../models/users.model";
import authMiddleware from "../../middleware/authMiddleware";
import { matchedData, validationResult } from "express-validator";
import { ProjectMembership } from "../../models/projectMemberships.model";
import { addMemberToProjectValidator } from "../validators/projectValidators";

const router = express.Router();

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

export default router;