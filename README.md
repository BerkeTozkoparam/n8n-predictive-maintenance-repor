# n8n Predictive Maintenance Report

An automated equipment maintenance prediction and reporting workflow, powered by GPT-4o-mini, that runs every Monday morning.

## Features

- **AI Prediction**: Analyzes equipment data to estimate the next maintenance date and risk level
- **Risk Ranking**: Report table is automatically sorted High → Medium → Low
- **Urgent Alerts**: Sends a priority alert email whenever High Risk equipment is detected
- **Weekly Report**: Emails an HTML report covering all equipment via Gmail
- **History Logging**: Stores the results of every report in the `bakim_gecmis` Data Table for trend tracking

## Workflow Structure

```
Weekly Schedule (Monday 08:00)
  └── Generate Equipment Data
        └── AI Predict Maintenance (GPT-4o-mini)
              └── Build Report (sorted by risk)
                    ├── Has High Risk? → Build Alert Email → Send Alert Email (Gmail)
                    ├── Split Predictions → Save to Data Table (bakim_gecmis)
                    └── Convert CSS to Binary → Send Maintenance Email (Gmail)
```

## Equipment

| ID | Equipment | Type | Maintenance Interval |
|----|-----------|------|-----------------------|
| EQ-001 | HVAC Unit A | Cooling System | 90 days |
| EQ-002 | Backup Generator | Power Supply | 180 days |
| EQ-003 | Passenger Elevator | Vertical Transport | 30 days |
| EQ-004 | Fire Suppression System | Safety & Fire | 365 days |
| EQ-005 | Industrial Boiler | Heating System | 120 days |
| EQ-006 | Air Compressor | Pneumatic System | 60 days |
| EQ-007 | CNC Lathe | Manufacturing | 45 days |
| EQ-008 | Cold Storage Unit | Refrigeration | 60 days |

## Risk Levels

| Level | Criteria |
|-------|----------|
| 🔴 High | Overdue or due within 7 days |
| 🟡 Medium | Due within 8–30 days |
| 🟢 Low | Due in more than 30 days |

## Setup

1. Import `workflows/prediktif-bakim-raporu.workflow.json` into n8n
2. Connect your Gmail credential
3. Verify that the `bakim_gecmis` Data Table has been created
4. Publish the workflow

## Files

```
src/workflows/prediktif-bakim.workflow.ts       # n8n SDK source code
workflows/prediktif-bakim-raporu.workflow.json  # n8n import JSON
README.md
```

## Technologies

- n8n workflow automation
- OpenAI GPT-4o-mini (via n8n credits)
- Gmail API (OAuth2)
- n8n Data Tables
