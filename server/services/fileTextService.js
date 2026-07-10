import fs from 'fs/promises';
import path from 'path';
import mammoth from 'mammoth';

export async function extractFileText(filePath, originalFilename = '') {
  const ext = path.extname(originalFilename || filePath).toLowerCase();

  console.log(`Attempting to extract text from ${ext} file...`);

  try {
    if (ext === '.txt' || ext === '.md') {
      const text = await fs.readFile(filePath, 'utf-8');
      console.log(`Successfully extracted ${text.length} characters from text file`);
      return text;
    }

    if (ext === '.pdf') {
      try {
        const { PdfReader } = await import('pdfreader');

        return new Promise((resolve, reject) => {
          let text = '';
          let lastY = 0;

          new PdfReader().parseFileItems(filePath, (err, item) => {
            if (err) {
              console.error('PDF parsing error:', err);
              reject(err);
            } else if (!item) {
              console.log(`Successfully extracted ${text.length} characters from PDF`);
              resolve(text);
            } else if (item.text) {
              if (item.y !== lastY) {
                text += '\n';
                lastY = item.y;
              }
              text += `${item.text} `;
            }
          });
        });
      } catch (pdfErr) {
        console.error('PDF parsing not available:', pdfErr.message);
        console.error('Make sure pdfreader is installed: npm install pdfreader');
        return '';
      }
    }

    if (ext === '.docx') {
      const result = await mammoth.extractRawText({ path: filePath });
      console.log(`Successfully extracted ${result.value.length} characters from DOCX`);
      return result.value;
    }

    console.log(`Unsupported file type: ${ext}`);
    return '';
  } catch (error) {
    console.error('Error extracting file text:', error);
    return '';
  }
}
