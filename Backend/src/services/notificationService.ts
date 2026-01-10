// services/notificationService.ts
import logger from "../logger/loggerConfig";
import { Notification } from "../models/notifications.model";
import { User } from "../models/users.model";
import { sendNotification } from "../nodemailer/nodemailerSender";
import { NotificationType } from "../types/NotificationType";

export class NotificationService {
  static async notify(
    userId: number,
    message: string,
    type: NotificationType
  ) {
    try {
      if (!userId) return;

      const user = await User.findByPk(userId);
      if (!user) {
        logger.warn(
          `[NotificationService] Utilizator cu ID ${userId} nu a fost găsit. Notificarea nu va fi trimisă.`
        );
        return;
      }

      await Notification.create({
        userId: user.id,
        message: message,
        notificationType: type,
        isRead: false,
        readAt: null,
      });

      logger.info(
        `[NotificationService] Notificare adaugată pentru user ${userId}`
      );

      // Trimitere mail (nu blocheaza adaugarea notificarii daca trimiterea esueaza)
      try {
        const userEmail = user.email;
        await sendNotification(userEmail, message, type);
        logger.info(
          `[NotificationService] Email de notificare trimis către ${userEmail}`
        );
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } catch (emailError: any) {
        logger.error(
          `[NotificationService] Eroare trimitere email notificare către User ${userId}:`,
          emailError
        );
      }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error : any) {
      logger.error("Eroare în NotificationService:", error);
    }
  }
}
