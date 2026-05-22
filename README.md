# 🔍 Twilio Number Explorer V3

A high-performance dashboard for exploring and managing Twilio phone numbers across multiple subaccounts with lightning-fast search, real-time sync monitoring, and intelligent filtering.

![Version](https://img.shields.io/badge/version-3.0.0-blue.svg)
![Node](https://img.shields.io/badge/node-%3E%3D18.0.0-green.svg)
![License](https://img.shields.io/badge/license-MIT-green.svg)

## ✨ Key Features

### 🚀 **High Performance**
- **FTS5 Full-Text Search**: SQLite-powered instant search across thousands of numbers
- **Virtualized UI**: Smoothly render 10,000+ rows without lag
- **Smart Caching**: In-memory caching for frequently accessed data
- **Optimized Queries**: Indexed database with <50ms response times

### 🔄 **Intelligent Sync Engine**
- **Shallow/Deep/Delta Modes**: Choose speed vs completeness
- **Scheduled Syncs**: Cron-based automatic syncs (daily, weekly, hourly)
- **Throttled Worker Queue**: Respects Twilio rate limits (5-10 concurrent requests)
- **Real-Time Progress**: SSE-based live updates with detailed stats
- **Graceful Interrupts**: Stop sync anytime without data loss
- **Auto-Resume**: Automatic recovery from crashes with checkpoints
- **Smart Retry Logic**: Circuit breaker + exponential backoff for reliability

### 👻 **Ghost Hunter**
- Instantly identify subaccounts with zero phone numbers
- One-click filtering to clean up test environments
- Visual indicators and aggregate counts
- Export ghost account lists

### ⚙️ **Phone Number Configuration**
- **View & Edit Configuration**: Click any phone number to view/edit details
- **Voice/SMS Webhooks**: Configure voice URL, SMS URL, fallback URLs, and methods
- **Tabbed Interface**: Organized tabs for Basic/Voice/SMS settings
- **Bulk Operations**: Multi-select phone numbers for batch updates
- **Configure All Numbers**: Update voice/SMS URLs for entire subaccount at once
- **Smart Updates**: "Update only empty fields" option to preserve existing configs
- **URL Validation**: Client and server-side validation for webhook URLs

### 🔒 **Hardware-Level Security**
- **AES-256-GCM Encryption**: Military-grade credential protection
- **Machine-ID Salt**: Prevents credential theft across devices
- **Session-Only Mode**: In-memory credentials (no disk storage)
- **Zero Credential Logging**: Security-first architecture

### 🎨 **Modern UI**
- **Twilio Paste Design System**: Professional, accessible interface
- **Dark Mode**: System preference detection + manual toggle
- **Responsive Design**: Works on desktop, tablet, and mobile
- **Keyboard Shortcuts**: Power user productivity features
- **Toast Notifications**: Clear feedback for all operations

---

## 📸 Screenshots

### Dashboard View
```
┌─────────────────────────────────────────────────────────┐
│  📊 Dashboard                                 🌙 [Sync] │
├─────────────────────────────────────────────────────────┤
│  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐   │
│  │ 127          │ │ 5,234        │ │ 12           │   │
│  │ Subaccounts  │ │ Numbers      │ │ 👻 Ghosts    │   │
│  └──────────────┘ └──────────────┘ └──────────────┘   │
│                                                         │
│  🏆 Top Subaccounts by Volume                          │
│  ████████████████████ Test Account 1 (1,234)          │
│  ████████████ Production Main (856)                    │
│  ██████ Dev Environment (423)                          │
│                                                         │
│  ⏱️ Last Sync: 2 hours ago                             │
└─────────────────────────────────────────────────────────┘
```

### Search Interface
```
┌─────────────────────────────────────────────────────────┐
│  🔍 [Search numbers, subaccounts...      ] [👻] [⚙️]   │
├─────────────────────────────────────────────────────────┤
│  Phone Number    │ Friendly Name │ Subaccount  │ Status│
│  +1 555-0123     │ Support Line  │ Production  │ 🟢    │
│  +1 555-0124     │ Test Number   │ Staging     │ 🟢    │
│  +1 555-0125     │ Demo Line     │ Sales       │ 🟡    │
│  ...             │               │             │       │
│  (Showing 1-50 of 5,234)                              │
└─────────────────────────────────────────────────────────┘
```

### Sync Monitor
```
┌─────────────────────────────────────────────────────────┐
│  ⚡ Sync in Progress                           [Stop]  │
├─────────────────────────────────────────────────────────┤
│  Phase: Deep Sync                                       │
│  ▓▓▓▓▓▓▓▓▓▓▓▓▓▓░░░░░░ 65%                              │
│                                                         │
│  Currently scanning:                                    │
│  📦 Test Subaccount Alpha (ACxxxxx...)                 │
│                                                         │
│  Statistics:                                            │
│  ✓ Subaccounts: 82 / 127                               │
│  ✓ Numbers: 3,401 / 5,234                              │
│  👻 Ghosts Found: 8                                     │
│  ⏱️ Elapsed: 2m 34s  |  ETA: 1m 12s                    │
└─────────────────────────────────────────────────────────┘
```

---

## 🚀 Quick Start

### Prerequisites
- **Node.js** v18.0.0 or higher
- **npm** v9.0.0 or higher
- **Twilio Account** with API credentials

### Installation

```bash
# Clone the repository
git clone https://github.com/yourusername/twilio-number-explorer.git
cd twilio-number-explorer

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env
# Edit .env with your preferences (optional)

# Build the application
npm run build

# Start the server
npm start
```

The application will be available at `http://localhost:3000`

### First-Time Setup

1. **Enter Twilio Credentials**
   - On the login page, enter your Twilio Account SID and Auth Token
   - Choose storage mode:
     - **Encrypted Storage (Recommended)**: Credentials encrypted with AES-256-GCM and saved to database. Survives server restarts. **Required for scheduled syncs.**
     - **Session Only**: Credentials stored in memory only. Cleared on server restart or logout. Scheduled syncs will not work after restart.

2. **Run Initial Sync**
   - Click "Start Sync" button
   - Choose sync type:
     - **Shallow**: Fast subaccount discovery (~1-2 min)
     - **Deep**: Complete phone number inventory (~5-30 min)
   - Monitor progress in real-time

3. **Explore Your Numbers**
   - Use the search bar for instant results
   - Apply filters (status, capabilities, subaccount)
   - Toggle Ghost Mode to find empty subaccounts
   - Export filtered results as CSV/JSON

---

## 📖 Usage Guide

### Sync Modes Explained

| Mode | Speed | Data Collected | Use Case |
|------|-------|----------------|----------|
| **Shallow** | ⚡ Fast (1-2 min) | Subaccounts only | Quick overview, ghost hunting |
| **Deep** | 🐢 Slow (5-30 min) | All numbers + metadata | Complete inventory, first-time sync |
| **Delta** | ⚡⚡ Very Fast (30s-2min) | Only changes since last sync | Regular updates |

**Recommendation**: Run **Deep** sync initially, then **Delta** syncs daily/weekly.

### Scheduled Syncs (Cron)

The dashboard supports automatic scheduled syncs using cron expressions. Configure in your `.env` file:

```bash
# Daily sync - runs at 2:00 AM every day
CRON_DAILY_SYNC_ENABLED=true
CRON_DAILY_SYNC_SCHEDULE=0 2 * * *
CRON_DAILY_SYNC_MODE=delta

# Weekly sync - runs at 3:00 AM every Sunday
CRON_WEEKLY_SYNC_ENABLED=true
CRON_WEEKLY_SYNC_SCHEDULE=0 3 * * 0
CRON_WEEKLY_SYNC_MODE=deep

# Hourly sync - runs every hour from 9 AM to 5 PM, Monday to Friday
CRON_HOURLY_SYNC_ENABLED=true
CRON_HOURLY_SYNC_SCHEDULE=0 9-17 * * 1-5
CRON_HOURLY_SYNC_MODE=delta
```

**Cron Expression Format**: `minute hour day-of-month month day-of-week`

**Common Examples**:
- `0 2 * * *` - Every day at 2:00 AM
- `0 3 * * 0` - Every Sunday at 3:00 AM
- `0 9-17 * * 1-5` - Every hour from 9 AM to 5 PM, Monday to Friday
- `*/30 * * * *` - Every 30 minutes
- `0 */4 * * *` - Every 4 hours

**Managing Schedules via Settings Page**:

When logged in with "Encrypted Storage" mode, the Settings page displays a "Scheduled Syncs" section where you can:
- **View** all configured schedules with their status
- **Enable/Disable** schedules with a toggle switch
- **Edit** schedules with a user-friendly interface:
  - **Daily**: Choose time (e.g., 2:00 AM)
  - **Weekly**: Choose day and time (e.g., Sunday at 3:00 AM)
  - **Hourly**: Choose hour range and days (e.g., 9 AM - 5 PM, Mon-Fri)
  - **Custom**: Enter cron expression manually
- **Delete** schedules you no longer need
- See generated cron expressions in real-time

**Important Notes**:
- Scheduled syncs will automatically skip if a sync is already running to prevent conflicts.
- **You must use "Encrypted Storage" mode when logging in** for scheduled syncs to work after server restarts.
- Session-only mode will lose credentials on restart, causing scheduled syncs to fail.
- Encrypted credentials are protected with AES-256-GCM encryption using machine-specific keys.

### Search Tips

The search engine supports three powerful search modes:

**1. Phone Number Search**
- **Full match**: `+15551234567` or `15551234567` (exact number)
- **Partial match**: `555`, `1234`, `0123` (finds all containing these digits)
- **Country code**: `+1555` (finds all US numbers starting with 555)

**2. Phone Friendly Name Search**
- Search by the friendly name assigned to a phone number
- Examples: `support line`, `customer service`, `test number`
- Partial words work: `supp` finds "Support Line"

**3. Subaccount Friendly Name Search**
- Search by the subaccount name
- Examples: `production`, `test account`, `staging env`
- Finds all numbers belonging to matching subaccounts

**Unified Search Mode** (default)
- Just type anything - searches all three fields simultaneously
- Example: typing `support` finds:
  - Phone numbers with "support" in friendly name
  - Numbers belonging to subaccounts with "support" in name
  - Ranked by relevance

**Search Examples:**
```
555              → All numbers containing "555"
+1555            → All US numbers starting with 555
support          → All "support" related numbers and subaccounts
customer service → Numbers/subaccounts with both words
production       → All numbers in production subaccounts
```

### Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Cmd/Ctrl + K` | Focus search bar |
| `Cmd/Ctrl + S` | Start sync |
| `Cmd/Ctrl + E` | Export results |
| `G` | Toggle Ghost Mode |
| `D` | Toggle Dark Mode |
| `?` | Show help overlay |
| `Esc` | Close dialogs/clear search |

### Ghost Hunter Feature

**What are Ghost Subaccounts?**  
Subaccounts with zero phone numbers assigned - typically test accounts or abandoned projects.

**How to find them:**
1. Toggle "Ghost Mode" in the UI (or press `G`)
2. View the ghost count in the dashboard
3. Export the list for cleanup

**Cleanup workflow:**
1. Identify ghosts using the filter
2. Review each account's purpose
3. Delete unused subaccounts via Twilio Console
4. Re-sync to update counts

---

## 🔧 Configuration

### Environment Variables

Create a `.env` file in the root directory:

```bash
# Server Configuration
PORT=3000
NODE_ENV=development

# Database
DB_PATH=./data/twilio-explorer.db
DB_BACKUP_ENABLED=true
DB_BACKUP_INTERVAL=24h

# Sync Configuration
SYNC_CONCURRENCY=5
SYNC_BATCH_SIZE=250
SYNC_RETRY_ATTEMPTS=3

# Security
ENCRYPTION_ALGORITHM=aes-256-gcm
SESSION_SECRET=your-secret-key-here

# Cache
CACHE_ENABLED=true
CACHE_TTL_AGGREGATES=300000  # 5 minutes
CACHE_TTL_SUBACCOUNTS=600000 # 10 minutes

# Logging
LOG_LEVEL=info
LOG_FILE=./logs/app.log

# Feature Flags
ENABLE_EXPORT=true
ENABLE_DARK_MODE=true
ENABLE_ANALYTICS=false
```

### Advanced Configuration

Edit `config/default.json` for fine-tuned control:

```json
{
  "sync": {
    "concurrency": 5,
    "batchSize": 250,
    "retryAttempts": 3,
    "retryDelayMs": 1000,
    "circuitBreakerThreshold": 5,
    "circuitBreakerTimeoutMs": 30000,
    "requestDelayMs": 100
  },
  "database": {
    "walMode": true,
    "cacheSize": -64000,
    "mmapSize": 30000000000
  },
  "api": {
    "rateLimit": {
      "windowMs": 900000,
      "max": 100
    },
    "cors": {
      "origin": ["http://localhost:3000"],
      "credentials": true
    }
  }
}
```

---

## 🏗️ Architecture

### Tech Stack

**Backend:**
- **Runtime**: Node.js v18+
- **Framework**: Express.js
- **Database**: SQLite with better-sqlite3
- **Search**: FTS5 (Full-Text Search)
- **Concurrency**: p-limit
- **Security**: Node Crypto + node-machine-id

**Frontend:**
- **Framework**: React 18+ (TypeScript)
- **UI Library**: Twilio Paste Design System
- **State Management**: Zustand
- **Data Fetching**: TanStack Query (React Query)
- **Virtualization**: react-virtuoso
- **Routing**: React Router v6
- **Forms**: React Hook Form + Zod

### Data Flow

```
┌─────────────┐
│   Browser   │
│  (React UI) │
└──────┬──────┘
       │ HTTP/SSE
       ▼
┌─────────────┐      ┌──────────────┐
│   Express   │◄────►│  Twilio API  │
│   Server    │      └──────────────┘
└──────┬──────┘
       │
       ▼
┌─────────────┐      ┌──────────────┐
│   SQLite    │◄────►│  FTS5 Index  │
│  Database   │      └──────────────┘
└─────────────┘
```

### Database Schema

```sql
subaccounts
├── sid (PK)
├── friendly_name
├── status
├── number_count ← Aggregated count
├── last_sync_at
└── timestamps

phone_numbers
├── sid (PK)
├── phone_number
├── friendly_name
├── subaccount_sid (FK)
├── capabilities (JSON)
├── status
└── timestamps

phone_numbers_fts (Virtual Table)
├── phone_number
├── friendly_name
└── subaccount_name

sync_metadata
├── id (PK)
├── sync_type
├── status
├── progress stats
└── timestamps
```

---

## 🧪 Development

### Setup Development Environment

```bash
# Install dependencies
npm install

# Run in development mode (starts both client & server)
npm run dev

# Or run separately:
# npm run dev:server  # Backend only (http://localhost:3000)
# npm run dev:client  # Frontend only (http://localhost:5173)

# Run tests
npm test

# Run tests with coverage
npm run test:coverage

# Lint code
npm run lint

# Format code
npm run format

# Type check
npm run type-check
```

### Project Structure

```
twilio-number-explorer/
├── src/
│   ├── server/
│   │   ├── api/            # API route handlers
│   │   ├── services/       # Business logic
│   │   │   ├── sync.ts
│   │   │   ├── search.ts
│   │   │   └── encryption.ts
│   │   ├── models/         # Database models
│   │   ├── middleware/     # Express middleware
│   │   └── index.ts        # Server entry point
│   ├── client/
│   │   ├── components/     # React components
│   │   ├── hooks/          # Custom React hooks
│   │   ├── store/          # Zustand stores
│   │   ├── utils/          # Helper functions
│   │   └── main.tsx        # Client entry point
│   └── shared/
│       ├── types/          # Shared TypeScript types
│       └── constants/      # Shared constants
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── migrations/             # Database migrations
├── config/                 # Configuration files
├── docs/                   # Documentation
├── data/                   # SQLite database (gitignored)
├── logs/                   # Log files (gitignored)
├── .env                    # Environment variables (gitignored)
├── PROJECT_PLAN.md         # Detailed project plan
├── README.md               # This file
└── package.json
```

### Testing

```bash
# Run all tests
npm test

# Run specific test suite
npm test -- sync.test.ts

# Run tests in watch mode
npm test -- --watch

# Run E2E tests
npm run test:e2e

# Generate coverage report
npm run test:coverage
```

---

## 📊 API Documentation

### Authentication

The application uses **session-based authentication** with Bearer tokens.

**Login to get session token:**

```http
POST /api/auth/login
Content-Type: application/json

{
  "accountSid": "ACxxxxx...",
  "authToken": "your-auth-token"
}

Response: 200 OK
{
  "success": true,
  "data": {
    "token": "64-character-hex-token",
    "account": {
      "accountSid": "ACxxxxx...",
      "friendlyName": "My Twilio Account",
      "status": "active",
      "type": "Full"
    },
    "expiresIn": 86400
  }
}
```

**Use token in subsequent requests:**

```http
GET /api/aggregates
Authorization: Bearer <your-token-here>
```

**Complete API documentation**: See [API_TESTING.md](API_TESTING.md) for detailed endpoint reference and testing guide.

### Sync Operations

All sync endpoints require authentication via Bearer token.

**Start a sync:**

```http
POST /api/sync/start
Authorization: Bearer <your-token>
Content-Type: application/json

{
  "type": "deep",
  "force": false
}

Response: 200 OK
{
  "success": true,
  "data": {
    "syncId": 123,
    "type": "deep"
  }
}
```

**Monitor sync progress (SSE):**

```http
GET /api/sync/status?token=<your-token>
Accept: text/event-stream

Response: SSE Stream
event: progress
data: {"phase":"Syncing subaccounts","current":45,"total":127}

event: complete
data: {"syncId":123,"duration":123456}
```

### Search & Filtering

**Search phone numbers:**

```http
GET /api/numbers?q=support&limit=50&offset=0
Authorization: Bearer <your-token>

Response: 200 OK
{
  "success": true,
  "data": {
    "data": [
      {
        "sid": "PNxxxxx",
        "phoneNumber": "+15550123",
        "friendlyName": "Support Line",
        "subaccountSid": "ACxxxxx",
        "subaccountName": "Production",
        "capabilities": {
          "voice": true,
          "sms": true,
          "mms": false
        },
        "status": "active"
      }
    ],
    "pagination": {
      "total": 234,
      "limit": 50,
      "offset": 0,
      "hasMore": true
    }
  }
}
```

**Available query parameters:**
- `q`: Search term (phone number, friendly name, or subaccount name)
- `status`: Filter by status (active, inactive)
- `subaccount`: Filter by subaccount SID
- `limit`: Results per page (default: 50, max: 500)
- `offset`: Pagination offset (default: 0)

**Phone Number Configuration:**

```http
PUT /api/numbers/:sid
Authorization: Bearer <your-token>
Content-Type: application/json

{
  "friendlyName": "Support Line",
  "voiceUrl": "https://example.com/voice",
  "voiceMethod": "POST",
  "smsUrl": "https://example.com/sms",
  "smsMethod": "POST"
}

Response: 200 OK
{
  "success": true,
  "data": { /* updated phone number */ }
}
```

**Bulk Update:**

```http
POST /api/numbers/bulk/update
Authorization: Bearer <your-token>
Content-Type: application/json

{
  "sids": ["PNxxxxx1", "PNxxxxx2"],
  "updates": {
    "voiceUrl": "https://example.com/voice",
    "voiceMethod": "POST"
  },
  "updateOnlyEmpty": false
}

Response: 200 OK
{
  "success": true,
  "data": {
    "succeeded": ["PNxxxxx1", "PNxxxxx2"],
    "failed": []
  }
}
```

**Manage Scheduled Syncs:**

```http
GET /api/cron/schedules
Authorization: Bearer <your-token>

Response: 200 OK
{
  "success": true,
  "data": [
    {
      "id": "daily-sync",
      "name": "Daily Sync",
      "schedule": "0 2 * * *",
      "mode": "delta",
      "enabled": true
    }
  ]
}
```

```http
POST /api/cron/schedules
Authorization: Bearer <your-token>
Content-Type: application/json

{
  "id": "custom-sync",
  "name": "Custom Afternoon Sync",
  "schedule": "0 14 * * *",
  "mode": "delta",
  "enabled": true
}

Response: 201 Created
{
  "success": true,
  "data": { /* created schedule */ }
}
```

```http
POST /api/cron/schedules/:id/disable
Authorization: Bearer <your-token>

Response: 200 OK
{
  "success": true,
  "data": { /* updated schedule with enabled: false */ }
}
```

**Complete API documentation**: See [API_TESTING.md](API_TESTING.md) for comprehensive endpoint reference and testing examples.

---

## 🚢 Deployment

This application is designed to run **locally** or in a **Docker container**. Choose the method that best fits your needs.

---

### Option 1: Local Installation (Simplest)

**Best for**: Personal use, development, single machine access

**Requirements:**
- Node.js v18.0.0 or higher
- npm v9.0.0 or higher

**Steps:**
```bash
# 1. Clone the repository
git clone https://github.com/yourusername/twilio-number-explorer.git
cd twilio-number-explorer

# 2. Install dependencies
npm install

# 3. Build the application
npm run build

# 4. Start the server
npm start

# Server will be available at http://localhost:3000
```

**Running in Background (Linux/Mac):**
```bash
# Using nohup
nohup npm start > output.log 2>&1 &

# Or using PM2 (process manager)
npm install -g pm2
pm2 start npm --name "twilio-explorer" -- start
pm2 save
pm2 startup  # Auto-start on system boot
```

**Updating:**
```bash
git pull
npm install
npm run build
# Restart the server (Ctrl+C and npm start, or pm2 restart twilio-explorer)
```

---

### Option 2: Docker Container (Recommended for Teams)

**Best for**: Multiple machines, easier deployment, isolation, team use

**Requirements:**
- Docker 20.10+ or Docker Desktop
- Docker Compose (optional, included with Docker Desktop)

#### Quick Start with Docker

```bash
# 1. Clone the repository
git clone https://github.com/yourusername/twilio-number-explorer.git
cd twilio-number-explorer

# 2. Build the Docker image
docker build -t twilio-number-explorer .

# 3. Run the container with data persistence
docker run -d \
  --name twilio-explorer \
  -p 3000:3000 \
  -v $(pwd)/data:/app/data \
  -v $(pwd)/logs:/app/logs \
  --restart unless-stopped \
  twilio-number-explorer

# 4. Access the application at http://localhost:3000
```

**What the flags mean:**
- `-d`: Run in detached mode (background)
- `--name`: Give container a friendly name
- `-p 3000:3000`: Map port 3000 from container to host
- `-v $(pwd)/data:/app/data`: Persist database on your machine
- `-v $(pwd)/logs:/app/logs`: Persist logs on your machine
- `--restart unless-stopped`: Auto-restart if it crashes or machine reboots

**Managing the Container:**
```bash
# View logs
docker logs -f twilio-explorer

# Stop the container
docker stop twilio-explorer

# Start the container
docker start twilio-explorer

# Restart the container
docker restart twilio-explorer

# Remove the container (data persists in ./data folder)
docker rm -f twilio-explorer

# View container stats (CPU, memory)
docker stats twilio-explorer
```

#### Docker Compose (Easier Management)

**Create `docker-compose.yml`:**
```yaml
version: '3.8'

services:
  twilio-explorer:
    build: .
    container_name: twilio-number-explorer
    ports:
      - "3000:3000"
    volumes:
      - ./data:/app/data
      - ./logs:/app/logs
    environment:
      - NODE_ENV=production
      - PORT=3000
      - LOG_LEVEL=info
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:3000/api/health"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 40s
```

**Run with Docker Compose:**
```bash
# Start the application
docker-compose up -d

# View logs
docker-compose logs -f

# Stop the application
docker-compose down

# Stop and remove volumes (CAUTION: deletes database)
docker-compose down -v

# Rebuild and restart
docker-compose up -d --build
```

#### Updating Docker Deployment

```bash
# Pull latest changes
git pull

# Rebuild and restart (Docker)
docker stop twilio-explorer
docker rm twilio-explorer
docker build -t twilio-number-explorer .
docker run -d --name twilio-explorer -p 3000:3000 \
  -v $(pwd)/data:/app/data -v $(pwd)/logs:/app/logs \
  --restart unless-stopped twilio-number-explorer

# Or with Docker Compose
git pull
docker-compose up -d --build
```

---

### Accessing from Other Devices

**Local Network Access:**

Once running, access from other devices on your network:

1. Find your machine's IP address:
   ```bash
   # Linux/Mac
   ifconfig | grep "inet " | grep -v 127.0.0.1
   
   # Windows
   ipconfig
   ```

2. Access from another device: `http://<your-ip>:3000`
   - Example: `http://192.168.1.100:3000`

**Security Note:** By default, the app accepts connections from any IP. If you want to restrict access, configure firewall rules or use a reverse proxy.

---

### Production Considerations

**Using a Reverse Proxy (Nginx/Caddy):**

For production use with HTTPS, place behind a reverse proxy:

**Caddy (easiest, automatic HTTPS):**
```caddy
# Caddyfile
twilio-explorer.yourdomain.com {
    reverse_proxy localhost:3000
}
```

**Nginx:**
```nginx
server {
    listen 80;
    server_name twilio-explorer.yourdomain.com;
    
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

**Running on a VPS/Server:**

```bash
# Example: Ubuntu/Debian server

# 1. Install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker $USER
# Log out and back in

# 2. Install Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# 3. Clone and run
git clone https://github.com/yourusername/twilio-number-explorer.git
cd twilio-number-explorer
docker-compose up -d

# 4. Set up firewall (optional but recommended)
sudo ufw allow 22    # SSH
sudo ufw allow 80    # HTTP
sudo ufw allow 443   # HTTPS
sudo ufw enable
```

---

### Troubleshooting Deployment

**Issue**: Port 3000 already in use  
**Solution**: Change the port by setting `PORT` environment variable:
```bash
# Docker
docker run -d -p 8080:3000 -e PORT=3000 ...

# Or change the host port mapping
docker run -d -p 8080:3000 ...  # Access via http://localhost:8080
```

**Issue**: Database file locked  
**Solution**: Ensure only one instance is running. Stop other instances:
```bash
docker stop $(docker ps -q --filter name=twilio-explorer)
```

**Issue**: Container crashes on startup  
**Solution**: Check logs for errors:
```bash
docker logs twilio-explorer
```

**Issue**: Can't access from other devices  
**Solution**: Check firewall rules, ensure port 3000 is open:
```bash
# Linux
sudo ufw allow 3000

# Or temporarily disable firewall to test
sudo ufw disable
```

---

## 🔒 Security Considerations

### Credential Storage

- **Session Only Mode**: Credentials never touch disk (recommended for shared machines)
- **Encrypted Mode**: AES-256-GCM encryption with machine-specific salt
- **No Logging**: Auth tokens are never logged, even in debug mode
- **Memory Clearing**: Credentials wiped from memory on exit

### Best Practices

1. **Use Environment Variables**: Never commit `.env` to version control
2. **HTTPS Only**: Always deploy with HTTPS in production
3. **Regular Updates**: Keep dependencies updated (`npm audit`)
4. **Access Control**: Restrict network access to trusted IPs
5. **Backup Encryption**: Encrypt database backups if storing off-machine

### Compliance

- **GDPR**: Phone numbers are pseudonymous data - ensure proper consent
- **Data Retention**: Set up automated cleanup of old sync metadata
- **Access Logs**: Enable logging for audit trails (optional)

---

## 🤝 Contributing

Contributions are welcome! Please follow these guidelines:

1. **Fork the repository**
2. **Create a feature branch**: `git checkout -b feature/amazing-feature`
3. **Follow code style**: Run `npm run lint` and `npm run format`
4. **Write tests**: Maintain >80% coverage
5. **Update documentation**: Keep README and docs in sync
6. **Commit with conventional commits**: `feat:`, `fix:`, `docs:`, etc.
7. **Submit a pull request**: Describe changes and motivation

**Development Priorities:**
- Performance improvements
- Bug fixes
- Security enhancements
- Documentation improvements
- Accessibility features

---

## 🐛 Troubleshooting

### Common Issues

**Issue**: Sync fails with "Rate limit exceeded"  
**Solution**: Reduce `SYNC_CONCURRENCY` in `.env` to 3 or lower

**Issue**: Search returns no results  
**Solution**: Rebuild FTS5 index: `npm run db:rebuild-fts`

**Issue**: UI is slow with many rows  
**Solution**: Enable virtualization (should be default), check browser DevTools

**Issue**: Credentials not persisting  
**Solution**: Check storage mode, ensure write permissions to data directory

**Issue**: SSE connection drops during long sync  
**Solution**: Check proxy/firewall settings, increase timeout limits

### Debug Mode

```bash
# Enable verbose logging
LOG_LEVEL=debug npm start

# Check logs
tail -f logs/app.log

# Database integrity check
npm run db:check

# Clear cache and reset
npm run cache:clear
```

### Getting Help

- **Documentation**: See [docs/](docs/) folder
- **Issues**: [GitHub Issues](https://github.com/yourusername/twilio-number-explorer/issues)
- **Discussions**: [GitHub Discussions](https://github.com/yourusername/twilio-number-explorer/discussions)

---

## 📈 Performance Benchmarks

Tested on: MacBook Pro M1, 16GB RAM, Node.js v18.19.0

| Operation | Records | Time | Notes |
|-----------|---------|------|-------|
| Shallow Sync | 100 subaccounts | 1.2 sec | API time only |
| Deep Sync | 5,000 numbers | 4.3 min | 5 concurrent workers |
| Delta Sync | 200 changes | 8 sec | Incremental update |
| FTS5 Search | 10,000 numbers | 45 ms | Indexed query |
| UI Rendering | 10,000 rows | 60 FPS | Virtualized scroll |
| Database Write | 1,000 records | 120 ms | Batch transaction |

---

## 📝 Changelog

### Version 3.2.0 (2026-04-17)
- **Scheduled Syncs**: Cron-based automatic sync scheduling
  - Daily, weekly, and hourly sync schedules
  - Configurable via environment variables
  - API endpoints to manage scheduled syncs
  - Automatic skip if sync already running
  - Graceful shutdown with cleanup

### Version 3.1.0 (2026-04-14)
- **Phone Number Configuration**: Full voice/SMS webhook management
  - Tabbed modal interface (Basic/Voice/SMS)
  - Configure voice URL, SMS URL, fallback URLs, and HTTP methods
  - URL and method validation
- **Bulk Operations**: Multi-select and batch updates
  - Select multiple phone numbers with checkboxes
  - Bulk edit modal for updating voice/SMS URLs
  - "Configure All Numbers" feature for entire subaccount
  - "Update only empty fields" option
  - Confirmation dialogs for bulk operations
- **Search Improvements**: Fixed FTS5 special character handling
  - Phone numbers with "+" now search correctly
  - Improved escaping for FTS5 operators

### Version 3.0.0 (2026-04-09)
- Initial release with all core features
- FTS5 full-text search engine
- Real-time SSE sync monitoring
- Ghost Hunter feature
- Hardware-level encryption
- Twilio Paste UI
- Docker support

See [CHANGELOG.md](CHANGELOG.md) for detailed version history.

---

## 📄 License

MIT License - see [LICENSE](LICENSE) file for details.

---

## 🙏 Acknowledgments

- **Twilio** for the excellent API and Paste Design System
- **SQLite** for the robust, fast database engine
- **React Community** for amazing open-source tools
- **Contributors** who help improve this project

---

## 🔗 Links

- **API Testing Guide**: [API_TESTING.md](API_TESTING.md)
- **Getting Started**: [GETTING_STARTED.md](GETTING_STARTED.md)
- **Project Plan**: [PROJECT_PLAN.md](PROJECT_PLAN.md)
- **Issue Tracker**: [GitHub Issues](https://github.com/yourusername/twilio-number-explorer/issues)
- **Twilio Docs**: [twilio.com/docs](https://www.twilio.com/docs)
- **Twilio Paste**: [paste.twilio.design](https://paste.twilio.design)

---

**Built with ❤️ for the Twilio community**

*Happy number exploring!* 🔍📱
