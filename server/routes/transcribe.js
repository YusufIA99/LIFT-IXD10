import express from 'express';
import fs from 'fs/promises';
import { getLanguageConfig, getLanguageKey } from '../config/language.js';
import { transcribeAudioFile } from '../services/transcriptionService.js';
import { getClientErrorResponse } from '../utils/apiErrors.js';
import { parseAttendeeCount } from '../utils/request.js';

export function createTranscribeRouter(upload) {
  const router = express.Router();

  router.post('/transcribe', upload.single('audio'), async (req, res) => {
    const audioFile = req.file;

    try {
      console.log('=== Transcription Request ===');
      const selectedLanguage = getLanguageKey(req.body?.language);
      const languageConfig = getLanguageConfig(selectedLanguage);
      const attendeeCount = parseAttendeeCount(req.body?.attendeeCount);

      if (!audioFile) {
        console.error('No audio file provided');
        return res.status(400).json({ error: 'No audio file provided' });
      }

      console.log('Audio file received:', {
        name: audioFile.originalname,
        size: audioFile.size,
        mimetype: audioFile.mimetype
      });
      console.log('Expected language:', languageConfig.label);
      console.log('Expected attendees for diarization:', attendeeCount);

      const transcription = await transcribeAudioFile({
        audioFile,
        languageConfig,
        attendeeCount
      });

      console.log('Transcription successful:', `${transcription.text.substring(0, 100)}...`);
      console.log('Detected speakers:', Array.from(new Set(transcription.segments.map(segment => segment.speaker))).join(', ') || 'none');

      res.json(transcription);
    } catch (error) {
      console.error('Transcription error:', error);
      const clientError = getClientErrorResponse(error, 'Failed to transcribe audio');
      res.status(clientError.status).json(clientError.body);
    } finally {
      if (audioFile?.path) {
        await fs.unlink(audioFile.path).catch((error) => {
          console.warn('Could not clean up temporary audio file:', error.message);
        });
      }
      console.log('Temporary audio file cleaned up');
      console.log('=========================\n');
    }
  });

  return router;
}
