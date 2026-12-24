# ETHREE Food Court — Sales & Expense Management System

A complete, full-stack web application for **ETHREE Food Court** to manage daily Funzone sales (QR & Cash) and expenses with strict role-based access control, India Standard Time (`Asia/Kolkata`) date enforcement, MongoDB persistence, and CSV reporting.

## Features

### Roles & Strict Permissions (Enforced in Backend API)
- **Admin (Strictly Read-Only)**
  - View dashboard KPIs: Total Sales, QR Collections, Cash Collections, Total Expenses, Net Balance
  - View Sales Overview with date/month filters and daily/weekly/monthly totals
  - View Expenses Overview with date/month/employee filters
  - View employee-wise summary breakdown
  - Generate Daily, Weekly, Monthly, QR Collection, Cash Collection, Expense, and Net Balance reports
  - Export any report as a UTF-8 CSV file
  - Cannot add, edit, or delete any record
- **Employee**
  - Submit today's Funzone sales (QR & Cash) — **auto-calculates Total Sales**, locked to today's IST date
  - Strictly **one sales submission per calendar day** across the entire food court (protected by a MongoDB unique index even under simultaneous requests)
  - Add multiple expense entries throughout the day (item name, amount, auto date, auto employee name)
  - View today's records and historical records from previous dates (read-only)
  - Cannot enter backdated or future-dated records, edit, delete, or access admin features

### Security & Timezone
- JWT authentication + `bcryptjs` password hashing (12 salt rounds)
- Server-derived `employeeId` from verified JWT (client-supplied IDs and roles are ignored)
- Server-enforced `Asia/Kolkata` timezone (`DD-MM-YYYY` display, `YYYY-MM-DD` canonical storage)
- No default admin credentials hardcoded in source code
- Helmet security headers, CORS restrictions, rate limiting on login, RFC-4180 CSV escaping with formula-injection protection

## Project Structure

```text
ethree-food-court/
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/      # AppLayout, ProtectedRoute, AlertMessage
│   │   ├── context/         # AuthContext
│   │   ├── pages/           # Login, Employee (4 pages), Admin (4 pages)
│   │   ├── services/        # Axios API client, INR & date formatters
│   │   ├── styles/          # Clean navy/white responsive CSS
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
│
├── backend/
│   ├── config/              # MongoDB connection
│   ├── controllers/         # Auth, Sales, Expense, Admin controllers
│   ├── middleware/          # JWT auth, role guard, error handler
│   ├── models/              # User, DailySales (unique date index), Expense
│   ├── routes/              # Auth, Sales, Expense, Admin routes
│   ├── scripts/             # createAdmin.js, createEmployee.js
│   ├── utils/               # IST date utilities, CSV builder
│   ├── .env.example
│   ├── package.json
│   └── server.js
│
├── .gitignore
└── README.md
```

## Prerequisites

- **Node.js** v18+ (tested on Node v26)
- **MongoDB** running locally (`mongodb://127.0.0.1:27017`) or a MongoDB Atlas connection string

## Setup Instructions

### 1. Install Dependencies

```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

### 2. Configure Environment Variables

Copy `backend/.env.example` to `backend/.env`:

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/ethree_food_court
JWT_SECRET=<generate-a-long-random-string>
JWT_EXPIRES_IN=12h
CLIENT_URL=http://localhost:5173
```

Generate a strong `JWT_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

*(Optional)* For production frontend builds pointing to a separate API domain, copy `frontend/.env.example` to `frontend/.env` and set `VITE_API_BASE_URL=https://your-api-domain.com/api`.

### 3. Create the First Admin Account

No default credentials exist in the codebase. Create the first admin securely using the CLI script:

```bash
cd backend
npm run create-admin
```

Or non-interactively via environment variables:

```bash
ADMIN_NAME="Manager" ADMIN_USERNAME="admin" ADMIN_PASSWORD="YourStrongPassword!" npm run create-admin
```

### 4. Create Employee Accounts

Because the Admin portal is strictly read-only, create employee accounts using the CLI script:

```bash
cd backend
npm run create-employee
```

Or non-interactively:

