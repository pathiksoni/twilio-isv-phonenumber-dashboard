# Getting Started with Twilio Number Explorer

This guide will help you get the Twilio Number Explorer up and running in just a few minutes.

## Prerequisites

Choose **ONE** of the following options:

### Option 1: Local Development
- **Node.js** v18.0.0 or higher ([Download](https://nodejs.org/))
- **npm** v9.0.0 or higher (comes with Node.js)

### Option 2: Docker Deployment
- **Docker** 20.10+ ([Download](https://www.docker.com/))
- **Docker Compose** (included with Docker Desktop)

### Required for Both Options
- **Twilio Account** with API credentials ([Sign up](https://www.twilio.com/try-twilio))
  - Account SID (starts with `AC`)
  - Auth Token (32 characters)

---

## Quick Start (Local)

### Step 1: Install Dependencies

```bash
# Navigate to project directory
cd isv-phone-numbers-dashboard

# Install dependencies
npm install
```

This will install all required packages including:
- Express (web server)
- better-sqlite3 (database)
- Twilio SDK (API client)
- TypeScript (type safety)

### Step 2: Build the Application

```bash
# Compile TypeScript to JavaScript
npm run build
```

This creates the `dist/` folder with compiled JavaScript files.

### Step 3: Start the Server

```bash
# Start the production server
npm start
```

You should see:
```
=================================================
🚀 Twilio Number Explorer v3.0.0
📡 Server running on port 3000
🌍 Environment: development
🔍 API available at: http://localhost:3000/api
=================================================
```

### Step 4: Verify It's Running

Open your browser and visit: **http://localhost:3000**

You should see the API welcome page.

Test the health check: **http://localhost:3000/api/health**

Expected response:
```json
{
  "status": "ok",
  "timestamp": "2026-04-10T...",
  "database": "connected",
  "version": "3.0.0"
}
```

---

## Quick Start (Docker)

### Step 1: Build the Docker Image

```bash
# Navigate to project directory
cd isv-phone-numbers-dashboard

# Build the Docker image
docker build -t twilio-number-explorer .
```

### Step 2: Run the Container

```bash
# Run with data persistence
docker run -d \
  --name twilio-explorer \
  -p 3000:3000 \
  -v $(pwd)/data:/app/data \
  -v $(pwd)/logs:/app/logs \
  --restart unless-stopped \
  twilio-number-explorer
```

**Or use Docker Compose (recommended):**

```bash
# Start the application
docker-compose up -d

# View logs
docker-compose logs -f

# Stop the application
docker-compose down
```

### Step 3: Verify It's Running

Check container status:
```bash
docker ps
```

Check logs:
```bash
docker logs twilio-explorer
```

Visit: **http://localhost:3000**

---

## Development Mode

For active development with auto-reload:

```bash
# Start BOTH client and server with one command
npm run dev
```

This will:
- Start the backend server on **http://localhost:3000**
- Start the frontend client on **http://localhost:5173**
- Watch for file changes in both
- Automatically restart/reload on changes
- Show detailed logs for both

**Or run separately:**

```bash
# Server only (backend)
npm run dev:server

# Client only (frontend)
npm run dev:client
```

---

## Testing the Search API

Once the server is running, you can test the search functionality.

### 1. Add Some Test Data

First, you'll need to sync data from Twilio (requires Twilio credentials).
For now, let's test with the API endpoints:

### 2. Test Endpoints

**Health Check:**
```bash
curl http://localhost:3000/api/health
```

**Get Aggregate Stats:**
```bash
curl http://localhost:3000/api/aggregates
```

**Search Phone Numbers:**
```bash
# Search for numbers containing "555"
curl "http://localhost:3000/api/numbers?q=555&searchType=phone"

# Search by phone friendly name
curl "http://localhost:3000/api/numbers?q=support&searchType=phone_name"

# Search by subaccount name
curl "http://localhost:3000/api/numbers?q=production&searchType=subaccount_name"

# Unified search (all fields)
curl "http://localhost:3000/api/numbers?q=customer"
```

**Get All Subaccounts:**
```bash
curl http://localhost:3000/api/subaccounts
```

**Get Ghost Subaccounts:**
```bash
curl http://localhost:3000/api/subaccounts/ghosts
```

**Get Top Subaccounts:**
```bash
curl http://localhost:3000/api/aggregates/top?limit=10
```

---

## Project Structure

```
isv-phone-numbers-dashboard/
├── src/
│   ├── server/              # Backend code
│   │   ├── api/             # API route handlers
│   │   │   ├── health.ts
│   │   │   ├── numbers.ts
│   │   │   ├── subaccounts.ts
│   │   │   └── aggregates.ts
│   │   ├── services/        # Business logic
│   │   │   ├── database.ts   # Database operations
│   │   │   ├── search.ts     # FTS5 search
│   │   │   └── encryption.ts # Credential encryption
│   │   ├── middleware/      # Express middleware
│   │   └── index.ts         # Main server file
│   └── shared/              # Shared code
│       ├── types/           # TypeScript types
│       └── constants/       # Constants
├── migrations/              # Database migrations
│   └── 001_initial_schema.sql
├── data/                    # SQLite database (created on first run)
├── logs/                    # Application logs
├── dist/                    # Compiled JavaScript (after build)
├── package.json             # Dependencies
├── tsconfig.json            # TypeScript config
├── Dockerfile               # Docker image definition
├── docker-compose.yml       # Docker Compose config
└── README.md                # Full documentation
```

---

## Configuration

### Environment Variables

Copy `.env.example` to `.env` and customize:

```bash
cp .env.example .env
```

**Key settings:**

```bash
# Server
PORT=3000                  # Server port
NODE_ENV=development       # Environment

# Database
DB_PATH=./data/twilio-explorer.db  # Database location

# Sync settings
SYNC_CONCURRENCY=5         # Concurrent API requests
SYNC_BATCH_SIZE=250        # Records per batch

# Security
SESSION_SECRET=your-secret # Change in production!
```

### Database Location

By default, the SQLite database is stored in:
- **Local**: `./data/twilio-explorer.db`
- **Docker**: `/app/data/twilio-explorer.db` (mounted to `./data` on host)

---

## Common Commands

### NPM Scripts

```bash
# Development
npm run dev              # Start BOTH client & server (recommended)
npm run dev:server       # Start backend server only (dev mode)
npm run dev:client       # Start frontend client only (dev mode)

# Building
npm run build            # Build TypeScript
npm run build:server     # Build server only

# Running
npm start                # Start production server

# Testing
npm test                 # Run tests
npm run test:watch       # Run tests in watch mode
npm run test:coverage    # Generate coverage report

# Code Quality
npm run lint             # Lint TypeScript code
npm run format           # Format code with Prettier
npm run type-check       # Check TypeScript types

# Database
npm run db:migrate       # Run database migrations
npm run db:rebuild-fts   # Rebuild FTS5 search index
```

### Docker Commands

```bash
# Build
docker build -t twilio-number-explorer .

# Run
docker run -d --name twilio-explorer -p 3000:3000 twilio-number-explorer

# Management
docker stop twilio-explorer      # Stop container
docker start twilio-explorer     # Start container
docker restart twilio-explorer   # Restart container
docker logs -f twilio-explorer   # View logs
docker exec -it twilio-explorer sh  # Shell access

# Cleanup
docker stop twilio-explorer
docker rm twilio-explorer
docker rmi twilio-number-explorer

# Docker Compose
docker-compose up -d             # Start in background
docker-compose down              # Stop and remove
docker-compose logs -f           # View logs
docker-compose restart           # Restart services
docker-compose ps                # List services
```

---

## Troubleshooting

### Issue: Port 3000 already in use

**Solution:** Change the port in `.env` or use a different port:

```bash
PORT=8080 npm start
```

Or with Docker:
```bash
docker run -p 8080:3000 ...
```

### Issue: Database locked error

**Solution:** Ensure only one instance is running:

```bash
# Find and kill existing processes
ps aux | grep node
kill <PID>

# Or with Docker
docker stop $(docker ps -q --filter name=twilio-explorer)
```

### Issue: npm install fails

**Solution:** Clear npm cache and retry:

```bash
npm cache clean --force
rm -rf node_modules package-lock.json
npm install
```

### Issue: TypeScript compilation errors

**Solution:** Check Node.js and TypeScript versions:

```bash
node --version  # Should be v18+
npm run type-check
```

### Issue: Docker build fails

**Solution:** Rebuild without cache:

```bash
docker build --no-cache -t twilio-number-explorer .
```

### Issue: Cannot access from other devices

**Solution:** Check firewall and bind to all interfaces:

```bash
# Allow port in firewall
sudo ufw allow 3000

# Or temporarily disable for testing
sudo ufw disable
```

---

## Next Steps

1. **Add Twilio Credentials**
   - Navigate to the authentication page (when frontend is built)
   - Enter your Twilio Account SID and Auth Token
   - Choose storage mode (session or encrypted)

2. **Run First Sync**
   - Start with a shallow sync to quickly map subaccounts
   - Then run a deep sync to fetch all phone numbers
   - Monitor progress in real-time

3. **Explore the Data**
   - Use the search interface to find phone numbers
   - Toggle "Ghost Mode" to find empty subaccounts
   - View aggregate statistics and top subaccounts

4. **Set Up Regular Syncs**
   - Use delta syncs to keep data up-to-date
   - Schedule syncs via cron (optional)

---

## Support

### Documentation
- **README.md** - Complete user guide
- **PROJECT_PLAN.md** - Technical roadmap
- **SEARCH_IMPLEMENTATION.md** - Search technical details

### Testing
- Test endpoints with curl or Postman
- Check logs in `./logs/app.log`
- Use debug mode: `LOG_LEVEL=debug npm start`

### Getting Help
- Check the logs for error messages
- Verify Twilio credentials are correct
- Ensure database file has write permissions
- Review the troubleshooting section above

---

## Production Deployment Checklist

Before deploying to production:

- [ ] Change `SESSION_SECRET` in `.env`
- [ ] Set `NODE_ENV=production`
- [ ] Configure proper CORS origins
- [ ] Set up HTTPS (reverse proxy)
- [ ] Configure automated backups
- [ ] Set up monitoring and alerting
- [ ] Test failover and recovery
- [ ] Document operational procedures

---

**Ready to explore your Twilio numbers!** 🎉

For more details, see the full [README.md](README.md) and [PROJECT_PLAN.md](PROJECT_PLAN.md).
