/* eslint-disable @typescript-eslint/no-explicit-any */
import express from "express";
import authMiddleware from "../../middleware/authMiddleware";
import { FavoriteItem } from "../../models/favorites.model";

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const modulePrefix = "[FavoriteTaskRoutes]";

const router = express.Router();

// Adaugă la favorite
// lipseste validatorul
router.post("/add", authMiddleware, async (req: any, res: any) => {
  const userId = req.user.id;
  const { taskId } = req.body;

  if (!taskId) return res.status(400).json({ error: "Lipseste taskId." });

  try {
    const existing = await FavoriteItem.findOne({ where: { userId, taskId } });
    if (existing) return res.status(200).json({ message: "Deja favorit." });

    await FavoriteItem.create({ userId, taskId });
    res.status(201).json({ message: "Adăugat la favorite." });
  } catch (error: any) {
    console.error("Eroare add favorite:", error);
    res.status(500).json({ error: "Eroare server" });
  }
});

// Șterge de la favorite
router.delete("/:taskId", authMiddleware, async (req: any, res: any) => {
  const userId = req.user.id;
  const { taskId } = req.params;

  try {
    await FavoriteItem.destroy({ where: { userId, taskId } });
    res.status(200).json({ message: "Șters de la favorite." });
  } catch (error: any) {
    console.error("Eroare remove favorite:", error);
    res.status(500).json({ error: "Eroare server" });
  }
});

export default router;