// Runs before each test file, before any app module loads. dotenv never overrides these.
Object.assign(process.env, {
  NODE_ENV: 'test',
  LOG_LEVEL: 'silent',
  // One database per Jest worker, so files running in parallel never clear each other's data.
  MONGODB_URI: `${process.env.TEST_MONGODB_BASE_URI || 'mongodb://127.0.0.1:27017/'}shop365_test_${
    process.env.JEST_WORKER_ID || '1'
  }`,
  JWT_SECRET: 'test-only-jwt-secret-that-is-long-enough',
  JWT_EXPIRES_IN: '1h',
  TRUST_PROXY: '0',
});
