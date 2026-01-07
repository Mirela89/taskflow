import express from "express";
import taskRoutes from "./taskRoutes";
import commentRoutes from "./commentRoutes";

const router = express.Router();

router.use("/", taskRoutes);
router.use("/comments", commentRoutes);

export default router;