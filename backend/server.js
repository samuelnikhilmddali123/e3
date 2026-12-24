require('dotenv').config();

const app = require('./app');
const connectDB = require('./config/db');
const { getTodayIST, formatDateDisplay, TIMEZONE } = require('./utils/dateUtils');

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 16) {
  console.error('FATAL: JWT_SECRET must be set in .env and be at least 16 characters long.');
  process.exit(1);
}

const PORT = Number(process.env.PORT) || 5000;

async function startServer() {
  try {
    await connectDB();
    app.listen(PORT, () => {
      console.log(`ETHREE Food Court API listening on http://localhost:${PORT}`);
      console.log(`Timezone: ${TIMEZONE} | Server Date: ${formatDateDisplay(getTodayIST())}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

startServer();
