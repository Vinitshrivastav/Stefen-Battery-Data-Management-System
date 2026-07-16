# Project Technology Overview

This project uses the following technologies:

- **Node.js**
  - Server runtime for the backend.
- **Express**
  - Web framework used by `server/index.js` for REST API routing and middleware.
- **Vite**
  - Frontend development server and build tool for the client-side app.
- **Vanilla JavaScript**
  - Frontend logic is implemented using plain JavaScript files under `src/`.
- **HTML & CSS**
  - UI markup is in `index.html` and styles are in `src/styles/main.css`.
- **SQLite**
  - Local relational database used for data storage via `sqlite` and `sqlite3`.
- **JWT (jsonwebtoken)**
  - JSON Web Tokens are used for authentication and session handling.
- **bcryptjs**
  - Password hashing for secure user authentication.
- **dotenv**
  - Environment variable loading for server configuration.
- **CORS**
  - Cross-origin resource sharing support for API requests.
- **Helmet**
  - HTTP security headers for the Express server.
- **express-rate-limit**
  - Rate limiting for login endpoints and API protection.
- **xlsx**
  - Excel file handling for reports and data processing.
- **concurrently**
  - Runs both the client Vite server and backend server at the same time during development.

## Project Structure

- `index.html` - main frontend HTML entry point.
- `src/` - frontend application scripts and styles.
- `server/` - backend server code and database initialization.
- `public/` - static assets served by Vite.
- `vite.config.js` - Vite configuration for development and build.
- `package.json` - dependency list and scripts.

## Main Scripts

- `npm run dev` - starts both frontend and backend for development.
- `npm run build` - builds the frontend for production.
- `npm start` - starts the backend server.
- `npm run preview` - previews the built frontend.
