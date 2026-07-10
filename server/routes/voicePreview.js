import express from 'express';
import { getLanguageConfig, getLanguageKey } from '../config/language.js';
import { createVoicePreview } from '../services/voicePreviewService.js';
import { getClientErrorResponse } from '../utils/apiErrors.js';

export function createVoicePreviewRouter() {
  const router = express.Router();

  router.post('/voice-preview', async (req, res) => {
    try {
      const { voice = 'alloy', language = 'en' } = req.body ?? {};
      const selectedLanguage = getLanguageKey(language);
      const languageConfig = getLanguageConfig(selectedLanguage);

      console.log('=== Voice Preview Request ===');
      console.log('Voice:', voice);
      console.log('Language:', languageConfig.label);

      const preview = await createVoicePreview({
        voice,
        previewText: languageConfig.previewText
      });

      res.json(preview);
    } catch (error) {
      console.error('Voice preview error:', error);
      const clientError = getClientErrorResponse(error, 'Failed to create voice preview');
      res.status(clientError.status).json(clientError.body);
    }
  });

  return router;
}
