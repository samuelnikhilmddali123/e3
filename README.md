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

## Deploy on Cloudflare

### Frontend → Cloudflare Pages (Vite SPA)
1. Push this repository to GitHub/GitLab.
2. In **Cloudflare Dashboard → Workers & Pages → Create → Pages**, connect the repository.
3. Configure the build:
   - **Root directory**: `frontend`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
4. Add environment variable:
   - `VITE_API_BASE_URL` = `https://<your-backend-api-url>/api`
5. Click **Save and Deploy**.

*(Cloudflare Pages automatically serves `index.html` for React Router SPA routes when there is no `404.html`.)*

### Backend → Node.js Host + MongoDB Atlas
Because the backend uses **Express + Mongoose** (persistent TCP MongoDB driver), deploy `backend/` on a Node.js host such as **Render**, **Railway**, **Fly.io**, or a VPS with **Cloudflare** in front (DNS/Proxy), or use **Cloudflare Tunnel**:

1. Set **Root Directory** to `backend`.
2. **Build command**: `npm install`
3. **Start command**: `npm start`
4. Set environment variables:
   - `MONGODB_URI` — your MongoDB Atlas connection string
   - `JWT_SECRET` — generate with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
   - `JWT_EXPIRES_IN` — `12h`
   - `NODE_ENV` — `production`
   - `CLIENT_URL` — `https://<your-pages-project>.pages.dev` (your Cloudflare Pages URL)
5. Run the CLI scripts once locally against your Atlas URI to create the first admin and employee accounts:
   ```bash
   cd backend
   MONGODB_URI="<your-atlas-uri>" npm run create-admin
   MONGODB_URI="<your-atlas-uri>" npm run create-employee
   ```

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
