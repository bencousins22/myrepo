import express from 'express';
import cors from 'cors';

const app = express();
const PORT = 8080;

// Basic middleware
app.use(cors());
app.use(express.json());

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    version: '1.0.0'
  });
});

// Basic API routes
app.get('/api/auth/status', (req, res) => {
  res.json({ authenticated: false, message: 'Authentication not implemented' });
});

app.get('/api/tasks', (req, res) => {
  res.json({ tasks: [], message: 'Tasks API not fully implemented' });
});

app.get('/api/teams', (req, res) => {
  res.json({ teams: [], message: 'Teams API not fully implemented' });
});

app.get('/api/uplinks', (req, res) => {
  res.json({ uplinks: [], message: 'Uplinks API not fully implemented' });
});

// Error handling
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    error: 'Route not found',
    path: req.originalUrl,
    method: req.method
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📊 Health check available at http://localhost:${PORT}/health`);
});