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
import { Task } from "./tasks.model";

@Table({ tableName: "sprints" })
export class Sprint extends Model<
  InferAttributes<Sprint>,
  InferCreationAttributes<Sprint>
> {
  // sprintId BIGINT PK AUTOINCREMENT
  @Attribute(DataTypes.BIGINT)
  @PrimaryKey
  @AutoIncrement
  declare id: CreationOptional<number>;

  // projectId BIGINT
  @Attribute(DataTypes.BIGINT)
  @NotNull
  declare projectId: number;

  // createdBy BIGINT
  @Attribute(DataTypes.BIGINT)
  @NotNull
  declare createdBy: number;

  // name BIGINT
  @Attribute(DataTypes.STRING)
  @NotNull
  declare name: string;

  // description BIGINT
  @Attribute(DataTypes.STRING)
  @NotNull
  declare description: string;

  // startDate DATE
  @Attribute(DataTypes.DATE)
  @NotNull
  declare startDate: Date;

  // endDate DATE
  @Attribute(DataTypes.DATE)
  @NotNull
  declare endDate: Date;

  declare createdAt: CreationOptional<Date>;

  declare updatedAt: CreationOptional<Date>;

  // Associations

  @HasMany (() => Task, {foreignKey: "sprintId"})
  declare sprintTasks?: NonAttribute<Task[]>;
}
