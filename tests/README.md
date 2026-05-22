# Tests Directory

This directory contains all unit tests, integration tests, and test utilities for the Twilio Number Explorer application.

## 📁 Directory Structure

```
tests/
├── README.md                   # This file
├── setup.ts                    # Global test setup
├── unit/                       # Unit tests (isolated components)
│   ├── services/              # Service layer tests
│   │   ├── session.test.ts   # Session management tests
│   │   └── database.test.ts  # Database operations tests
│   ├── api/                   # API route tests (mocked dependencies)
│   │   ├── auth.test.ts      # Authentication API tests
│   │   ├── aggregates.test.ts # Aggregates API tests
│   │   └── numbers.test.ts   # Numbers API tests
│   └── middleware/            # Middleware tests
│       ├── auth.test.ts      # Auth middleware tests
│       └── errorHandler.test.ts # Error handler tests
├── integration/               # Integration tests (full stack)
│   └── api-integration.test.ts # Complete API workflow tests
└── temp/                      # Temporary test databases (gitignored)
```

## 🚀 Running Tests

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run with coverage
npm run test:coverage

# Run specific test file
npm test -- session.test.ts

# Run only unit tests
npm test -- tests/unit

# Run only integration tests
npm test -- tests/integration
```

## 📝 Test Files

### Unit Tests - Services

#### `session.test.ts`
Tests for session management service:
- Session creation with unique tokens
- Token validation
- Credential retrieval
- Session expiry (24 hours)
- Session cleanup
- Active session counting

#### `database.test.ts`
Tests for database operations:
- Database health check
- Subaccount CRUD operations
- Phone number CRUD operations
- Batch upsert operations
- Sync metadata tracking
- Aggregate statistics
- Top subaccounts query
- Ghost subaccount detection
- FTS5 index rebuild

### Unit Tests - API Routes

#### `auth.test.ts`
Tests for authentication API:
- POST /api/auth/login - Login with credentials
- POST /api/auth/logout - Session termination
- GET /api/auth/verify - Session verification
- Invalid credential handling
- Token generation and validation

#### `aggregates.test.ts`
Tests for aggregates API:
- GET /api/aggregates - Statistics retrieval
- GET /api/aggregates/top - Top subaccounts
- Authorization requirement
- Custom limit parameters

#### `numbers.test.ts`
Tests for numbers API:
- GET /api/numbers - Search and list numbers
- GET /api/numbers/:sid - Single number retrieval
- Search with query parameters
- Pagination support
- Status filtering
- Subaccount filtering

### Unit Tests - Middleware

#### `auth.test.ts`
Tests for authentication middleware:
- Authorization header validation
- Bearer token extraction
- Session credential injection
- Missing token handling
- Invalid token handling
- Expired session handling

#### `errorHandler.test.ts`
Tests for error handling:
- AppError class functionality
- 404 not found handler
- Generic error handling
- Status code mapping
- Error code assignment
- Error response structure
- Development vs production logging

### Integration Tests

#### `api-integration.test.ts`
Full-stack integration tests:
- Complete authentication flow
- Real database operations
- End-to-end API workflows
- Data consistency verification
- Multi-endpoint interactions
- Cross-component integration

## ✅ Test Coverage

Current coverage targets:

| Component | Target | Status |
|-----------|--------|--------|
| Services | 80% | ✅ |
| API Routes | 70% | ✅ |
| Middleware | 80% | ✅ |
| Overall | 60% | ✅ |

Run `npm run test:coverage` to see detailed coverage report.

## 🎯 Writing New Tests

### File Naming Convention

- Unit tests: `<component>.test.ts`
- Integration tests: `<feature>-integration.test.ts`
- Test utilities: `<utility>.helper.ts`

### Test Structure

```typescript
describe('ComponentName', () => {
  // Setup
  beforeEach(() => {
    // Initialize for each test
  });

  afterEach(() => {
    // Cleanup after each test
  });

  describe('methodName', () => {
    it('should do expected behavior', () => {
      // Arrange
      // Act
      // Assert
    });

    it('should handle error case', () => {
      // Test error scenarios
    });
  });
});
```

## 🔧 Test Utilities

### setup.ts

Global test configuration:
- Environment setup (NODE_ENV=test)
- Console mock configuration
- Test timeout settings
- Global cleanup hooks

### Mocking

Common mocks are in individual test files:
- SessionService mock
- DatabaseService mock
- TwilioClientService mock
- Express Request/Response mocks

## 📊 Coverage Reports

After running `npm run test:coverage`:

1. **Terminal Output**: Summary table with percentages
2. **HTML Report**: Open `coverage/lcov-report/index.html`
3. **LCOV File**: `coverage/lcov.info` for CI/CD tools

## 🐛 Debugging Tests

### VS Code

Add breakpoints and use Jest debug configuration:

```json
{
  "type": "node",
  "request": "launch",
  "name": "Jest Debug",
  "program": "${workspaceFolder}/node_modules/.bin/jest",
  "args": ["--runInBand", "${file}"],
  "console": "integratedTerminal"
}
```

### Command Line

```bash
node --inspect-brk node_modules/.bin/jest tests/unit/services/session.test.ts
```

## 📚 Resources

- [Jest Documentation](https://jestjs.io/)
- [Supertest Documentation](https://github.com/ladjs/supertest)
- [Testing Best Practices](https://testingjavascript.com/)
- [TESTING.md](../TESTING.md) - Full testing guide

## ⚠️ Important Notes

1. **Test Database**: Integration tests use in-memory or temporary databases
2. **Isolation**: Each test should be independent
3. **Mocks**: Unit tests should mock external dependencies
4. **Cleanup**: Always clean up resources in `afterEach` or `afterAll`
5. **Async**: Use `async/await` for asynchronous operations
6. **Coverage**: Aim for meaningful tests, not just high coverage numbers

## 🎓 Test Examples

See [TESTING.md](../TESTING.md) for comprehensive examples of:
- Session service testing
- Database operation testing
- API endpoint testing
- Middleware testing
- Error handling testing
- Integration testing

---

**Questions?** Check [TESTING.md](../TESTING.md) for detailed documentation.
