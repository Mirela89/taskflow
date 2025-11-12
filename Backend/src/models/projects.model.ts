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
  HasMany,
  BelongsToMany,
} from "@sequelize/core/decorators-legacy";
import { Sprint } from "./sprints.model";
import { User } from "./users.model";
import { ProjectMembership } from "./projectMemberships.model";

@Table({ tableName: "projects" })
export class Project extends Model<
  InferAttributes<Project>,
  InferCreationAttributes<Project>
> {
  // projectId BIGINT PK AUTOINCREMENT
  @Attribute(DataTypes.BIGINT)
  @PrimaryKey
  @AutoIncrement
  declare id: CreationOptional<number>;

  // name BIGINT
  @Attribute(DataTypes.STRING)
  @NotNull
  declare name: string;

  // description BIGINT
  @Attribute(DataTypes.STRING)
  @NotNull
  declare description: string;

  // dueDate DATE
  @Attribute(DataTypes.DATE)
  declare dueDate: CreationOptional<Date | null>;

  // priority ENUM
  @Attribute(DataTypes.ENUM("low", "medium", "high"))
  declare priority: CreationOptional<"low" | "medium" | "high" | null>;

  // createdBy BIGINT
  @Attribute(DataTypes.BIGINT)
  @NotNull
  declare createdBy: number;

  declare createdAt: CreationOptional<Date>;

  declare updatedAt: CreationOptional<Date>;

  // Associations

  @HasMany(() => Sprint, { foreignKey: "projectId" })
  declare projectSprints?: NonAttribute<Sprint[]>;

  @BelongsToMany(() => User, {
    through: () => ProjectMembership,
    foreignKey: "projectId",
    otherKey: "userId",
  })
  declare users?: NonAttribute<User[]>;
}
