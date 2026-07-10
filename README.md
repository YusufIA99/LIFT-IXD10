# LIFT — Listening & Inclusion Facilitation Tool

LIFT is a voice-based AI facilitator for Problem-Based Learning (PBL) groups. It listens to a group discussion, transcribes it, offers spoken facilitation, and visualises participation patterns so quieter group members are more visible and better supported.

## Abstract

This study explores how a voice-based AI facilitator can support verbal participation in quiet Problem-Based Learning groups. Using Design Science Research, we developed and evaluated LIFT, a prototype that listens to group discussions, provides spoken facilitation, and visualises participation patterns.

LIFT was tested with three PBL groups involving seven master's students and evaluated through thematic analysis of transcripts and debrief interviews. Findings show that participants accepted LIFT as a facilitator, valued its reflective summaries, and did not find participation visibility overly exposing. However, verbal interventions inviting quieter members were not fully tested. The study contributes design principles for future voice-based AI facilitation tools for collaboration.

## Features

- **Live transcription** — audio from the group discussion is captured and transcribed.
- **Spoken AI facilitation** — LIFT generates and speaks back reflective summaries and prompts, informed by the transcript, attendee count, and optional session context (uploaded documents).
- **Participation analytics** — visualises speaking patterns across the group to surface who has and hasn't been heard from.
- **Voice preview** — lets facilitators preview available AI voices before a session.
- **Multi-language support** — facilitation responses can be generated in different languages.

## Tech stack

- **Client:** React 19 + Vite
- **Server:** Node.js (Express 5)
- **AI:** OpenAI API (transcription, chat, and text-to-speech)
- File parsing for session context: `mammoth` (Word), `pdfreader` / `pdf-lib` (PDF)

## Project structure

```
client/     React frontend (setup, meeting, insights, and log pages)
server/     Express backend
  routes/     API endpoints (transcribe, respond, participant-insights, voice-preview, health)
  services/   Business logic (AI responses, transcription, file text extraction, participant insights)
  prompts/    System and response prompt templates
  config/     OpenAI client and language configuration
index.js    Server entry point
```

## Getting started

### Prerequisites

- Node.js 18+
- An [OpenAI API key](https://platform.openai.com/api-keys)

### Backend setup

```bash
npm install
cp .env.example .env
# then edit .env and set OPENAI_API_KEY to your own key
npm run dev
```

The server starts on `http://localhost:3001` by default (see `PORT` in `.env`).

### Frontend setup

```bash
cd client
npm install
npm run dev
```

The client expects the API to be reachable at `http://localhost:3001`.

## API endpoints

| Method | Endpoint                      | Description                                   |
| ------ | ------------------------------ | ---------------------------------------------- |
| GET    | `/api/health`                  | Health check                                   |
| POST   | `/api/transcribe`               | Transcribe uploaded audio                      |
| POST   | `/api/respond`                  | Generate a spoken AI facilitation response      |
| POST   | `/api/participant-insights`     | Generate participation analytics               |
| POST   | `/api/voice-preview`            | Preview an AI voice                            |

## Notes

This repository contains the application code only. Study data (audio recordings, transcripts, and interview material from the evaluation) is not included for participant privacy.
