import express from "express";
import sprintRoutes from "./sprintRoutes";

const router = express.Router();

router.use("/", sprintRoutes);

export default router;