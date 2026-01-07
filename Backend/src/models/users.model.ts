import {
  DataTypes,
  Model,
  InferAttributes,
  InferCreationAttributes,
  CreationOptional,
  NonAttribute,
  sql,
} from "@sequelize/core";
import {
  Attribute,
  PrimaryKey,
  AutoIncrement,
  NotNull,
  HasMany,
  BelongsToMany,
  Table,
  Default,
  Unique,
} from "@sequelize/core/decorators-legacy";

import { Comment } from "./comments.model";
import { FavoriteItem } from "./favorites.model";
import { Task } from "./tasks.model";
import { Notification } from "./notifications.model";
import { Project } from "./projects.model";
import { Sprint } from "./sprints.model";
import { ProjectMembership } from "./projectMemberships.model";

@Table({ tableName: "users" })
export class User extends Model<
  InferAttributes<User>,
  InferCreationAttributes<User>
> {
  // userId BIGINT PK AUTOINCREMENT
  @Attribute(DataTypes.BIGINT)
  @PrimaryKey
  @AutoIncrement
  declare id: CreationOptional<number>;

  // email TEXT
  @Attribute(DataTypes.TEXT)
  @NotNull
  @Unique
  declare email: string;

  // confirmationToken TEXT
  @Attribute(DataTypes.UUID)
  @NotNull
  @Default(sql.uuidV4)
  declare confirmationToken: string;

  // isConfirmed TEXT
  @Attribute(DataTypes.BOOLEAN)
  @NotNull
  @Default(false)
  declare isConfirmed: boolean;

  // passwordHash TEXT
  @Attribute(DataTypes.TEXT)
  @NotNull
  declare passwordHash: string;

  // firstName TEXT
  @Attribute(DataTypes.TEXT)
  @NotNull
  declare firstName: string;

  // lastName TEXT
  @Attribute(DataTypes.TEXT)
  @NotNull
  declare lastName: string;

  // userRole ENUM
  @Attribute(DataTypes.ENUM("admin", "manager", "user"))
  @NotNull
  @Default("user")
  declare userRole: "admin" | "manager" | "user";

  // isActive BOOLEAN
  @Attribute(DataTypes.BOOLEAN)
  @NotNull
  @Default(true)
  declare isActive: boolean;

  declare createdAt: CreationOptional<Date>;

  declare updatedAt: CreationOptional<Date>;

  // Associations
  @HasMany(() => Comment, { foreignKey: "authorId", inverse: {as: "author"} })
  declare userComments?: NonAttribute<Comment[]>;

  @HasMany(() => FavoriteItem, { foreignKey: "userId" })
  declare favoriteTasks?: NonAttribute<FavoriteItem[]>;

  @HasMany(() => Task, { foreignKey: "createdBy", inverse: "taskCreator" })
  declare createdTasks?: NonAttribute<Task[]>;

  @HasMany(() => Task, { foreignKey: "updatedBy", inverse: "taskUpdater" })
  declare updatedTasks?: NonAttribute<Task[]>;

  @HasMany(() => Notification, { foreignKey: "userId" })
  declare userNotifications?: NonAttribute<Notification[]>;

  @HasMany(() => Project, { foreignKey: "createdBy" })
  declare createdProjects?: NonAttribute<Project[]>;

  @HasMany(() => Sprint, { foreignKey: "createdBy" })
  declare createdSprints?: NonAttribute<Sprint[]>;

  @HasMany(() => Task, { foreignKey: "assignedTo", inverse: "taskAssignee" })
  declare tasksAssignedToUser?: NonAttribute<Task[]>;

  @HasMany(() => Task, { foreignKey: "assignedBy", inverse: "taskAssigner" })
  declare tasksAssignedByUser?: NonAttribute<Task[]>;

  @BelongsToMany(() => Project, {
    through: () => ProjectMembership,
    foreignKey: "userId",
    otherKey: "projectId",
  })
  declare userProjects?: NonAttribute<Project[]>;
}
