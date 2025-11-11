/* eslint-disable @typescript-eslint/no-explicit-any */
import express from "express";
import { sequelize } from "./config/database";
const modulePrefix = "[Server/Main]";
import userRoutes from "./routes/userRoutes";
import authRoutes from "./routes/authRoutes";
import projectRoutes from "./routes/projectRoutes";
import dotenv from "dotenv";
dotenv.config();

const app = express();

app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true, limit: '20mb' }));

app.use("/api/user", userRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/project", projectRoutes);

const serverPort = process.env.APP_PORT || 3000;

async function syncModels() {
  try {
    await sequelize.sync();

  } catch (error:any) {
    console.error(`${modulePrefix} Error syncing models:`, error);
  }
}

async function startServer() {
  try {
    await sequelize.authenticate();
    if(process.env.SYNC_DB === 'true') {
        await syncModels();
    }
    app.listen(serverPort, () => {
      console.log(`${modulePrefix} Started successfully on port: ${serverPort}`);
    });
  } catch (error:any) {
    console.error(`${modulePrefix} Error starting:`, error);
  }
}

startServer();