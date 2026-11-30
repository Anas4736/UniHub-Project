# Deploying UniHub on Render

This setup deploys the Vite frontend and Express API together as one Render web
service. It is intended for demos and testing, not production use with real
student records.

## Before publishing the source

1. Rotate the Oracle database password and Gemini API key currently used by
   your local environment, then update `backend/.env`. Do not share the new
   values or commit any `.env` file.
2. Create a **private** GitHub repository for this project. The root
   `.gitignore` excludes environment files, dependencies, build output, the
   local data directory, and database scripts.
3. From the project root, initialize Git and inspect what will be committed:

   ```sh
   git init
   git add .
   git status --short
   git check-ignore -v backend/.env
   ```

   Confirm `.env`, `node_modules`, `dist`, local data, and database scripts are not
   staged. Create an empty private GitHub repository, then connect and push:

   ```sh
   git branch -M main
   git remote add origin https://github.com/<your-user>/<your-repository>.git
   git push -u origin main
   ```

## Create the Render service

1. In Render, choose **New → Web Service** and connect the private GitHub
   repository.
2. Leave **Root Directory** blank. Select the **Free** instance type.
3. Set the build command to:

   ```sh
   npm --prefix frontend ci --include=dev && npm --prefix frontend run build && npm --prefix backend ci
   ```

4. Set the start command to:

   ```sh
   node backend/server.js
   ```

5. Add these environment variables in the Render dashboard. Enter the rotated
   values directly in Render; never put them in source files:

   - `NODE_ENV` = `production`
   - `DB_USER`
   - `DB_PASSWORD`
   - `DB_CONNECTION_STRING`
   - `GEMINI_API_KEY`
   - `GEMINI_MODEL`

   Render supplies `PORT` automatically. The Oracle database must accept
   connections from the deployed service.
6. Deploy, check the service logs for a successful Oracle pool startup, and
   open the service's `onrender.com` URL. Test login and app features with
   non-sensitive test data.

## Free-plan limitations

Render's free web services sleep after 15 minutes without traffic and can take
about a minute to wake. The local filesystem is temporary, and this app keeps
sessions in memory, so a restart or sleep can require users to log in again.
Do not use the free plan to host real student records or as a production
service.
