import cors from 'cors';
import express from 'express';
import multer from 'multer';
import { createParticipantInsightsRouter } from './routes/participantInsights.js';
import { createRespondRouter } from './routes/respond.js';
import { createSystemRouter } from './routes/system.js';
import { createTranscribeRouter } from './routes/transcribe.js';
import { createVoicePreviewRouter } from './routes/voicePreview.js';

const upload = multer({ dest: 'uploads/' });

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.use('/api', createSystemRouter());
  app.use('/api', createTranscribeRouter(upload));
  app.use('/api', createRespondRouter(upload));
  app.use('/api', createParticipantInsightsRouter());
  app.use('/api', createVoicePreviewRouter());

  app.get('/', (req, res) => {
    res.json({
      message: 'LIFT Backend',
      name: 'Listening & Inclusion Facilitation Tool',
      version: '1.0.0',
      endpoints: {
        health: 'GET /api/health',
        transcribe: 'POST /api/transcribe',
        respond: 'POST /api/respond',
        participantInsights: 'POST /api/participant-insights',
        voicePreview: 'POST /api/voice-preview'
      }
    });
  });

  return app;
}
