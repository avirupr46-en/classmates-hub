# Classmates Hub

A simple, responsive website for school friends to stay connected—backed by **Supabase** Postgres and hosted on **GitHub Pages**.

- **Live Website:** https://avirupr46-en.github.io/classmates-hub/

## Features

- **Friends Directory** — Add, edit, delete, search, and filter school friends by class/batch, with optional photo uploads (auto-resized), contact details, birthdays, and favorite memories.
- **Notice Board** — Post, edit, delete, and pin announcements under categories (`General`, `Event`, `Reunion`, `Urgent`).
- **Help Box** — Submit questions or requests (optionally anonymously), add replies, and toggle between `Open` and `Resolved`.
- **Shared Live Database** — Powered by Supabase (`friends`, `notices`, `help_requests`, and `help_replies` tables with Row Level Security enabled), plus **Refresh**, **Export JSON**, and **Import JSON** controls.

## Security Note

This app currently uses public-link access (`TO anon, authenticated` RLS policies) so classmates can post and edit without signing in. Only the **publishable** API key (`sb_publishable_...`) is used in client code—never place a `service_role` or secret key in `app.js`.

## Files

- `index.html` — Page structure and modals
- `styles.css` — Responsive styling
- `app.js` — Supabase REST client and UI logic


## Private membership upgrade
The private login and administrator dashboard require `supabase/private-membership.sql`.
1. Run the SQL migration in Supabase SQL Editor.
2. Enable the Email provider in Supabase Authentication.
3. Create your account and verify your email.
4. Replace `YOUR_ADMIN_EMAIL` in the final SQL statement, uncomment it, and run it once to promote the first administrator.
5. Add the GitHub Pages URL to Supabase Auth allowed redirect URLs.
6. Never place a service-role or secret key in frontend code.
