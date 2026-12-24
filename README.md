# DataPilot — Autonomous AI Data Analyst

**An AI-powered, full-stack data analysis platform that transforms raw CSV datasets into actionable insights through automated profiling, natural-language querying, exploratory data analysis, and intelligent investigations.**

[Live Application](https://data-pilot-opal.vercel.app/login) | [GitHub Repository](https://github.com/KalyaniVankoju/DataPilot)

---

## Overview

DataPilot is a full-stack AI data analyst designed to simplify the end-to-end data analysis workflow.

Instead of manually writing SQL, generating visualizations, and examining datasets column by column, users can upload a CSV file, explore its structure, ask questions in natural language, and discover insights through an interactive workspace.

The platform combines traditional statistical analysis with LLM-powered reasoning using Google Gemini.

---

## Core Features

### Dataset Management
- CSV upload with support for datasets with or without headers.
- File validation with a 50 MB upload limit.
- Persistent dataset storage using PostgreSQL.
- Dataset preview, search, retrieval, and deletion.
- User-specific dataset management.

### Automated Data Profiling
- Row and column statistics.
- Missing-value and duplicate-row detection.
- Column data type identification.
- Statistical summaries and semantic column classification.
- Candidate key and relationship identification.

### AI Analyst
- Ask questions about datasets using natural language.
- Generate SQL queries using Google Gemini.
- Validate generated SQL before execution.
- Interpret query results in natural language.
- Automatically attempt SQL correction when necessary.

### Exploratory Data Analysis (EDA)
- Interactive dataset exploration.
- Numeric and categorical analysis.
- Distribution analysis.
- Correlation analysis.
- Interactive charts and visualizations.

### AI Investigations
- Multi-step dataset investigations.
- AI-generated investigation plans.
- Evidence collection through analytical queries.
- Consolidated investigation reports.

### Data Quality Analysis
- Missing-value and duplicate detection.
- Dataset quality assessment.
- Identification of potential data issues.
- AI-generated data quality recommendations.

### AI Insights and Reporting
- Automated insight discovery.
- Statistical validation of generated insights.
- Data-driven recommendations.
- Export insights in JSON and PDF formats.

### Authentication
- User registration and login.
- Email OTP verification.
- Authenticated access to datasets and analysis features.
- User-specific data isolation.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite |
| Styling | Tailwind CSS, Lucide React |
| Visualization | Recharts |
| Backend | Python, FastAPI |
| Data Processing | Pandas, NumPy |
| Database | PostgreSQL, SQLAlchemy |
| AI Integration | Google Gemini API |
| SQL Processing | SQLGlot |
| Database Migrations | Alembic |
| Report Export | jsPDF, JSON |
| Email | Gmail API |
| Testing | Pytest |
| Deployment | Vercel, Render, Neon |

---

## System Architecture

```text
                  User
                   |
                   v
          React + TypeScript
          Interactive Workspace
                   |
                   v
             FastAPI Backend
                   |
       +-----------+-----------+
       |           |           |
       v           v           v
   Dataset      Analysis    AI Services
  Management    Services    (Gemini)
       |           |           |
       +-----------+-----------+
                   |
                   v
               PostgreSQL
```

### Analysis Workflow

1. The user uploads a CSV dataset.
2. The backend validates and processes the file.
3. Dataset profiling and schema intelligence identify its structure.
4. The dataset is stored in PostgreSQL.
5. Users explore the dataset through EDA and quality analysis.
6. Natural-language questions are processed using Gemini.
7. Generated SQL is validated and executed in a read-only context.
8. Results are interpreted and presented through the frontend.
9. Users can generate investigations and export insights.

---

## SQL Validation and Execution

DataPilot incorporates a controlled query execution pipeline for AI-generated SQL.

- SELECT-only query validation.
- SQL parsing using SQLGlot.
- Restricted SQL operations and functions.
- Read-only database execution.
- Query result limits.
- Query execution timeouts.
- SQL correction for invalid generated queries.

This design helps constrain AI-generated queries before they interact with stored datasets.

---

## Project Structure

```text
DataPilot/
|
|-- backend/
|   |-- app/
|   |   |-- routers/
|   |   |-- repositories/
|   |   |-- services/
|   |   |-- main.py
|   |   |-- database.py
|   |   |-- models.py
|   |   |-- schemas.py
|   |   |-- auth.py
|   |   |-- dependencies.py
|   |
|   |-- migrations/
|   |-- test_*.py
|
|-- frontend/
|   |-- public/
|   |-- src/
|   |   |-- assets/
|   |   |-- components/
|   |   |-- context/
|   |   |-- layouts/
|   |   |-- pages/
|   |   |-- services/
|   |   |-- App.tsx
|   |   |-- main.tsx
|   |
|   |-- package.json
|   |-- vite.config.ts
|
|-- alembic.ini
|-- requirements.txt
|-- README.md
```

---

## Running Locally

### Prerequisites

- Python
- Node.js and npm
- PostgreSQL
- Google Gemini API access
- Email service credentials for OTP verification

### 1. Clone the Repository

```bash
git clone https://github.com/KalyaniVankoju/DataPilot.git
cd DataPilot
```

### 2. Set Up the Backend

Create and activate a Python virtual environment.

```bash
python -m venv .venv
```

Windows:

```bash
.venv\Scripts\activate
```

Linux/macOS:

```bash
source .venv/bin/activate
```

Install the dependencies:

```bash
pip install -r requirements.txt
```

### 3. Configure Environment Variables

Create a `.env` file inside the `backend` directory.

Configure the PostgreSQL connection:

```env
DATABASE_URL=your_postgresql_connection_string
```

Also configure the required Gemini, authentication, and email service environment variables according to your local credentials.

Never commit your `.env` file or API credentials to GitHub.

### 4. Apply Database Migrations

From the project root:

```bash
alembic upgrade head
```

### 5. Start the Backend

```bash
python -m uvicorn app.main:app --reload --app-dir backend
```

Backend URL:

```text
http://127.0.0.1:8000
```

FastAPI documentation:

```text
http://127.0.0.1:8000/docs
```

### 6. Start the Frontend

Open another terminal from the project root.

```bash
cd frontend
npm install
npm run dev
```

Open:

```text
http://localhost:5173
```

Ensure the frontend API configuration points to the local backend.

---

## Testing

The backend includes automated tests covering major analytical and application workflows, including:

- Dataset profiling
- Data quality analysis
- SQL validation
- Natural-language querying
- Exploratory data analysis
- Investigation planning and execution
- Evidence collection
- Authentication

Run the backend tests from the project root:

```bash
python -m pytest backend
```

---

## Deployment

| Component | Hosting Platform |
|---|---|
| Frontend | Vercel |
| Backend | Render |
| PostgreSQL | Neon |

**Live Application:**  
https://data-pilot-opal.vercel.app/login

---

## Future Improvements

- Docker and Docker Compose containerization.
- Additional dataset formats such as Excel and Parquet.
- Advanced statistical analysis.
- Automated data cleaning workflows.
- Customizable analytical dashboards.

---

## Author

**Kalyani Vankoju**

Computer Science and Engineering  
Full-Stack Development | Backend Engineering | AI and Data Science

[GitHub](https://github.com/KalyaniVankoju)

---

*DataPilot brings data ingestion, statistical analysis, AI reasoning, and interactive visualization into a single analytical workspace.*
