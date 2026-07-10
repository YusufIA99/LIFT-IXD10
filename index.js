import { createApp } from './server/app.js';

const PORT = process.env.PORT || 3001;
const app = createApp();

app.listen(PORT, () => {
  console.log('=================================');
  console.log('LIFT Server Started');
  console.log('Listening & Inclusion Facilitation Tool');
  console.log('=================================');
  console.log(`Port: ${PORT}`);
  console.log(`Time: ${new Date().toLocaleString()}`);
  console.log('Endpoints:');
  console.log(`  - GET  http://localhost:${PORT}/`);
  console.log(`  - GET  http://localhost:${PORT}/api/health`);
  console.log(`  - POST http://localhost:${PORT}/api/transcribe`);
  console.log(`  - POST http://localhost:${PORT}/api/respond`);
  console.log(`  - POST http://localhost:${PORT}/api/participant-insights`);
  console.log(`  - POST http://localhost:${PORT}/api/voice-preview`);
  console.log('=================================\n');
});
