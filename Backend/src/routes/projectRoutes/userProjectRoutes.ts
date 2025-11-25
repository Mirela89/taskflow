/* eslint-disable @typescript-eslint/no-explicit-any */
import express from "express";
import { Project } from "../../models/projects.model";
import { ProjectMembership } from "../../models/projectMemberships.model";
import authMiddleware from "../../middleware/authMiddleware";
const router = express.Router();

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

export default router;