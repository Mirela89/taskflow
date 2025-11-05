import {
  DataTypes,
  Model,
  InferAttributes,
  InferCreationAttributes,
  CreationOptional,
} from "@sequelize/core";
import {
  Attribute,
  PrimaryKey,
  Table,
} from "@sequelize/core/decorators-legacy";

@Table({ tableName: "favorites", updatedAt: false })
export class FavoriteItem extends Model<
  InferAttributes<FavoriteItem>,
  InferCreationAttributes<FavoriteItem>
> {
  // userId BIGINT PK
  @Attribute(DataTypes.BIGINT)
  @PrimaryKey
  declare userId: number;

  // taskId BIGINT PK
  @Attribute(DataTypes.BIGINT)
  @PrimaryKey
  declare taskId: number;

  declare createdAt: CreationOptional<Date>;

  declare updatedAt: CreationOptional<Date>;
}
