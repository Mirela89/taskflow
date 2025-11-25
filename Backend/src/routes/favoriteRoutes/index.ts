import express from "express";
import favoriteRoutes from "./favoriteRoutes";

const router = express.Router();

router.use("/", favoriteRoutes);

export default router;