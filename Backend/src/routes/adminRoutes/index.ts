import express from "express";
import manageUserRoutes from "./manageUserRoutes";
import manageProjects from "./manageProjects";

const router = express.Router();

router.use("/", manageUserRoutes);
router.use("/", manageProjects);

export default router;