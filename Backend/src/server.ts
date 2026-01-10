/* eslint-disable @typescript-eslint/no-explicit-any */
import express from "express";
import { sequelize } from "./config/database";
const modulePrefix = "[Server/Main]";
import cors from "cors";
import userRoutes from "./routes/userRoutes";
import authRoutes from "./routes/authRoutes";
import projectRoutes from "./routes/projectRoutes";
import taskRoutes from "./routes/taskRoutes";
import cookieParser from "cookie-parser";
import favoriteRoutes from "./routes/favoriteRoutes";
import adminRoutes from "./routes/adminRoutes";
import sprintRoutes from "./routes/sprintRoutes";
import "./routes/notificationRoutes";
import notificationRoutes from "./routes/notificationRoutes";
import "./cron/projectReportsJob";

export const app = express();

const whitelistedDomains = ["http://localhost:3001"];

const corsOptions = {
  origin: (
    origin: any,
    callback: (err: Error | null, allow: boolean) => void
  ) => {
    if (!origin) {
      return callback(null, true);
    }
    if (whitelistedDomains.includes(origin)) {
      return callback(null, true);
    }

    return callback(
      new Error(
        `Politică CORS: originea ${origin} nu este permisă să acceseze această resursă.`
      ),
      false
    );
  },

  methods: ["GET", "POST", "DELETE", "PUT", "PATCH", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  exposedHeaders: ["Content-Disposition"],
  credentials: true,
};

app.use(cors(corsOptions));
app.use(cookieParser());

app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true, limit: '20mb' }));

app.use("/api/user", userRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/project", projectRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/tasks/favorites", favoriteRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/sprints", sprintRoutes);
app.use("/api/notifications", notificationRoutes);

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
      console.log(`${modulePrefix} Syncing database models...`);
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