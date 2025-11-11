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
} from "@sequelize/core/decorators-legacy";
import { Sprint } from "./sprints.model";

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
  declare dueDate: Date | null;

  // priority ENUM
  @Attribute(DataTypes.ENUM("low", "medium", "high"))
  declare priority: "low" | "medium" | "high";

  // createdBy BIGINT
  @Attribute(DataTypes.BIGINT)
  @NotNull
  declare createdBy: number;

  declare createdAt: CreationOptional<Date>;

  declare updatedAt: CreationOptional<Date>;

  // Associations

  @HasMany (() => Sprint, {foreignKey: "projectId"})
  declare projectSprints?: NonAttribute<Sprint[]>;
}
