# One shared Pulse demo

Use fictional data only. A public URL accepts new registration requests. This teaching demo has no login throttling or production privacy controls.

1. Create a PostgreSQL project on Neon. In Connect, copy the direct connection string including TLS options. Keep this secret.
2. On Render choose New → Web Service, connect the shared GitHub repository and select main. Use Docker with the repository root and default Dockerfile. Leave the Docker command blank. Choose an instance with enough RAM for both CPU models. Check pricing before confirming.
3. Add DATABASE_URL (the Neon connection string), JWT_SECRET (a new random value of at least 32 characters), ADMIN_EMAIL and ADMIN_PASSWORD (12–128 characters) in the Render environment settings. Never put these values in source code or VITE variables.
4. Deploy. The Docker image builds the React app and serves it with FastAPI. The first successful launch creates all tables and one administrator. After verifying login, remove ADMIN_PASSWORD from Render and redeploy. Changing the environment later does not change an existing admin password.
5. Both people open the same Render HTTPS address. Use a password manager to share the demo admin login. Register a fictional hospital in a second browser. The admin list refreshes every five seconds. Approve it, then sign in with the hospital account. Donor records remain organization-specific.

Neon starts empty. Local registrations, credentials and donors stay on the laptops. Existing local.sh development mode stays independent. No separate Vercel project, desktop VPN, or direct database access is needed for teammates.
