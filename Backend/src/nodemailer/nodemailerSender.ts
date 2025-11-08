import logger from "../logger/loggerConfig";
import transporter from "./nodemailerConfig";
import dotenv from "dotenv";

dotenv.config();

const modulePrefix = "[EmailSender]";

/**
 * Trimite link de confirmare al contului.
 *
 * @param userEmail  Adresa de email la care se trimite
 * @param confirmationToken  Token de confirmare
 */
export async function sendConfirmationEmail(
  userEmail: string,
  confirmationToken: string
): Promise<void> {
  const {
    EMAIL,
    APP_HOST = "localhost",
    APP_PORT = "3000",
  } = process.env as {
    EMAIL: string;
    APP_PORT: string;
    APP_HOST?: string;
  };

  const confirmationLink = `https://${APP_HOST}:${APP_PORT}/confirm/${confirmationToken}`;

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