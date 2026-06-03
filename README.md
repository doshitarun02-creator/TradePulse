# TradePulse

TradePulse is a dark-themed opinion trading platform built with a Flask backend and React frontend. It lets users trade binary outcomes on live markets, manage portfolios, track activity, and operate an admin control panel for market and wallet management.

## Overview

TradePulse is designed around a fast prediction-market workflow:
- Browse live markets with YES/NO pricing
- Place trades with quantity-based cost calculation
- Track portfolio performance and open positions
- Review personal trade activity with filters and pagination
- Manage users, markets, and platform stats through an admin dashboard

The product follows a trading-app style UI with responsive layouts, dark surfaces, compact data cards, and modal-based execution flow.

## Features

### User-facing
- Email/password authentication
- Market discovery with search
- Market cards with prices, volume, and trader counts
- Trade modal with total cost and potential profit preview
- Portfolio dashboard with SVG performance chart
- Activity history with filters and pagination
- Leaderboard view (with automated podium layouts and admin stats fallbacks)
- Toast-based success and error feedback

### Admin
- Create new markets with customizable initial pools
- Settle existing markets on YES or NO outcomes (transaction-safe payouts)
- View registered users and monitor account states
- Top up user wallet balances instantly
- Monitor platform-level stats (open/closed markets, volume, and total P&L)

## Tech Stack

| Layer | Stack |
|-------|-------|
| Frontend | React 18.3, Vite 5.3, Tailwind CSS v4.0, Axios, Framer Motion |
| Backend | Flask 3.0, PyMongo 4.7, JWT-based auth (Flask-JWT-Extended) |
| UI Style | Dark trading dashboard inspired by modern prediction apps |
| Data Flow | REST APIs between React client and Flask server with dynamic token attachment |

## Project Structure

```text
TradePulse/
├── models/                  # Database schemas and validation factories
│   ├── market.py
│   ├── trade.py
│   └── user.py
├── routes/                  # Blueprint controllers
│   ├── admin.py
│   ├── auth.py
│   ├── markets.py
│   ├── trades.py
│   └── user.py
├── utils/                   # Business logic and transaction engines
│   ├── auth_helper.py
│   ├── pricing.py
│   ├── settlement.py
│   └── trade_engine.py
├── src/                     # React frontend source files
│   ├── api/                 # Axios client configuration
│   ├── components/          # Layout, sidebar, market cards, modals, and toasts
│   ├── context/             # Authentication context
│   └── pages/               # Login, Register, Markets, Portfolio, Leaderboard, Admin, Activity
├── app.py                   # Flask entrypoint and index builder
├── config.py                # Environment configuration loader
├── requirements.txt         # Python dependencies
├── package.json             # NPM package scripts & packages
├── vite.config.js           # Vite and compilation configuration
├── test_app.py              # Backend integration tests
└── README.md
```

## Core Product Modules

- **Authentication**: login, register, auth context, protected routes, and role enforcement
- **Markets**: listing, search, sorting, pricing display, trade execution, and status transitions
- **Portfolio**: open positions, position valuation, P&L calculations, and SVG performance trendlines
- **Activity**: paginated trade history, status filters, and time formatting
- **Leaderboard**: ranked users podiums or platform-compatible fallback view
- **Admin**: market manager (creation and outcome settlement), user wallet management, and stats

## Setup

### 1. Clone the repository

```bash
git clone https://github.com/your-username/tradepulse.git
cd tradepulse
```

### 2. Backend setup

1. Create a virtual environment and activate it:
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows: .\venv\Scripts\activate
   ```
2. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Run the development server:
   ```bash
   python app.py
   ```
   *The backend will be running on `http://localhost:5000`.*

### 3. Frontend setup

1. Install NPM packages:
   ```bash
   npm install
   ```
2. Run the Vite development server:
   ```bash
   npm run dev
   ```
   *The frontend will be running on `http://localhost:5173`.*

---

## Environment Variables

### Backend `.env`

Create a `.env` file in the root directory:

