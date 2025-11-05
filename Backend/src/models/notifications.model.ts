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
  AutoIncrement,
  NotNull,
  Table,
  Default,
} from "@sequelize/core/decorators-legacy";

@Table({ tableName: "notifications", updatedAt: false })
export class Notification extends Model<
  InferAttributes<Notification>,
  InferCreationAttributes<Notification>
> {
  // notificationId BIGINT PK AUTOINCREMENT
  @Attribute(DataTypes.BIGINT)
  @PrimaryKey
  @AutoIncrement
  declare id: CreationOptional<number>;

  // userId BIGINT
  @Attribute(DataTypes.BIGINT)
  @NotNull
  declare userId: number;

  // message TEXT
  @Attribute(DataTypes.TEXT)
  @NotNull
  declare message: string;

  // notificationType ENUM
  @Attribute(
    DataTypes.ENUM(
      "task_assigned",
      "task_status_change",
      "task_updated",
      "new_comment"
    )
  )
  @NotNull
  declare notificationType:
    | "task_assigned"
    | "task_status_change"
    | "task_updated"
    | "new_comment";

  // isRead BOOLEAN
  @Attribute(DataTypes.BOOLEAN)
  @NotNull
  @Default(false)
  declare isRead: boolean;

  // readAt DATE
  @Attribute(DataTypes.DATE)
  @NotNull
  declare readAt: Date;

  declare createdAt: CreationOptional<Date>;
}
