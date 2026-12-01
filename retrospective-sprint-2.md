# Sprint 2 Retrospective and Sprint 3 Plan

Date: 12/1

Attendees: Katherine, Jad, Raz, Omm, Samantak

## Sprint 2 Retrospective

### Keep
- Working on branches and merging through pull requests. PR #34 (admin only signup) and PR #36 (fix main so it runs) both went through review before merging.
- Using Teams for team chat. This was class feedback from sprint 1 and it made it easier to reach each other.
- Writing docs next to the code. We now have PROJECT_PLAN.md, ARCHITECTURE.md, API.md, DEMO_SCRIPT.md and a UML diagram in the repo.
- Keeping the data layer behind one interface (Strategy pattern) so the app runs on mock data and can switch to Microsoft Graph without changing the rest of the code.
- Keeping secrets out of git. backend/.env was removed and .gitignore now blocks .env and node_modules.

### Drop
- Uploading big batches of files straight to main through the website. Most of the port on Nov 13 to Nov 15 went to main without a PR, and on Nov 16 main did not start until PR #36 fixed it.
- Uploading node_modules and package files by hand. We had to delete node_modules twice.
- Waiting until right before a deadline to push work. Almost all of sprint 2's commits landed between Nov 13 and Nov 16.

### Change
- Every change goes through a branch and a PR, with at least one teammate approving before merge. No more direct commits to main.
- Before merging, the person checks that `npm install` and `npm test` pass in backend and that `npm run build` passes in frontend. In sprint 3 we automate this with CI.
- Agree on the tech direction before building. In sprint 2 we lost time because not everyone was on the same plan. Now the backlog below has one owner per task.
- Everyone posts a short update in Teams at least twice a week, even if it's "no progress, blocked on X".
- Everyone commits under their own account so the commit history shows who did what.
- If someone can't make a presentation or a meeting, they tell the team ahead of time.

## Did we act on the sprint 1 action items?

| Sprint 1 action item | Owner | Done? | Evidence |
|---|---|---|---|
| Update database | Raz | Partly | PostgreSQL connection works locally through DATABASE_URL in .env and db/ has the schema (commit 875544b). Raz's commit 87ecd21 removed the old outdated database file. The app still runs on the in memory store by default, so moving fully to Postgres carries into sprint 3. |
| Integrate Microsoft Graph API | Jad | Partly | The data layer is set up with the Strategy pattern: GraphDataSource and MockDataSource in backend/securityDataSources.js, with TenantRegistry choosing one per client. The scan engine runs on mock data. Fixed main in PR #36 (commits 7285fde and ab02e73). We decided not to connect a real tenant because of cost and security, so Graph is built but tested on mock data only. |
| Fix login validation and create account | Katherine | Done | Login.jsx and Register.jsx were refactored (commits f510f6a, 01cedea) and auth routes added (eec0ccd). |
| Update backend | Omm | Done | PR #34 limits registration to admins and adds a Jest test (commit f0a6ee5). |
| Start: respond to messages faster and update each other more | Everyone | Partly | Better after moving to Teams, but we still had a miscommunication on the tech direction and a missed presentation. |
| Continue: use PRs, branching and merging | Everyone | Partly | PRs #34 and #36 were used, but most of the port went directly to main. |
| Class feedback: move chat to Teams | Everyone | Done | Team chat is on Teams now. |
| Class feedback: more solid plan | Everyone | Done | docs/PROJECT_PLAN.md was added and sprint 3 below has owners and hour estimates. |

## Velocity

| Sprint | Person hours logged |
|---|---|
| Sprint 1 | about 50 |
| Sprint 2 | about 82 |
| Average | about 66 |

We are planning sprint 3 at about 65 hours total, which is our average and not the best sprint. About a third of that is saved for documentation, CI and bug fixing because those are graded too. Sprint 3 is the last sprint, so anything that doesn't fit is listed as a stretch goal and only gets started once the must do list is done.

## Sprint 3 Plan

Each task below gets filed as a GitHub Issue with the owner assigned.

### Must do (features and cleanup, about 40 hours)

| # | Task | Owner | Estimate |
|---|---|---|---|
| 1 | Switch the backend from the in memory store to PostgreSQL by default and update setup steps in README | Raz | 8 h |
| 2 | Finish the Graph data source path: handle missing permissions and API errors cleanly, keep mock data as the default | Jad | 8 h |
| 3 | Login and register: show clear error messages, handle expired tokens, log out properly | Katherine | 6 h |
| 4 | Role checks: make sure viewer and analyst can't run admin actions, add tests for each role | Omm | 6 h |
| 5 | Report export: test CSV export on every page and fix what breaks | Samantak | 6 h |
| 6 | Remove leftover files and unused code from the port, check no secrets are in the repo | Katherine | 3 h |
| 7 | Rotate the old Azure app secret that was committed earlier | Jad | 1 h |
| 8 | Prepare the final demo using DEMO_SCRIPT.md | Everyone | 2 h |

### Documentation, CI and bug fixing (about 25 hours)

| # | Task | Owner | Estimate |
|---|---|---|---|
| 9 | Add a GitHub Actions workflow that runs backend tests and the frontend build on every PR | Jad | 5 h |
| 10 | Raise backend test coverage on scanService, geo and auth | Omm | 5 h |
| 11 | Update README, ARCHITECTURE.md and API.md so they match the final code | Katherine | 4 h |
| 12 | Write the user guide (how to log in, run a scan, read the results, export) | Samantak | 3 h |
| 13 | Bug fixing buffer for whatever comes up in testing | Everyone | 6 h |
| 14 | Sprint 3 retrospective and final wiki update | Raz | 2 h |

### Stretch goals (only if the must do list is done)
- Test one read only scan against a free Microsoft 365 developer tenant.
- Email or Teams alert when a high severity finding shows up.

## Where this goes
- This file is in main.
- The same notes are posted on the repo Wiki as the sprint 2 minutes and the sprint 3 plan.
- Tasks 1 to 14 are filed as Issues with owners assigned.
