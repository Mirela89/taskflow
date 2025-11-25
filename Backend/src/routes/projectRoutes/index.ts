import express from "express";
import projectRoutes from "./projectRoutes";
import userProjectRoutes from "./userProjectRoutes";
import manageMembers from "./manageMembers";

const router = express.Router();

router.use("/", manageMembers);
router.use("/", userProjectRoutes);
router.use("/", projectRoutes);

export default router;