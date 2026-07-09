# <p align="center"><img src="./public/logo.png" alt="Scribea Logo" width="160" height="auto" /></p>

# <p align="center">SCRIBEA</p>

### <p align="center">**Bespoke Meeting & Lecture Intelligence Hub**</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js" />
  <img src="https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white" alt="TailwindCSS" />
  <img src="https://img.shields.io/badge/LLama_3.3_70B-orange?style=for-the-badge" alt="Llama 3.3" />
  <img src="https://img.shields.io/badge/License-MIT-green?style=for-the-badge" alt="MIT License" />
</p>

---

## 📝 Introduction

**Scribea** is an open-source, highly polished, premium classroom and meeting intelligence hub. It empowers students, researchers, and professionals to record lecture audio directly from their microphone or system, transcribe spoken speech in real-time, and automatically compile study notes, flashcards, interactive quizzes, and beautiful conceptual mind maps powered by advanced AI models.

Inspired by premium productivity tools like **Linear**, **Notion**, and **Stripe**, Scribea features a handcrafted Obsidian dark theme with brushed-silver accents and smooth animations, giving users a world-class workspace to organize their educational material.

---

## 🧭 Table of Contents

- [Features](#-features)
- [Screenshots & Demo](#-screenshots--demo)
- [Tech Stack & Rationale](#-tech-stack--rationale)
- [Project Architecture](#-project-architecture)
- [Data Flow & Workflows](#-data-flow--workflows)
- [Folder Structure](#-folder-structure)
- [Installation Guide](#-installation-guide)
- [Environment Variables](#-environment-variables)
- [Local Development & Build](#-local-development--build)
- [API Documentation](#-api-documentation)
- [Performance & Security](#-performance--security)
- [Troubleshooting & FAQ](#-troubleshooting--faq)
- [Roadmap & Contributing](#-roadmap--contributing)
- [License & Author](#-license--author)

---

## ✨ Features

<details>
<summary><b>🎙️ Audio Recording & Real-time Transcription</b></summary>

- **Dual Mode Capture**: Support for recording from the system microphone or internal desktop audio.
- **Live Local Transcription**: Implements the browser-native Web Speech API for low-latency, offline-capable live text streaming.
- **Multi-lingual Support**: Pre-configured for English (India) and Hindi/Hinglish speech variations, ensuring natural slang transcription.
</details>

<details>
<summary><b>🧠 AI Study Notes & Summaries</b></summary>

- **Executive & Detailed Summaries**: Condenses hours of audio into short summaries and detailed logs.
- **Professional Layout**: Formats technical terms, definitions, and formulas using high-density Markdown blocks.
- **Exam Notes**: Detects and logs exam-relevant content (e.g., phrases like *"yaad rakhna"*, *"this is important"*).
</details>

<details>
<summary><b>📚 Flashcards & Concept Maps</b></summary>

- **Interactive Flashcards**: Automated question-answer cards with 3D flip card animations to boost memory retention.
- **Concept & Mind Maps**: Generates visual conceptual trees using Mermaid.js flowcharts to map complicated topic relationships.
</details>

<details>
<summary><b>💬 AI Chat Copilot</b></summary>

- **RAG-Powered Chat**: Ask questions directly about specific lectures, extract hidden concepts, or generate mock practice problems.
- **Global Library Chat**: Ask questions across your entire library of lectures to link concepts between different courses.
</details>

<details>
<summary><b>⚙️ Custom API Settings & Safety</b></summary>

- **Custom API Key Support**: Users can insert their custom Groq/LLM keys directly into the app settings.
- **Secure Storage**: Private keys are stored locally in the browser's `localStorage` and are never saved on external servers.
</details>

---

## 📸 Screenshots & Demo

### 💻 Interface Preview
<p align="center">
  <img src="./public/logo.png" alt="Scribea Workspace" width="600" />
</p>

> [!TIP]
> Visit the [Walkthrough Artifact](file:///C:/Users/dell/.gemini/antigravity-ide/brain/ca3df676-33af-4d3f-9728-5e6c4274a054/walkthrough.md) in your local client to view active verification screenshots and video recording of the working application.

---

## 🛠️ Tech Stack & Rationale

| Technology | Rationale |
| :--- | :--- |
| **Next.js 16 (Turbopack)** | Chosen for its robust App Router layout system, fast compilation speeds, and dynamic serverless API routing endpoints. |
| **React 19** | Powers the client-side state machine, context providers, and dynamic interactive rendering elements (transcriptions, flashcards). |
| **Vanilla CSS** | Standardized CSS variables and customized utility tokens allow absolute control over glassmorphic overlays, card micro-animations, and the dark silver obsidian design. |
| **Web Speech API** | Free, browser-native client-side API that avoids incurring costly server-side transcription rates for continuous hours of lectures. |
| **Groq LLM (Llama 3.3)** | Ultra-fast inference speeds (exceeding 300 tokens/sec) allow quizzes, notes, and mindmaps to be compiled in seconds rather than minutes. |
| **IndexedDB** | Keeps lecture libraries persistent local-first in the user's browser, preventing database management overhead. |

---

## 🏗️ Project Architecture

```mermaid
graph TD
    User([User Client]) --> |Web Speech API| Speech[Local SpeechRecognition]
    User --> |Audio Capture| Recorder[Browser MediaRecorder]
    Speech --> |Live Text Stream| DB[(Local IndexedDB)]
    
    subgraph Client-Side Context
        DB <--> |Sync state| UI[React UI Interface]
        Settings[localStorage API Keys] --> |Headers: x-custom-groq-api-key| Fetch[API Fetch Wrapper]
    end

    subgraph Next.js API Middleware
        Fetch --> |Request Router| Routes[API Routes]
        Routes --> |Fallback if Header Empty| Env[process.env.GROQ_API_KEY]
    end

    subgraph Inference Layer
        Routes --> |Request payload| Groq[Groq API endpoint]
        Groq --> |Llama 3.3 70B| Notes[Generate Notes / Mindmaps / Quizzes]
    end

    Notes --> |JSON Payload| UI
```

---

## 🔄 Data Flow & Workflows

### Audio Processing & Notes Compilation Workflow

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Page as Recording Page
    participant Rec as Web Speech API
    participant DB as IndexedDB
    participant API as Next.js API
    participant Groq as Groq Server

    User->>Page: Press "Record Lecture"
    Page->>Rec: Initialize SpeechRecognition
    Rec->>Page: Stream live text transcript
    User->>Page: Press "Stop & Save"
    Page->>DB: Save raw transcript & metadata
    Page->>API: POST /api/generate-notes (Transcript + custom keys)
    API->>Groq: Chat Completion JSON payload
    Groq-->>API: Return Structured Markdown & JSON notes
    API-->>Page: Return generated notes payload
    Page->>DB: Update lecture record with Notes
    Page->>User: Render notes, mindmaps, and flashcards!
```

---

## 📁 Folder Structure

```text
SCRIBEA
├── public/                 # Static assets, logos, and favicons
│   ├── logo.png            # Main branding logo
│   ├── logo-icon.png       # Standalone logo icon symbol
│   └── logo-text.png       # Styled brand name image
├── src/
│   ├── app/                # Next.js App Router root folder
│   │   ├── api/            # Serverless backend routes
│   │   │   ├── chat/       # Lecture-specific chat API
│   │   │   ├── generate-*  # Quizzes, notes, and mindmap builders
│   │   │   └── global-chat/# RAG search chat across all transcripts
│   │   ├── chat/           # Global AI Assistant dashboard page
│   │   ├── lecture/[id]/   # Dynamic workspace page (detailed summaries, cards)
│   │   ├── library/        # Lecture list & directory viewer
│   │   ├── record/         # Audio recording and live transcription center
│   │   ├── globals.css     # Design tokens and theme system variables
│   │   └── layout.js       # App-wide structural layout wrapper
│   ├── components/
│   │   └── layout/         # Header and Sidebar navigation components
│   ├── context/            # React global context providers (ThemeContext)
│   └── lib/                # Database configurations & audio recorder helpers
├── .env.example            # Environment variables configuration template
├── next.config.mjs         # Next.js configuration rules
└── package.json            # Dependencies and development scripts
```

---

## 📥 Installation Guide

Follow these steps to configure Scribea on your system:

### Prerequisites
- **Node.js** (v18.0 or higher recommended)
- **npm** or **yarn**
- **Git**

### Installation Steps

1. **Clone the Repository**
   ```bash
   git clone https://github.com/ansh-build/Scribea.git
   cd Scribea
   ```

2. **Install Project Dependencies**
   ```bash
   npm install
   ```

3. **Configure Environment File**
   Duplicate `.env.example` to create `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
   Open `.env.local` and add your **Groq API Key**:
   ```env
   GROQ_API_KEY=gsk_your_groq_key_here
   ```

4. **Launch Local Server**
   ```bash
   npm run dev
   ```
   Open **http://localhost:3000** in your browser.

---

## ⚙️ Environment Variables

| Variable Name | Required | Description |
| :--- | :--- | :--- |
| `GROQ_API_KEY` | Optional | Fallback server-side API Key for Groq. If not set, users must configure their own key in Settings. |

---

## 📡 API Documentation

Scribea uses Next.js serverless route handlers. All requests must be sent as `POST` payloads with `Content-Type: application/json`.

### 1. `/api/generate-notes`
Generates detailed structured study notes from a lecture transcript.

- **Request Body**:
  ```json
  {
    "transcript": "Full text of the recorded lecture...",
    "title": "Introduction to Algorithms"
  }
  ```
- **Response**:
  ```json
  {
    "notes": {
      "quickSummary": "2-3 line summary...",
      "chapters": [
        {
          "title": "Chapter 1",
          "detailedNotes": "Markdown formatted notes..."
        }
      ]
    }
  }
  ```

### 2. `/api/chat`
Answers questions regarding the transcript of a specific lecture.

- **Request Body**:
  ```json
  {
    "message": "Explain binary search",
    "transcript": "Lecture content containing binary search explanation...",
    "chatHistory": []
  }
  ```
- **Response**:
  ```json
  {
    "reply": "Binary search works by dividing..."
  }
  ```

---

## 🔒 Performance & Security

- **Local Storage Isolation**: Any custom API keys entered by the user reside purely inside client-side local storage. Requests fetch backend routes passing this key through request headers (`x-custom-groq-api-key`), bypassing server storage entirely.
- **Client-Side Speech recognition**: Live audio stream does not get uploaded to external APIs for transcription. Browsers convert speech directly, saving massive network bandwidth and ensuring absolute meeting privacy.
- **Next.js Turbopack**: Fully optimized assets, minimizing bundle weights to load layouts in milliseconds.

---

## ❔ Troubleshooting & FAQ

#### 1. Why does my microphone not record anything?
Make sure your browser has granted microphone access permissions to `http://localhost:3000`. In Chrome/Edge, click the settings icon in the URL address bar to adjust permissions.

#### 2. The AI notes page says "Groq API key not configured"?
You need to add a Groq API Key! Either add it to `.env.local` as `GROQ_API_KEY` and restart the server, or open the **Settings** modal (gear icon at the bottom sidebar) and save your key directly.

---

## 🗺️ Roadmap & Contributing

- [ ] Support file upload (MP3/WAV/MP4) for offline processing.
- [ ] Export directly to Notion workspace.
- [ ] Generate study flashcards to Anki package formats.
- [ ] Add quiz difficulty profiles.

We welcome contributions! Please open an issue or submit a pull request if you want to help improve Scribea.

---

## 📄 License & Authors

Distributed under the **MIT License**. Created with passion by **Scribea Devs**.

Special acknowledgements to modern SaaS aesthetics and tools like **Linear** and **Raycast** for structural inspiration.
