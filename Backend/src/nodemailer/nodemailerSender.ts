import logger from "../logger/loggerConfig";
import { NotificationType } from "../types/NotificationType";
import transporter from "./nodemailerConfig";

const modulePrefix = "[EmailSender]";

function getEmailSubject(type: NotificationType): string {
  const subjects: Record<NotificationType, string> = {
    task_assigned: "TaskFlow: Ai primit un task nou",
    task_status_change: "TaskFlow: Statusul unui task s-a schimbat",
    task_updated: "TaskFlow: Un task a fost actualizat",
    new_comment: "TaskFlow: Comentariu nou pe un task",
  };

  return subjects[type];
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function sendConfirmationEmail(
  userEmail: string,
  confirmationToken: string
): Promise<void> {
  const {
    EMAIL,
    APP_HOST = "localhost",
    APP_FRONTEND_PORT = "3001",
  } = process.env as {
    EMAIL: string;
    APP_FRONTEND_PORT: string;
    APP_HOST?: string;
  };

  const confirmationLink = `http://${APP_HOST}:${APP_FRONTEND_PORT}/confirm/${confirmationToken}`;

  try {
    await transporter.sendMail({
      from: EMAIL,
      to: userEmail,
      subject: "Bine ai venit! Confirmă-ți contul",
      text: `Salut! Mulțumim că te-ai înregistrat. Pentru a activa contul tău, te rugăm să accesezi link-ul de mai jos:\n\n${confirmationLink}`,
      html: `
        <p>Salut!</p>
        <p>Mulțumim că te-ai înregistrat pe platformă. Pentru a finaliza înregistrarea și a începe să o folosești, te rugăm să apeși pe butonul de mai jos:</p>
        <p><a href="${confirmationLink}" style="display:inline-block;padding:10px 20px;background-color:#28a745;color:#fff;text-decoration:none;border-radius:4px;">
          Confirmă contul
        </a></p>
        <p>Dacă nu ai cerut această confirmare, poți ignora acest mesaj.</p>
      `,
    });

    logger.info(`${modulePrefix} Mail de confirmare trimis către ${userEmail}`);
  } catch (error) {
    logger.error(
      `${modulePrefix} Eroare trimitere mail de confirmare către ${userEmail}:`,
      error
    );
    throw new Error(`Eroare trimitere mail de confirmare.`);
  }
}

export async function sendNotification(
  userEmail: string,
   message: string, type: NotificationType
): Promise<void> {
  const {
    EMAIL,
  } = process.env as {
    EMAIL: string;
  };

  try {
    const subject = getEmailSubject(type);
    await transporter.sendMail({
      from: EMAIL,
      to: userEmail,
      subject,
      text: message,
      html: `
        <div style="font-family: Arial, sans-serif; line-height: 1.5;">
          <pre style="white-space: pre-wrap; margin: 0;">${escapeHtml(message)}</pre>
        </div>
      `,
    });

    logger.info(`${modulePrefix} Mail de notificare trimis către ${userEmail}`);
  } catch (error) {
    logger.error(
      `${modulePrefix} Eroare trimitere mail de notificare către ${userEmail}:`,
      error
    );
    throw new Error(`Eroare trimitere mail de notificare.`);
  }
}

export async function sendWeeklyReport(
  userEmail: string,
  managerName: string,
  htmlContent: string
): Promise<void> {
  const { EMAIL } = process.env as { EMAIL: string };

  try {
    await transporter.sendMail({
      from: EMAIL,
      to: userEmail,
      subject: `📊 TaskFlow: Raport Săptămânal - Manager ${managerName}`,
      html: htmlContent, 
    });

    logger.info(`${modulePrefix} Raport săptămânal trimis către ${userEmail}`);
  } catch (error) {
    logger.error(`${modulePrefix} Eroare trimitere raport către ${userEmail}:`, error);
    throw new Error(`Eroare trimitere raport săptămânal.`);
  }
}