```bash
EMP_NAME="Staff Name" EMP_USERNAME="staff1" EMP_PASSWORD="YourStrongPassword!" npm run create-employee
```

### 5. Start the Application

In terminal 1 (Backend):

```bash
cd backend
npm run dev
```

API runs at `http://localhost:5000` (health check: `GET /api/health`).

In terminal 2 (Frontend):

```bash
cd frontend
npm run dev
```

Website opens at `http://localhost:5173`.

## Deploy on Vercel (with MongoDB Atlas Integration)

This project is pre-configured for **Vercel** in **two ways**:

### Option A (Recommended): Single Unified Vercel Project
Frontend and backend deploy together under one domain (zero CORS issues, `VITE_API_BASE_URL` defaults to `/api`).

Files used:
- `vercel.json` (root)
- `api/index.js` (Vercel Serverless Function wrapping `backend/app.js`)

Steps:
1. Push this repository to GitHub/GitLab/Bitbucket.
2. In **Vercel**, click **Add New → Project** and import the repository (leave **Root Directory** as `.`).
3. Connect MongoDB via **Vercel Marketplace → MongoDB Atlas** (or add `MONGODB_URI` manually in **Settings → Environment Variables**).
4. Add the following **Environment Variables** in Vercel:
   - `MONGODB_URI` — your MongoDB Atlas connection string (auto-added if using the Vercel MongoDB integration)
   - `JWT_SECRET` — generate one with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
   - `JWT_EXPIRES_IN` — `12h`
   - `NODE_ENV` — `production`
5. Click **Deploy**.
6. Verify deployment at `https://<your-project>.vercel.app/api/health` (check `configured.mongoUri: true` and `configured.jwtSecret: true`).
7. Run the CLI scripts once locally using your Atlas `MONGODB_URI` to create the first admin and employee accounts:
   ```bash
   cd backend
   MONGODB_URI="<your-atlas-uri>" npm run create-admin
   MONGODB_URI="<your-atlas-uri>" npm run create-employee
   ```

### Option B: Separate Frontend & Backend Projects
- **Backend project**: set **Root Directory** to `backend` (uses `backend/vercel.json` + `backend/api/index.js`). Add `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `NODE_ENV=production`, and `CLIENT_URL=https://<your-frontend>.vercel.app`.
- **Frontend project**: set **Root Directory** to `frontend` (uses `frontend/vercel.json`). Add `VITE_API_BASE_URL=https://<your-backend>.vercel.app/api`.

## API Endpoints Overview

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | Server status & IST date |
| `POST` | `/api/auth/login` | Public | Login and receive JWT |
| `GET` | `/api/auth/me` | Authenticated | Current user profile & IST date |
| `POST` | `/api/auth/logout` | Authenticated | Logout acknowledgement |
| `POST` | `/api/sales` | Employee | Submit today's Funzone sales (once/day) |
| `GET` | `/api/sales/today` | Employee | Get today's sales record |
| `GET` | `/api/sales/by-date/:date` | Employee | Get historical sales (read-only) |
| `POST` | `/api/expenses` | Employee | Add an expense for today |
| `GET` | `/api/expenses/today` | Employee | List today's expenses |
| `GET` | `/api/expenses/by-date/:date` | Employee | List historical expenses (read-only) |
| `GET` | `/api/admin/summary` | Admin (RO) | Dashboard KPIs, periods, employee totals |
| `GET` | `/api/admin/sales` | Admin (RO) | Sales overview with filters & totals |
| `GET` | `/api/admin/expenses` | Admin (RO) | Expenses overview with filters & totals |
| `GET` | `/api/admin/employees` | Admin (RO) | Employee list for filters |
| `GET` | `/api/admin/reports` | Admin (RO) | Generate structured reports |
| `GET` | `/api/admin/reports/export` | Admin (RO) | Download report as CSV |

All `PUT`, `PATCH`, `DELETE` requests on sales and expenses are explicitly rejected (`403`). All write requests (`POST`, `PUT`, `PATCH`, `DELETE`) on `/api/admin/*` are explicitly rejected (`403`).
