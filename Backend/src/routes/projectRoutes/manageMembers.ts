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

    // MODIFICARE: Se extrage 'newUserEmail' în loc de 'newUserId'
    const { projectId, newUserEmail, newUserRole } = matchedData(req, {
      locations: ["body"],
    }) as {
      projectId: number;
      newUserEmail: string; // Tipul a fost schimbat în string
      newUserRole?: "member" | "manager";
    };

    try {
      // 1) Verifică dacă proiectul există (Rămâne neschimbat)
      const project = await Project.findByPk(Number(projectId));

      if (!project) {
        return res.status(404).json({ error: "Proiectul nu există." });
      }

      // 2) Verifică permisiunile (Rămâne neschimbat)
      const isProjectCreator = Number(project.createdBy) === loggedInUserId;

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

      // 3. MODIFICARE: Caută utilizatorul după email
      const userToAdd = await User.findOne({
        where: { email: newUserEmail },
      });

      if (!userToAdd) {
        // Schimbare mesaj pentru a reflecta că utilizatorul nu a fost găsit după email
        return res
          .status(400)
          .json({ error: "Nu a fost găsit niciun utilizator cu acest email." });
      }

      // Se extrage ID-ul utilizatorului găsit (crucial)
      const newUserId = Number(userToAdd.id);

      // 4. Verifică dacă utilizatorul este deja membru al proiectului (Folosește ID-ul găsit)

      if (newUserId === loggedInUserId && isProjectCreator) {
        // Verificarea de autocreare este menținută, deși este mai mult un caz edge
        return res.status(400).json({
          error: "Creatorul proiectului este deja asociat cu acest proiect.",
        });
      }

      const existingMembership = await ProjectMembership.findOne({
        where: {
          projectId,
          userId: newUserId, // Folosește ID-ul găsit
        },
      });

      if (existingMembership) {
        return res
          .status(400)
          .json({ error: "Utilizatorul este deja membru al proiectului." });
      }

      // 5. Creează membership-ul în proiect (Folosește ID-ul găsit)
      await ProjectMembership.create({
        projectId: projectId,
        userId: newUserId, // Folosește ID-ul găsit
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