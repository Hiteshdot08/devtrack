require('dotenv').config({ quiet: true });

// Always point tests at the test database, never the real one
process.env.DATABASE_URL =
  'postgresql://devtrack:devtrack@localhost:5432/devtrack_test?schema=public';
process.env.NODE_ENV = 'test';
process.env.DOTENV_CONFIG_QUIET = 'true';
