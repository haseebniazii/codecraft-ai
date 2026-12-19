<div align="center">

# CodeCraft AI

### Build working apps from a single prompt

**Describe the app. The agent plans it, writes the code, and shows a live preview.**

A full-stack AI web application that turns a plain-language idea into a working project with HTML, CSS and JavaScript files.

[![Live App](https://img.shields.io/badge/Live_App-Visit_CodeCraft_AI-7C5CFF?style=for-the-badge&logo=vercel&logoColor=white)](https://codecraft-ai-khaki.vercel.app/)
[![GitHub](https://img.shields.io/badge/GitHub-Source_Code-181717?style=for-the-badge&logo=github)](https://github.com/haseebniazii/codecraft-ai)

<br />

![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-Backend-009688?logo=fastapi&logoColor=white)
![LangGraph](https://img.shields.io/badge/LangGraph-Agent_Workflow-1C3C3C?logo=langchain&logoColor=white)
![Groq](https://img.shields.io/badge/Groq-LLM_Inference-F55036?logo=groq&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-Vanilla-F7DF1E?logo=javascript&logoColor=black)
![HTML5](https://img.shields.io/badge/HTML5-Frontend-E34F26?logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-Responsive_UI-1572B6?logo=css3&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-Live_Demo-000000?logo=vercel&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-green)

</div>

---

## 🌐 Live Website

**Website:** https://codecraft-ai-khaki.vercel.app/  
**GitHub repository:** https://github.com/haseebniazii/codecraft-ai

> **Important:** The Vercel website shows the CodeCraft AI interface. On Vercel, the Generate button will not finish a build, because serverless functions time out and cannot keep files during a request. To generate projects, run the app on a long-running host with a writable disk (see [Deployment](#-deployment)).

## 📌 About the Project

**CodeCraft AI** is an AI software engineer. You write what you want in a chat box. Three AI agents then work in a chain to build it:

1. **Planner** — converts your idea into a complete project plan (tech stack, files, features).
2. **Architect** — turns the plan into ordered tasks, one per file, with exact names for ids, classes and functions.
3. **Coder** — writes each file with tools like `write_file` and `read_file`.

The backend is a **FastAPI** server. The frontend is a **single-page app** built with plain HTML, CSS and JavaScript. It shows a chat on the left, and the generated code and live preview on the right. You can read each file, copy it, download it, or download the whole project as a ZIP.

## ✨ Key Features

| Feature | What it does |
| --- | --- |
| 💬 **Chat interface** | Type a prompt and watch the agent work step by step. |
| 🧠 **Three-agent pipeline** | Planner, architect and coder work in a LangGraph flow. |
| 📝 **Live code view** | See every generated file with a file tab list. |
| 👁️ **Live preview** | The generated app opens in an embedded preview right beside the code. |
| 📥 **File download** | Download one file, or the full project as `codecraft-project.zip`. |
| 📋 **Copy code** | Copy the selected file to the clipboard with one click. |
| 🗂️ **Split view** | View code and preview together, or switch to code-only / preview-only. |
| ⚡ **Live job status** | The chat shows "Planning…", "Writing files…" and "Done!" messages. |
| 🔁 **Rate-limit handling** | Automatic wait and retry when the model hits a rate limit. |
| 📱 **Responsive UI** | Works on desktop and mobile screens. |
| 🔌 **REST API** | Swagger docs available at `/docs`. |

## 🔄 How CodeCraft AI Works

```text
            User types a prompt in the chat
                         │
                         ▼
                   POST /api/generate
                         │
                         ▼
              FastAPI starts a job (202)
                         │
                         ▼
               LangGraph agent pipeline
                         │
        ┌────────────────┼────────────────┐
        ▼                ▼                ▼
     Planner         Architect          Coder
   (Plan model)    (TaskPlan model)  (writes files)
        │                │                │
        └────────────────┼────────────────┘
                         ▼
             generated_project/ folder
                         │
                         ▼
          /api/jobs/{id} polled by the UI
                         │
        ┌────────────────┼────────────────┐
        ▼                ▼                ▼
   Chat status      Code viewer     Live preview
                                     (/preview/)
```

## 🧠 The AI Agent

| Agent | Input | Output |
| --- | --- | --- |
| Planner | Your prompt | Project name, tech stack, file list, features |
| Architect | The plan | Ordered tasks with a contract for every file |
| Coder | One task at a time | Complete files written to disk |

**Model:** `openai/gpt-oss-120b` on **Groq**, called through `langchain-groq`.

Prompts are kept short and strict, so the JSON output stays valid. For a simple prompt like *"Build a colorful modern todo app in HTML, CSS and JavaScript"*, the agent plans and writes a small frontend app: `index.html`, `styles.css` and `app.js`.

## 🛠️ Technology Stack

| Layer | Technologies |
| --- | --- |
| Frontend | HTML5, CSS3, Vanilla JavaScript |
| Backend | Python, FastAPI, Pydantic, Uvicorn |
| AI agents | LangGraph, LangChain, langchain-groq, Groq API |
| Live demo | Vercel (website interface) |
| Full app hosting | Any long-running Python host with a writable disk (for example Render) |
| Version control | Git and GitHub |

No React, Node.js build step or frontend framework is required.

## 📁 Project Structure

```text
codecraft-ai/
│
├── main.py                    # CLI entry point for the agent
├── pyproject.toml             # Dependencies and package config
├── README.md
├── .env                       # GROQ_API_KEY (not committed)
│
├── agent/                     # AI agent
│   ├── graph.py               # Planner → architect → coder graph, retry logic
│   ├── prompts.py             # Prompts for all three agents
│   ├── states.py              # Plan, TaskPlan, CoderState models
│   └── tools.py               # read_file, write_file, list_files
│
├── app/                       # FastAPI backend
│   ├── main.py                # App setup, /preview and frontend mount
│   ├── routes.py              # /api/generate, /api/jobs, /api/files
│   └── schemas.py             # Request and response models
│
├── frontend/                  # CodeCraft AI website
│   ├── index.html             # Chat + code + preview page
│   ├── styles.css             # Dark responsive theme
│   └── app.js                 # Chat flow, polling, code view, ZIP download
│
└── generated_project/         # Agent writes the generated files here
```

## ⚙️ Run Locally

### 1. Clone the repository

```bash
git clone https://github.com/haseebniazii/codecraft-ai.git
cd codecraft-ai
```

### 2. Create and activate a virtual environment

**Windows (PowerShell):**

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
```

**macOS / Linux:**

```bash
python3 -m venv .venv
source .venv/bin/activate
```

### 3. Install dependencies

```bash
python -m pip install -e .
```

### 4. Add your Groq API key

Create a `.env` file in the project root:

```env
GROQ_API_KEY=your_groq_api_key_here
```

Get a free key from [console.groq.com](https://console.groq.com/).

### 5. Start the app

```bash
python -m uvicorn app.main:app --reload
```

Open:

| Page | URL |
| --- | --- |
| CodeCraft AI website | http://127.0.0.1:8000/ |
| Live preview of generated app | http://127.0.0.1:8000/preview/ |
| Swagger API documentation | http://127.0.0.1:8000/docs |
| API health check | http://127.0.0.1:8000/api/health |

### Optional: run the agent from the terminal

```bash
python main.py
```

## 🔌 REST API Endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/` | CodeCraft AI frontend |
| `GET` | `/preview/` | Live preview of the generated project |
| `GET` | `/api/health` | Server status and busy flag |
| `POST` | `/api/generate` | Start a new generation job |
| `GET` | `/api/jobs/{job_id}` | Get job status, name, files and error |
| `GET` | `/api/files` | List generated project files |
| `GET` | `/api/files/{path}` | Get the content of one file |
| `GET` | `/docs` | Swagger UI |

### Generate a project

**Request:** `POST /api/generate` → returns `202`

```json
{
  "prompt": "Build a colorful modern todo app in HTML, CSS and JavaScript",
  "recursion_limit": 100
}
```

**Response:**

```json
{
  "job_id": "8fdecc52501c",
  "status": "queued"
}
```

### Check job status

**Request:** `GET /api/jobs/8fdecc52501c`

**Response (when finished):**

```json
{
  "job_id": "8fdecc52501c",
  "status": "done",
  "prompt": "Build a colorful modern todo app in HTML, CSS and JavaScript",
  "name": "ColorfulTodoApp",
  "files": ["app.js", "index.html", "styles.css"],
  "error": null
}
```

Job status values: `queued`, `running`, `done`, `failed`.

**Input rules**

- `prompt` must be 5 to 4000 characters.
- `recursion_limit` must be between 10 and 500.
- Only one job runs at a time. A second request returns HTTP `409`.
- Jobs stay in memory for one hour after they finish, and are lost on server restart.
- A file path outside the project returns HTTP `400`; a missing file returns HTTP `404`.

## ☁️ Deployment

### Vercel (live website)

The public website is hosted on Vercel: https://codecraft-ai-khaki.vercel.app/

Add the environment variable `GROQ_API_KEY` in the Vercel project settings for both Production and Preview, then redeploy.

Vercel is good for the interface only. A full generation needs a **long-running server** with a writable disk:

- One generation can take 30–120 seconds.
- The agent writes files into `generated_project/` at runtime.
- Jobs are stored in server memory.
- Vercel serverless functions stop after the response and cannot keep files during a request.

### Render.com (full app, recommended for Generate)

1. Push the project to GitHub.
2. On Render, choose **New → Web Service** and select the repository.
3. Set **Runtime** to `Python`.
4. Set **Build Command** to `pip install -e .`.
5. Set **Start Command** to `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
6. Add the environment variable `GROQ_API_KEY` with your key.
7. Deploy.

When the Render URL is ready, add it to the top of this README as the live app link.

## 🧪 Testing and Troubleshooting

| Issue | What to check |
| --- | --- |
| `GROQ_API_KEY` error | Add `GROQ_API_KEY` in the host's environment variables, or in `.env` locally. |
| HTTP `429` rate limit | Groq free tier allows 8000 tokens per minute. The agent waits and retries automatically. |
| HTTP `409` | A job is already running. Wait for it to finish. |
| HTTP `500` on Vercel | Make sure the latest code is deployed and `GROQ_API_KEY` is set for Production. |
| Job says `failed` | Open the chat error text. It shows the exact exception message. |
| Preview is blank | Click **Refresh**, and make sure the generated project has an `index.html`. |
| Old files in preview | Delete the extra files in `generated_project/` and generate again. |
| Job lost after restart | Jobs are in memory only. Start a new job. |
| `uvicorn` is blocked on Windows | Use `python -m uvicorn app.main:app --reload` instead. |

## 📚 What I Learned

- Building a multi-agent workflow with LangGraph and LangChain.
- Using structured output and tool calling with a Groq-hosted model.
- Handling rate limits with waits and automatic retries.
- Writing safe file tools that stay inside the project folder.
- Designing a FastAPI backend with background jobs and polling.
- Building a single-page chat UI with vanilla JavaScript.
- Creating a live in-browser preview and a ZIP download in plain JavaScript.
- Deploying a web app and debugging serverless limits.

## 🚀 Future Improvements

Potential extensions (not part of the current release):

- Support for backend apps (FastAPI, Flask, Express) with a run button.
- Streaming agent steps to the chat in real time.
- Multiple projects with a sidebar of past builds.
- Edit an existing project with follow-up prompts.
- Persistent job storage and a database.
- User accounts and saved projects.
- Syntax highlighting in the code viewer.
- One-click deploy for generated apps.

## 👨‍💻 Author

**Haseeb Khan**  
Computer Science student interested in Python, Machine Learning, AI, and full-stack development.

- **GitHub:** [@haseebniazii](https://github.com/haseebniazii)
- **Project:** [codecraft-ai](https://github.com/haseebniazii/codecraft-ai)

## 📜 License

Released under the **MIT License**. See the `LICENSE` file for details.

---

<div align="center">
  <b>CodeCraft AI — From a sentence to an app.</b>
  <br />
  <sub>Built with Python, FastAPI, LangGraph, Groq, HTML, CSS, and JavaScript.</sub>
  <br /><br />
  ⭐ If this project is useful, consider starring the repository.
  <br /><br />
  <a href="https://codecraft-ai-khaki.vercel.app/">🌐 Visit CodeCraft AI</a>
</div>
