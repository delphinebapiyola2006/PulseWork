# PulseWorks AI

A beginner-friendly React + Vite frontend and Node.js + Express backend.

## Folder structure

```text
PulseWorks_AI/
├── backend/
│   ├── src/
│   │   ├── routes/
│   │   │   ├── tasks.js
│   │   │   └── users.js
│   │   └── server.js
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/Navbar.jsx
│   │   ├── pages/Tasks.jsx
│   │   ├── pages/Users.jsx
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
└── README.md
```

## Run the backend

Open PowerShell in the `backend` folder:

```powershell
npm install
npm run dev
```

Backend runs at `http://localhost:3000`.

Health check: `GET http://localhost:3000/api/health`

## Run the frontend

Open a second PowerShell window in the `frontend` folder:

```powershell
npm install
npm run dev
```

Open the Vite URL printed in the terminal (usually `http://localhost:5173`).

## Task APIs (5 methods)

| Method | URL | Purpose |
|---|---|---|
| GET | `http://localhost:3000/api/tasks` | Get all tasks |
| GET | `http://localhost:3000/api/tasks/1` | Get task by ID |
| POST | `http://localhost:3000/api/tasks` | Create task |
| PUT | `http://localhost:3000/api/tasks/1` | Update task |
| DELETE | `http://localhost:3000/api/tasks/1` | Delete task |

POST body (Postman → Body → raw → JSON):

```json
{
  "title": "Prepare project report",
  "description": "Complete the first draft",
  "owner": "Delphine"
}
```

New task status is automatically set to `todo` by the backend.

PUT body example:

```json
{
  "title": "Prepare final project report",
  "description": "Review and submit",
  "status": "in progress",
  "owner": "Delphine"
}
```

## User APIs (4 methods)

| Method | URL | Purpose |
|---|---|---|
| GET | `http://localhost:3000/api/users` | Get all users |
| POST | `http://localhost:3000/api/users` | Create user |
| PUT | `http://localhost:3000/api/users/1` | Update user |
| DELETE | `http://localhost:3000/api/users/1` | Delete user |

POST body:

```json
{
  "name": "Delphine Bapiyola",
  "email": "delphine@example.com",
  "username": "delphine"
}
```

PUT body example:

```json
{
  "name": "Delphine Bapiyola",
  "email": "delphine@example.com",
  "username": "delphineb"
}
```

## Notes

- The backend uses simple in-memory arrays, as in the beginner API practice. Data resets when the backend restarts.
- Task status is `todo` when a task is created. Use Edit to change it later.
- The frontend has Tasks and Users pages in the sidebar. Tasks and users are displayed as cards with Add, Edit and Delete actions.
- The Task Edit button calls GET by ID before showing the edit form. Saving calls PUT.
- Use Postman to test all listed endpoints independently.
