# CodeCraft AI

Generate a working project from a text prompt with a LangGraph agent (planner -> architect -> coder).
The web app shows a chat, the generated code, a live preview, and file downloads.

## Setup

1. Install dependencies:

   ```bash
   pip install -e .
   ```

2. Create a `.env` file with your Groq API key:

   ```
   GROQ_API_KEY=your_key_here
   ```

## Run

CLI:

```bash
python main.py
```

API server:

```bash
uvicorn app.main:app --reload
```

Then open `http://localhost:8000/preview/` to see the generated project.
