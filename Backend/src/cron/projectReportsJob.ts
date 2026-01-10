import cron from "node-cron";
import { Task } from "../models/tasks.model";
import { Project } from "../models/projects.model";
import { ProjectMembership } from "../models/projectMemberships.model";
import { User } from "../models/users.model";
import { Op } from "@sequelize/core";
import logger from "../logger/loggerConfig";
import { sendWeeklyReport } from "../nodemailer/nodemailerSender";

cron.schedule("* * * * *", async () => {
  logger.info("[Cron] Pornire generare rapoarte...");

  try {
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

    const projectManagers = await ProjectMembership.findAll({
      where: { userRoleInProject: "manager" },
    });

    console.log("Project Managers:", projectManagers);

    for (const manager of projectManagers) {
      const userData = await User.findByPk(manager.userId, {attributes: ["firstName", "email"]});
      console.log("Manager Data:", userData);
      if (!userData) continue;

      let projectsHtml = "";

        const completed = await Task.count({
          where: {
            projectId: manager.projectId,
            status: "completed",
            updatedAt: { [Op.gte]: oneWeekAgo },
          },
        });
        const stuck = await Task.count({
          where: { projectId: manager.projectId, status: "stuck" },
        });
        const ghostTasks = await Task.findAll({
          where: {
            projectId: manager.projectId,
            status: { [Op.notIn]: ["completed", "not_started"] },
            updatedAt: { [Op.lt]: oneWeekAgo },
          },
          limit: 3,
        });

        const projectData = await Project.findByPk(manager.projectId);
        if (!projectData) continue;

        projectsHtml += `
          <div style="border: 1px solid #ddd; padding: 15px; margin-bottom: 20px; border-radius: 10px; background-color: #fcfcfc;">
            <h3 style="color: #2c3e50; border-bottom: 2px solid #3498db; display: inline-block;">📁 Proiect: ${
              projectData.name
            }</h3>
            <p>✅ <b>${completed}</b> task-uri finalizate săptămâna trecută.</p>
            <p>⚠️ <b>${stuck}</b> task-uri sunt în prezent blocate (Stuck).</p>
            ${
              ghostTasks.length > 0
                ? `
              <p style="color: #e67e22;"><b>👻 Task-uri fără activitate:</b></p>
              <ul style="color: #7f8c8d;">
                ${ghostTasks.map((t) => `<li>${t.title}</li>`).join("")}
              </ul>
            `
                : `<p style="color: #27ae60;">✨ Proiectul se mișcă bine!</p>`
            }
          </div>
        `;

      if (projectsHtml) {
        const finalHtml = `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto;">
            <h1 style="text-align: center; color: #3498db;">Raport Săptămânal de Activitate</h1>
            <p>Bună, ${userData.firstName},</p>
            <p>Iată ce s-a întâmplat în proiectul ${projectData.name} pe care îl gestionezi:</p>
            ${projectsHtml}
            <hr />
            <p style="font-size: 11px; color: #95a5a6; text-align: center;">Trimis automat de TaskFlow. Te rugăm să nu răspunzi la acest email.</p>
          </div>
        `;

        const subject = `[TaskFlow] - Raport săptămânal de activitate în proiectul ${projectData.name}`;

        await sendWeeklyReport(userData.email, finalHtml, subject);
      }
    }
  } catch (error) {
    logger.error("[Cron Error]", error);
  }
});