```env
MONGO_URI=mongodb://localhost:27017/tradepulse
JWT_SECRET_KEY=change-this-to-a-long-random-secret
FRONTEND_ORIGIN=http://localhost:5173
ADMIN_EMAIL=admin@tradepulse.com
```

### Frontend `.env`

Create a `.env` file in the root directory (or use default environment fallback):

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

---

## API Routes

All API endpoints are prefixed with `/api`.

### Auth
| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/auth/register` | Register a new user |
| POST | `/api/auth/login` | Authenticate user & issue JWT |
| GET | `/api/auth/me` | Retrieve profile metadata |

### Markets & Trades
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/markets` | Fetch prediction markets (filterable & sortable) |
| GET | `/api/markets/:id` | Fetch single market profile |
| POST | `/api/trade` | Place a YES/NO contract order |
| GET | `/api/my-trades` | Fetch logged-in user's trades (paginated) |
| GET | `/api/portfolio` | Retrieve user holdings and calculated P&L |

### Admin
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/admin/stats` | Platform operational stats |
| GET | `/api/admin/users` | List registered platform traders |
| POST | `/api/admin/markets` | Create a new prediction market |
| PATCH | `/api/admin/markets/:id/settle` | Settle market outcome (payout distribution) |
| PATCH | `/api/admin/users/:id/wallet` | Top up user wallet balance |

---

## Pricing Logic

TradePulse uses a binary prediction market model with YES and NO sides, capping prices between ₹0.00 and ₹10.00.

### Market Model
- Each market has a YES pool and a NO pool.
- The displayed side price is derived from the relative weight of the pools:
  
  $$\text{YES Price} = \left( \frac{\text{YES Pool}}{\text{YES Pool} + \text{NO Pool}} \right) \times 10.00$$
  
  $$\text{NO Price} = 10.00 - \text{YES Price}$$

- If both pools are empty, the price defaults to exactly **₹5.00** for both sides.
- Total trade cost is calculated as: `Price × Quantity`.

### Example
If:
- YES price = ₹6.20
- NO price = ₹3.80
- Quantity = 10

Then:
- Total cost = `6.20 × 10 = 62.00`
- If the chosen side wins, the contract pays out exactly ₹10.00:
  - Gross payout = `10.00 × 10 = 100.00`
  - Potential profit = `100.00 - 62.00 = 38.00`

### Settlement
- Admin resolves the market as `yes` or `no`.
- Winning side positions are credited with payouts (₹10.00 per share) in a single transactional settlement block.
- Losing side positions expire without payout.

---

## Screenshots

```md
Docs and screenshot assets placeholder. 
Dashboard: docs/screenshots/dashboard.png
Portfolio: docs/screenshots/portfolio.png
Admin Panel: docs/screenshots/admin_panel.png
```

---

## Deployment Notes

### Frontend
- Build the React app with Vite:
  ```bash
  npm run build
  ```
- Deploy the resulting `dist/` folder on Vercel, Netlify, or Nginx.
- Set `VITE_API_BASE_URL` to your production backend URL.

### Backend
- Deploy the Flask server on Render, Railway, or VPS instances.
- Run using a WSGI container like Gunicorn in production:
  ```bash
  gunicorn -w 4 -b 0.0.0.0:5000 "app:create_app()"
  ```
- Configure environment variables in the deployment dashboard.
- Enable CORS for the deployed frontend origin.

### Recommended production checklist
- Use a persistent, scalable database like MongoDB Atlas.
- Ensure replica sets are enabled on your MongoDB deployment to support Multi-Document Transactions.
- Store secrets securely (avoid committing `.env` files to git).
- Set strict CORS parameters (avoid `*` origins in production).
- Add server-side validation and logging for all settlement and wallet mutation events.

---

## Future Improvements

- Real-time market updates with WebSockets
- Candlestick-style market history view
- Better leaderboard scoring models
- Wallet transaction ledger
- Market comments and sentiment feed
- Advanced analytics for admin and traders

## License

This project is licensed under the MIT License.
