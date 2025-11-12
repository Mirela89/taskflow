import {
  Table,
  Attribute,
  PrimaryKey,
  NotNull,
  Default,
} from "@sequelize/core/decorators-legacy";
import {
  Model,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  CreationOptional,
} from "@sequelize/core";

@Table({ tableName: "projectMemberships" })
export class ProjectMembership extends Model<
  InferAttributes<ProjectMembership>,
  InferCreationAttributes<ProjectMembership>
> {
  @PrimaryKey
  @Attribute(DataTypes.BIGINT)
  declare userId: number;

  @PrimaryKey
  @Attribute(DataTypes.BIGINT)
  declare projectId: number;

  @Attribute(DataTypes.ENUM("member", "manager", "admin"))
  @NotNull
  @Default("member")
  declare userRoleInProject: "member" | "manager" | "admin";

  declare createdAt: CreationOptional<Date>;

  declare updatedAt: CreationOptional<Date>;
}
