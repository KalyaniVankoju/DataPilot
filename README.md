# DataPilot — Autonomous AI Data Analyst

**An AI-powered, full-stack data analysis platform that transforms raw CSV datasets into actionable insights through automated profiling, natural-language querying, exploratory data analysis, and intelligent investigations.**

[Live Application](https://data-pilot-opal.vercel.app/login) | [GitHub Repository](https://github.com/KalyaniVankoju/DataPilot)

---

## Overview

DataPilot is an end-to-end AI data analytics platform designed to simplify the process of exploring, understanding, and interpreting datasets.

Users can upload CSV files, assess data quality, generate visualizations, ask questions in natural language, and conduct multi-step AI-powered investigations without manually writing SQL.

The platform combines traditional data analytics with Large Language Models (LLMs), structured AI responses, and validated database queries.

## Core Features

### Dataset Management
- CSV dataset upload, preview, search, and deletion.
- User-specific dataset storage and management.
- Automated dataset profiling and column-level analysis.
- Missing value detection and data quality assessment.

### AI Analyst
- Ask questions about datasets in natural language.
- Generate and execute validated PostgreSQL queries.
- Interpret query results using Groq-powered LLMs.
- Dataset-specific suggested questions.
- View and copy generated SQL queries.

### AI Investigations
- Conduct multi-step investigations based on a user-defined objective.
- Automatically plan analytical steps.
- Execute validated queries and collect supporting evidence.
- Generate structured investigation reports with findings, limitations, and interpretations.
- Identify when an investigation cannot be fully completed.

### Exploratory Data Analysis (EDA)
- Automated statistical summaries.
- Numerical and categorical analysis.
- Distribution and correlation analysis.
- Missing value and anomaly detection.
- Interactive exploratory analysis workspace.

### Visual Explorer
- Interactive bar charts, histograms, and scatter plots.
- Recommended visualizations.
- Custom chart creation using selected dataset columns.

### AI Insights
- AI-generated executive summaries.
- Key findings and statistical observations.
- Relationship, distribution, and anomaly insights.
- Recommendations and analytical limitations.
- PDF and Markdown report exports.

### Authentication & Account Management
- User registration with email OTP verification.
- Username and password authentication.
- Google Sign-In and account linking.
- JWT-based authentication.
- Forgot password and email-based password reset.
- Account settings and management.
- Transactional email delivery using Brevo.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Backend | Python, FastAPI, SQLAlchemy |
| Database | PostgreSQL, Neon |
| AI & LLM | Groq API, GPT-OSS-120B |
| Data Analysis | Pandas, NumPy |
| Visualization | Recharts |
| SQL Processing | SQLGlot |
| Authentication | JWT, Google OAuth |
| Email Service | Brevo |
| Data Validation | Pydantic |
| Database Migrations | Alembic |
| Deployment | Vercel, Render |

## System Architecture

```mermaid
flowchart TD
    A[User] --> B[React + TypeScript Frontend]
    B --> C[FastAPI Backend]
    C --> D[Authentication & Account Management]
    C --> E[Dataset Management]
    C --> F[AI Analyst]
    C --> G[AI Investigations]
    C --> H[EDA & Visual Explorer]
    C --> I[AI Insights]

    D --> J[Google OAuth]
    D --> K[Brevo Email Service]
    E --> L[(PostgreSQL)]
    H --> L

    F --> M[Groq LLM]
    G --> M
    I --> M

    F --> N[SQL Validation]
    G --> N
    N --> O[Read-Only Query Execution]
    O --> L
```

## AI Analysis Workflow

1. The user uploads a CSV dataset.
2. DataPilot processes the dataset and stores it in PostgreSQL.
3. Automated profiling identifies column types, statistics, and data quality issues.
4. The user submits a natural-language question or investigation objective.
5. The LLM generates SQL queries or a multi-step investigation plan.
6. Generated queries are validated before execution.
7. Query results are returned and interpreted by the AI model.
8. DataPilot presents structured findings, visualizations, or analytical reports.

---

## SQL Query Validation

DataPilot incorporates safeguards for AI-generated database queries:

- Read-only SQL query execution.
- PostgreSQL-compatible SQL validation using SQLGlot.
- Query execution timeouts and result limits.
- User-specific dataset access.
- Validation of AI-generated structured responses.

## Project Structure

```text
DataPilot/
├── backend/
│   ├── app/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── models/
│   │   ├── schemas/
│   │   └── database/
│   ├── alembic/
│   ├── tests/
│   └── requirements.txt
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── layouts/
│   │   ├── context/
│   │   └── services/
│   └── package.json
│
└── README.md
```

## Local Setup

### Prerequisites

- Python
- Node.js and npm
- PostgreSQL
- Groq API key
- Google OAuth credentials
- Brevo API key

### 1. Clone the repository

```bash
git clone https://github.com/KalyaniVankoju/DataPilot.git
cd DataPilot
```

### 2. Start the backend

```bash
cd backend
python -m venv venv
```

Activate the virtual environment and install dependencies:

```bash
pip install -r requirements.txt
```

Configure the required environment variables in your local `.env` file, apply database migrations, and start the FastAPI server.

### 3. Start the frontend

```bash
cd frontend
npm install
npm run dev
```

Configure the frontend API base URL to point to the running backend.

### 4. Open the application

- Frontend: `http://localhost:5173`
- Backend API documentation: `http://localhost:8000/docs`

## Deployment

| Component | Hosting |
|---|---|
| Frontend | Vercel |
| Backend | Render |
| Database | Neon PostgreSQL |
| AI Inference | Groq |
| Transactional Emails | Brevo |

**Live Application:** https://data-pilot-opal.vercel.app/login

**Backend:** https://datapilot-8thf.onrender.com

## Future Improvements

- Support for Excel and additional data formats.
- Interactive dashboard creation.
- Multi-dataset analysis and cross-dataset investigations.
- Scheduled analytical reports.
- Dataset and report sharing.
- Docker-based deployment.

---

## Author

**Kalyani Vankoju**

B.Tech — Computer Science and Engineering  
Gokaraju Rangaraju Institute of Engineering and Technology (GRIET)

[GitHub](https://github.com/KalyaniVankoju)

---

*DataPilot — From raw data to intelligent decisions.*
