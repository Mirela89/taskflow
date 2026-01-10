import { sequelize } from "../config/database";

// Setup global pentru toate testele
beforeAll(async () => {
  // Sincronizează o singură dată pentru toate testele
  await sequelize.sync({ force: true });
});

// Cleanup global
afterAll(async () => {
  await sequelize.close();
});