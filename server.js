require('dotenv').config();
const express = require('express');
const cors = require('cors');
const apiRoutes = require('./routes/api');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

app.use('/api', apiRoutes);

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'MantleWrapped AI' });
});

app.listen(PORT, () => {
  console.log(`\n  MantleWrapped AI`);
  console.log(`  Running on http://localhost:${PORT}\n`);
});
