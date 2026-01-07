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
  BelongsTo,
} from "@sequelize/core/decorators-legacy";
import { User } from "./users.model";

@Table({ tableName: "comments" })
export class Comment extends Model<
  InferAttributes<Comment>,
  InferCreationAttributes<Comment>
> {
  // commentId BIGINT PK AUTOINCREMENT
  @Attribute(DataTypes.BIGINT)
  @PrimaryKey
  @AutoIncrement
  declare id: CreationOptional<number>;

  // taskId BIGINT
  @Attribute(DataTypes.BIGINT)
  @NotNull
  declare taskId: number;

  // authorId BIGINT
  @Attribute(DataTypes.BIGINT)
  @NotNull
  declare authorId: number;

  // body TEXT
  @Attribute(DataTypes.TEXT)
  @NotNull
  declare body: string;

  declare createdAt: CreationOptional<Date>;

  declare updatedAt: CreationOptional<Date>;

  @BelongsTo(() => User, { foreignKey: "authorId", inverse: {type: "hasMany", as: "userComments"} })
  declare author?: NonAttribute<User>;
}
