// Test setup file
// Runs before all tests

// Set test environment
process.env.NODE_ENV = 'test';
process.env.DB_PATH = ':memory:'; // Use in-memory database for tests

// Mock console methods to reduce noise in tests
global.console = {
  ...console,
  log: jest.fn(),
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  // Keep error for debugging
  error: console.error,
};

// Increase test timeout for integration tests
jest.setTimeout(10000);

// Clean up after all tests
afterAll(() => {
  // Perform any global cleanup
});
