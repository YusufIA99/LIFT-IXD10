import express from 'express';
import { createParticipantInsights } from '../services/participantInsightsService.js';

export function createParticipantInsightsRouter() {
  const router = express.Router();

  router.post('/participant-insights', async (req, res) => {
    try {
      const transcriptEntries = Array.isArray(req.body?.transcript) ? req.body.transcript : [];
      const participants = await createParticipantInsights(transcriptEntries);

      res.json({ participants });
    } catch (error) {
      console.error('Participant insights error:', error);
      res.status(500).json({ error: error.message });
    }
  });

  return router;
}
