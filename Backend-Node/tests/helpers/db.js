const mongoose = require('mongoose');
// Registers the global toJSON plugin before any model compiles, as server.js does.
const { connectDatabase } = require('../../src/config/database');

/** Refuses to empty a database whose name does not say it is for tests. */
function assertTestDatabase() {
  const name = mongoose.connection.db.databaseName;
  if (!/test/i.test(name)) {
    throw new Error(`Refusing to clear database "${name}": its name must contain "test"`);
  }
}

/** Connects once per file, empties every collection before each test, drops the db at the end. */
function useTestDatabase() {
  beforeAll(async () => {
    await connectDatabase();
    assertTestDatabase();
    await Promise.all(mongoose.modelNames().map((name) => mongoose.model(name).init()));
  });

  beforeEach(async () => {
    assertTestDatabase();
    await Promise.all(
      Object.values(mongoose.connection.collections).map((collection) => collection.deleteMany({}))
    );
  });

  afterAll(async () => {
    assertTestDatabase();
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
}

module.exports = { useTestDatabase };
