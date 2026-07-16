const express = require('express');
const cors = require('cors');
require('dotenv').config();

const connectDB = require('./config/db');
const apiRoutes = require('./routes/api');

const app = express();

app.use(cors());
app.use(express.json());

// Connect to MongoDB
connectDB();

// Mount API Routes
app.use('/api/v1', apiRoutes);

// Root Health Check Route
app.get('/', (req, res) => {
  res.json({ 
    status: 'Active', 
    message: '🚀 PES Elective Management System Backend is running seamlessly!' 
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`\n==================================================`);
  console.log(`🚀 Server live and listening on port ${PORT}`);
  console.log(`==================================================\n`);
});