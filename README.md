# Gemini-Powered Sustainability Summarizer

## Overview

This project is a full-stack Retrieval-Augmented Generation (RAG) application for researching environmental sustainability in the software industry. It helps users collect official source links, scrape readable content, and generate two assignment-focused summaries:

- Part I: environmental impact of emerging software technologies
- Part II: sustainable solutions from major software providers such as Microsoft, Amazon, Google, and Meta

The frontend is built with React/Vite. The backend is built with Node.js, Express, LangChain, and Google Gemini.

## Features

- Discover recent official sustainability sources with Gemini.
- Accept manually pasted source URLs.
- Validate URLs before scraping. Only complete `http` and `https` HTML page URLs are accepted; PDFs are rejected.
- Scrape web pages with targeted selectors and fallback full-page loading.
- Remove common boilerplate text such as cookie, privacy, sign-in, and footer content.
- Split scraped content into semantic chunks.
- Embed chunks with `gemini-embedding-001`.
- Retrieve relevant context from an in-memory LangChain vector store.
- Generate concise markdown summaries with `gemini-flash-latest`.
- Copy generated summaries as plain text or markdown.

## Tech Stack

- Frontend: React, Vite, React-Bootstrap, Bootstrap, Axios, React Markdown
- Backend: Node.js, Express, LangChain, Cheerio loader
- AI: Google Gemini Flash and Gemini Embeddings
- Tests: Node.js built-in test runner for backend helper logic

## Project Structure

The project is organized into a decoupled client-server architecture, ensuring a clean separation of concerns between the user interface and the AI-driven retrieval logic.

### Frontend (`/client`)
Built with **React 19** and **Vite 8**, focusing on high-performance rendering and a streamlined developer experience.
- `src/App.jsx`: The core application component, managing complex state for RAG operations, discovery workflows, and real-time UI updates.
- `src/main.jsx`: Application entry point with React Strict Mode enabled.
- `src/index.css`: Global styles and custom CSS overrides for refined Markdown rendering.
- `package.json`: Manages modern dependencies including `react-bootstrap` for UI and `react-markdown` for summary display.

### Backend (`/server`)
A **Node.js** environment powered by **Express 5** and **LangChain**, orchestrating the Retrieval-Augmented Generation pipeline.
- `server.js`: The primary API server. Implements the complete RAG lifecycle: web scraping with `Cheerio`, semantic chunking, in-memory vector indexing, and grounded synthesis with Gemini.
- `server.test.js`: Suite of unit tests for critical utility functions like URL normalization and discovery parsing.
- `fetch-models.js` & `list-models.js`: Diagnostic scripts for verifying Google AI model availability and connectivity.
- `test-gemini.js`: A standalone script to validate API key permissions and basic LLM responses.
- `package.json`: Configures the ESM-based runtime and LangChain ecosystem dependencies.


## Environment Variables

Create `server/.env` from `server/.env.example`:

```env
GOOGLE_API_KEY=your_google_gemini_api_key
PORT=3000
SCRAPE_TIMEOUT_MS=15000
```

Create `client/.env` from `client/.env.example` if the backend URL changes:

```env
VITE_API_BASE_URL=http://localhost:3000
```

The root `.gitignore` excludes `.env`, `node_modules`, logs, and generated build output.

## Setup

Install backend dependencies:

```bash
cd server
npm install
```

Install frontend dependencies:

```bash
cd client
npm install
```

## Running

Start the backend:

```bash
cd server
npm run dev
```

Start the frontend in another terminal:

```bash
cd client
npm run dev
```

Open the app at:

```text
http://localhost:5173
```

## Usage

1. Paste official sustainability article/report links, or click `Find the Most Recent Articles`.
2. Click `Generate Impact Summary` for Part I.
3. Click `Generate Solutions Summary` for Part II.
4. Use `Copy Plain Text` for Word documents or `Copy Markdown` for markdown editors.

## API Endpoints

### `GET /api/health`

Verifies server status and connectivity.

### `POST /api/discover`

Finds source links for a research topic.

Request:

```json
{
  "topic": "Recent sustainability reports from major software companies"
}
```

Response:

```json
{
  "links": [
    "https://example.com/sustainability-report"
  ]
}
```

The backend asks Gemini for a JSON array of URL strings and defensively filters the result.

### `POST /api/summarize`

Scrapes, embeds, retrieves, and summarizes source links.

Request:

```json
{
  "urls": [
    "https://www.microsoft.com/en-us/corporate-responsibility/sustainability"
  ],
  "prompt": "Provide a concise one-page summary of the impact of emerging technologies to the environment."
}
```

Response:

```json
{
  "response": "**Summary of Environmental Impact**\n\n..."
}
```

Invalid URLs return `400`. Valid URLs with no readable content return `422`.

## Validation And Tests

Run frontend lint:

```bash
cd client
npm run lint
```

Run backend tests:

```bash
cd server
npm test
```

The backend tests cover URL normalization, URL list validation, and discovery output parsing.

## Notes And Limitations

- `MemoryVectorStore` is rebuilt per summarize request. This is simple and appropriate for a lab project, but a persistent vector store would be better for repeated source reuse.
- Web scraping depends on third-party site availability and page structure.
- Some modern sites may block scraping or render important content client-side.
- Discovery results are generated by Gemini and then filtered, but users should still review the selected links.
- PDF links are rejected because the current scraper is designed for HTML pages.

## Screenshots

### Part I: Environmental Impact Summary
![Environmental Impact Summary](screenshots/screenshot1.png)

### Part II: Sustainable Solutions Summary
![Sustainable Solutions Summary](screenshots/screenshot2.png)

