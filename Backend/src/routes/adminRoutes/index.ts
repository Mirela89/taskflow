import express from "express";
import manageUserRoutes from "./manageUserRoutes";

const router = express.Router();

router.use("/user", manageUserRoutes);

export default router;