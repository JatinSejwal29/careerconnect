require('dotenv').config();
const connectDB = require('./config/db');
const app = require('./app');

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is missing. Create server/.env from .env.example');
  process.exit(1);
}

const PORT = process.env.PORT || 5000;
connectDB()
  .then(() => app.listen(PORT, () => console.log(`Server running on port ${PORT} (${process.env.NODE_ENV || 'development'})`)))
  .catch((err) => { console.error('Startup failed:', err.message); process.exit(1); });
