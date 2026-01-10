import express from "express";
import authMiddleware from "../../middleware/authMiddleware";
import { Notification } from "../../models/notifications.model";

const router = express.Router();


router.get("/", authMiddleware, async (req: any, res: any) => {
  try {
    const userId = req.user.id;
    const notifications = await Notification.findAll({
      where: { userId: userId },
      order: [["createdAt", "DESC"]], // Cele mai noi primele
    });

    return res.status(200).json(notifications);
  } catch (error) {
    return res.status(500).json({ error: "Eroare la preluarea notificărilor." });
  }
});


router.patch("/:id/read", authMiddleware, async (req: any, res: any) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const notification = await Notification.findOne({
      where: { id, userId } // Siguranță: să fie notificarea lui
    });

    if (!notification) {
      return res.status(404).json({ error: "Notificarea nu a fost găsită." });
    }

    await notification.update({ 
      isRead: true, 
      readAt: new Date() 
    });

    return res.status(200).json({ message: "Notificare marcată ca citită." });
  } catch (error) {
    return res.status(500).json({ error: "Eroare la actualizarea notificării." });
  }
});

// 4. Marchează toate notificările ca citite
router.patch("/read-all", authMiddleware, async (req: any, res: any) => {
  try {
    const userId = req.user.id;

    await Notification.update(
      {
        isRead: true,
        readAt: new Date(),
      },
      {
        where: {
          userId,
          isRead: false,
        },
      }
    );

    return res.status(200).json({
      message: "Toate notificările au fost marcate ca citite.",
    });
  } catch (error) {
    return res.status(500).json({
      error: "Eroare la marcarea notificărilor.",
    });
  }
});

// 6. Număr notificări necitite
router.get("/unread/count", authMiddleware, async (req: any, res: any) => {
  try {
    const userId = req.user.id;

    const count = await Notification.count({
      where: {
        userId,
        isRead: false,
      },
    });

    return res.status(200).json({ count });
  } catch (error) {
    return res.status(500).json({
      error: "Eroare la numărarea notificărilor.",
    });
  }
});


router.delete("/:id", authMiddleware, async (req: any, res: any) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const notification = await Notification.findOne({
      where: { id, userId },
    });

    if (!notification) {
      return res.status(404).json({
        error: "Notificarea nu a fost găsită.",
      });
    }

    await notification.destroy();

    return res.status(200).json({
      message: "Notificarea a fost ștearsă.",
    });
  } catch (error) {
    return res.status(500).json({
      error: "Eroare la ștergerea notificării.",
    });
  }
});

export default router;