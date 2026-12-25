cd C:\Users\manas\fashion-store
@'
# Fashion Store

A full-stack e-commerce app.

## Tech stack
React (Vite), Node.js, Express, PostgreSQL, Prisma 6, JWT

## Features
- Registration and login with hashed passwords
- Admin-only API for adding products
- Product listing, with search and category filters in the API
- Cart, checkout and order history
- Checkout uses a database transaction and guards against overselling
- Demo payment (no real payment gateway)

## Run locally
1. In server, create .env with DATABASE_URL and JWT_SECRET
2. In server: npm install, npx prisma migrate dev, node index.js
3. In client: npm install, npm run dev
'@ | Set-Content README.md -Encoding ascii
git add README.md
git commit -m "Add README"
git push
