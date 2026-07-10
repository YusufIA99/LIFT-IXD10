import express from 'express';
import fs from 'fs/promises';
import { getLanguageConfig, getLanguageKey } from '../config/language.js';
import { createAiResponse } from '../services/aiResponseService.js';
import { extractFileText } from '../services/fileTextService.js';
import { getClientErrorResponse } from '../utils/apiErrors.js';
import { parseAttendeeCount } from '../utils/request.js';

export function createRespondRouter(upload) {
  const router = express.Router();

  router.post('/respond', upload.single('contextFile'), async (req, res) => {
    const contextFile = req.file;

    try {
      const {
        transcript = '',
        voice = 'alloy',
        attendeeCount: attendeeCountRaw,
        pastAiResponses: pastAiResponsesRaw
      } = req.body;
      const selectedLanguage = getLanguageKey(req.body?.language);
      const replyLanguage = getLanguageConfig(selectedLanguage).label;
      const attendeeCount = parseAttendeeCount(attendeeCountRaw);
      let contextText = '';

      // The client posts pastAiResponses as a JSON-encoded string array of
      // the most-recent LIFT replies. Be defensive — drop the value silently
      // if parsing fails so a malformed payload still produces a usable reply.
      let pastAiResponses = [];
      if (pastAiResponsesRaw) {
        try {
          const parsed = JSON.parse(pastAiResponsesRaw);
          if (Array.isArray(parsed)) {
            pastAiResponses = parsed.filter((reply) => typeof reply === 'string' && reply.trim());
          }
        } catch (parseError) {
          console.warn('Could not parse pastAiResponses:', parseError.message);
        }
      }

      console.log('=== AI Response Request ===');
      console.log('Transcript length:', transcript?.length || 0);
      console.log('Voice:', voice);
      console.log('Reply language:', replyLanguage);
      console.log('Attendee count:', attendeeCount);
      console.log('Context file received:', contextFile ? 'YES' : 'NO');

      if (contextFile) {
        console.log('File details:', {
          name: contextFile.originalname,
          size: contextFile.size,
          mimetype: contextFile.mimetype,
          path: contextFile.path
        });
        console.log('Extracting text from context file...');
        contextText = await extractFileText(contextFile.path, contextFile.originalname);
        console.log('Extracted text length:', contextText?.length || 0);

        if (contextText) {
          console.log('Context successfully added to prompt');
        } else {
          console.log('WARNING: No text extracted from file');
        }
      }

      const response = await createAiResponse({
        transcript,
        attendeeCount,
        contextText,
        replyLanguage,
        voice,
        pastAiResponses
      });

      console.log('Response complete');
      console.log('=========================\n');

      res.json(response);
    } catch (error) {
      console.error('Response error:', error);
      console.error('Error stack:', error.stack);
      const clientError = getClientErrorResponse(error, 'Failed to create AI response');
      res.status(clientError.status).json(clientError.body);
    } finally {
      if (contextFile?.path) {
        await fs.unlink(contextFile.path).catch((error) => {
          console.warn('Could not clean up temporary context file:', error.message);
        });
        console.log('Temporary context file cleaned up');
      }
    }
  });

  return router;
}
