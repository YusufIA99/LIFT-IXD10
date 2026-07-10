import express from 'express';

export function createSystemRouter() {
  const router = express.Router();

  router.get('/health', (req, res) => {
    res.json({
      status: 'ok',
      message: 'Server is running',
      timestamp: new Date().toISOString()
    });
  });

  return router;
}
