---
description: Require coding agents to read PROJECT_ACTIVITY.md for project context and keep it updated after changes.
---

# Project Context & Activity Tracking Rule

1. **Read `PROJECT_ACTIVITY.md` first:** Whenever you start working in this project directory in a new session, read `PROJECT_ACTIVITY.md` at the repository root before exploring or modifying code. It contains the up-to-date architecture, file map, implemented features, known gaps, and chronological change history.
2. **Keep `PROJECT_ACTIVITY.md` up to date:** Whenever you implement a new feature, modify existing behavior, add/remove files or dependencies, or fix a bug, update `PROJECT_ACTIVITY.md` before finishing your task:
   - Add a dated entry at the top of **Section 6 (Activity Log)** summarizing what changed and which files were created/modified/removed.
   - Update **Sections 2–5** (Tech Stack, File Structure, Implemented Features, Known Gaps) whenever your changes affect them so the next agent has an accurate baseline.
