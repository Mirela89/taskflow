import { Sequelize } from "@sequelize/core";
import { PostgresDialect } from '@sequelize/postgres';
import dotenv from "dotenv";
import { User } from "../models/users.model";
import { Comment } from "../models/comments.model";
import { Task } from "../models/tasks.model";
import { FavoriteItem } from "../models/favorites.model";
import { Sprint } from "../models/sprints.model";
import { Project } from "../models/projects.model";
import { Notification } from "../models/notifications.model";
import { ProjectMembership } from "../models/projectMemberships.model";
dotenv.config();

export const sequelize = new Sequelize({
  dialect: PostgresDialect,
  database: process.env.PG_DB,
  user: process.env.PG_USER,
  password: process.env.PG_PASS,
  host: 'localhost',
  port: 5432,
  models: [User, Comment, Task, FavoriteItem, Sprint, Project, Notification, ProjectMembership],
});