/* eslint-disable @typescript-eslint/no-explicit-any */
import express from "express";
import authMiddleware from "../../middleware/authMiddleware";
import { User } from "../../models/users.model";
import { Project } from "../../models/projects.model";
import { getAllProjectsValidator } from "../validators/adminValidators";
import { matchedData, validationResult } from "express-validator";

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const modulePrefix = "[AdminManageProjectRoutes]";

const router = express.Router();

router.get(
  "/all-projects",
  authMiddleware,
  getAllProjectsValidator,
  async (req: any, res: any) => {
    const adminId = req.user.id;

    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      page = 1,
      limit = 16,
      creatorEmail,
    } = matchedData(req, { locations: ["query"] }) as {
      page?: number;
      limit?: number;
      creatorEmail?: string;
    };

    try {
      // 1) verificare dacă userul este admin
      const admin = await User.findByPk(adminId);
      if (!admin || admin.userRole !== "admin") {
        return res
          .status(403)
          .json({ error: "Doar administratorii pot accesa toate proiectele." });
      }

      // 2) filtru pentru proiecte
      const projectWhere: any = {};

      if (creatorEmail) {
        const creator = await User.findOne({ where: { email: creatorEmail } });

        if (!creator) {
          // nu există utilizator cu acest email -> întoarcem listă goală
          return res.status(200).json({
            projects: [],
            pagination: {
              totalProjects: 0,
              totalPages: 0,
              currentPage: page,
              pageSize: limit,
            },
          });
        }

        projectWhere.createdBy = creator.id;
      }

      const offset = (page - 1) * limit;

      // 3) proiectele cu paginare
      const { count: totalProjects, rows: projects } =
        await Project.findAndCountAll({
          where: projectWhere,
          offset,
          limit,
          order: [["createdAt", "DESC"]],
        });

      // 4) asociere creatori cu proiect pentru afisare
      const creatorIds = Array.from(
        new Set(
          projects
            .map((p) => p.createdBy)
            .filter((id) => id !== null && id !== undefined)
        )
      );

      let creatorsMap = new Map<string, User>();

      if (creatorIds.length > 0) {
        const creators = await User.findAll({
          where: { id: creatorIds },
          attributes: ["id", "email"],
        });

        creatorsMap = new Map(
          creators.map((c: any) => [String(c.id), c])
        );
      }

      // 5) construire obiect raspuns
      const projectsFormatted = projects.map((project) => {
        const p: any = project.toJSON();
        const creator = creatorsMap.get(String(p.createdBy));

        return {
          ...p,
          creatorEmail: creator?.email ?? null,
        };
      });

      const totalPages = Math.ceil(totalProjects / limit);

      return res.status(200).json({
        projects: projectsFormatted,
        pagination: {
          totalProjects,
          totalPages,
          currentPage: page,
          pageSize: limit,
        },
      });
    } catch (error: any) {
      console.error("Eroare la preluarea proiectelor:", error);
      return res.status(500).json({ error: "Eroare server" });
    }
  }
);


export default router;