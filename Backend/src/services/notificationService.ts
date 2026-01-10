// services/notificationService.ts
import { Notification } from "../models/notifications.model";

export class NotificationService {
  
  static async notify(userId: number, message: string, type: "task_assigned" | "task_status_change" | "task_updated" | "new_comment") {
    try {
      // Validare simplă: nu trimitem notificare dacă nu avem cui
      if (!userId) return;

      await Notification.create({
        userId: userId,
        message: message,
        notificationType: type,
        isRead: false,
        readAt: null, 
      });
      
      console.log(`[NotificationService] Notificare trimisă către User ${userId}`);
    } catch (error) {
      
      console.error("Eroare în NotificationService:", error);
    }
  }
}