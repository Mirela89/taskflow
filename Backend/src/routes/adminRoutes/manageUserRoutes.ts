/* eslint-disable @typescript-eslint/no-explicit-any */
import express from "express";
import authMiddleware from "../../middleware/authMiddleware";
import { User } from "../../models/users.model";

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const modulePrefix = "[AdminManageUserRoutes]";

const router = express.Router();

router.patch(
  "/:userId/deactivate",
  authMiddleware,
  async (req: any, res: any) => {
    const { userId } = req.params;
    const adminId = req.user.id;

    try {
      // Verifică dacă utilizatorul este administrator
      const admin = await User.findByPk(adminId);
      if (!admin || admin.userRole !== "admin") {
        return res.status(403).json({ error: "Doar administratorii pot dezactiva utilizatori." });
      }

      // Dezactivează utilizatorul
      const user = await User.findByPk(userId);
      if (!user) {
        return res.status(404).json({ error: "Utilizatorul nu există." });
      }

      user.isActive = false;
      await user.save();

      res.status(200).json({ message: "Utilizatorul a fost dezactivat." });
    } catch (error: any) {
      console.error("Eroare la dezactivarea utilizatorului:", error);
      res.status(500).json({ error: "Eroare server" });
    }
  }
);

router.delete(
  "/:userId/delete",
  authMiddleware,
  async (req: any, res: any) => {
    const { userId } = req.params;
    const adminId = req.user.id;

    try {
      // Verifică dacă utilizatorul este administrator
      const admin = await User.findByPk(adminId);
      if (!admin || admin.userRole !== "admin") {
        return res.status(403).json({ error: "Doar administratorii pot șterge utilizatori." });
      }

      // Șterge utilizatorul
      const user = await User.findByPk(userId);
      if (!user) {
        return res.status(404).json({ error: "Utilizatorul nu există." });
      }

      await user.destroy();

      res.status(200).json({ message: "Utilizatorul a fost șters." });
    } catch (error: any) {
      console.error("Eroare la ștergerea utilizatorului:", error);
      res.status(500).json({ error: "Eroare server" });
    }
  }
);

export default router;