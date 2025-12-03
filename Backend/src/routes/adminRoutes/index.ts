import express from "express";
import manageUserRoutes from "./manageUserRoutes";

const router = express.Router();

router.use("/", manageUserRoutes);

export default router;