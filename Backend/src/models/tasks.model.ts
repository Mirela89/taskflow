import {
  DataTypes,
  Model,
  InferAttributes,
  InferCreationAttributes,
  CreationOptional,
  NonAttribute,
} from "@sequelize/core";
import {
  Attribute,
  PrimaryKey,
  AutoIncrement,
  NotNull,
  Table,
  Default,
  HasMany,
  AllowNull,
} from "@sequelize/core/decorators-legacy";
import { FavoriteItem } from "./favorites.model";
import { Comment } from "./comments.model";

@Table({ tableName: "tasks" })
export class Task extends Model<
  InferAttributes<Task>,
  InferCreationAttributes<Task>
> {
  // taskId BIGINT PK AUTOINCREMENT
  @Attribute(DataTypes.BIGINT)
  @PrimaryKey
  @AutoIncrement
  declare id: CreationOptional<number>;

  // projectId BIGINT
  @Attribute(DataTypes.BIGINT)
  @NotNull
  declare projectId: number;

  // sprintId BIGINT
  @Attribute(DataTypes.BIGINT)
  @AllowNull
  declare sprintId: CreationOptional<number | null>;

  // title TEXT
  @Attribute(DataTypes.TEXT)
  @NotNull
  declare title: string;

  // description TEXT
  @Attribute(DataTypes.TEXT)
  @NotNull
  declare description: string;

  // status ENUM
  @Attribute(
    DataTypes.ENUM(
      "not_started",
      "in_progress",
      "stuck",
      "in_testing",
      "completed"
    )
  )
  @NotNull
  @Default("not_started")
  declare status:
    | "not_started"
    | "in_progress"
    | "stuck"
    | "in_testing"
    | "completed";

  // priority ENUM
  @Attribute(DataTypes.ENUM("low", "medium", "high"))
  @AllowNull
  declare priority: CreationOptional<"low" | "medium" | "high" | null>;

  // dueDate DATE
  @Attribute(DataTypes.DATE)
  @AllowNull
  declare dueDate: CreationOptional<Date | null>;

  // storyPointEstimate BIGINT
  @Attribute({type: DataTypes.BIGINT, validate: { min: 1, max: 999 }})
  @AllowNull
  declare storyPointEstimate: CreationOptional<number | null>;

  //createdBy BIGINT ref to USERS
  @Attribute(DataTypes.BIGINT)
  @NotNull
  declare createdBy: number;

  // updatedBy BIGINT
  @Attribute(DataTypes.BIGINT)
  @AllowNull
  declare updatedBy: CreationOptional<number | null>;

  // assignedTo BIGINT
  @Attribute(DataTypes.BIGINT)
  @AllowNull
  declare assignedTo: CreationOptional<number | null>;

  // assignedBy BIGINT
  @Attribute(DataTypes.BIGINT)
  @AllowNull
  declare assignedBy: CreationOptional<number | null>;

  declare createdAt: CreationOptional<Date>;

  declare updatedAt: CreationOptional<Date>;

  // Associations
  @HasMany(() => FavoriteItem, { foreignKey: "taskId" })
  declare favoriteItems?: NonAttribute<FavoriteItem[]>;

  @HasMany(() => Comment, { foreignKey: "taskId" })
  declare taskComments?: NonAttribute<Comment[]>;
}
