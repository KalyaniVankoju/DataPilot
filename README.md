# DataPilot 

**An Autonomous AI Data Analyst**

DataPilot is an intelligent data analysis platform designed to transform raw datasets into meaningful insights through automated data processing, analysis, and natural-language interaction.

## Current Features

- CSV dataset upload using FastAPI
- Header and no-header CSV support
- Dataset profiling and statistical summaries
- Missing-value detection
- Duplicate-row detection
- CSV structure validation
- File-size validation

## Tech Stack

- **Backend:** Python, FastAPI
- **Data Processing:** Pandas, NumPy
- **Database:** PostgreSQL (planned)
- **Frontend:** React, TypeScript (planned)
- **AI Integration:** Planned

## Project Structure

```text
DataPilot/
└── backend/
    ├── app/
    │   ├── services/
    │   │   ├── data_ingestion.py
    │   │   └── data_profiler.py
    │   └── main.py
    └── test_profiler.py
```

## Roadmap

- [x] CSV ingestion
- [x] Dataset profiling
- [x] Input validation
- [ ] PostgreSQL integration
- [ ] Persistent dataset storage
- [ ] Natural-language querying
- [ ] SQL generation and validation
- [ ] Interactive visualizations
- [ ] Automated insight discovery

## Running Locally

Backend setup and execution instructions will be added as development progresses.

---

*DataPilot is currently under active development.*
