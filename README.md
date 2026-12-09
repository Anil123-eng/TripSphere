
# TripSphere ✈️

### Travel Search, Hotel Inventory & Reservation Platform

TripSphere is a full-stack hotel discovery and booking platform designed to simplify the process of finding accommodations, exploring properties, and planning stays based on destination and travel dates.

The project demonstrates modern web application development, API integration, authentication, property discovery, search filtering, and scalable application architecture.

> **Project Status:** Active Development  
> **Purpose:** Full-Stack Development Portfolio Project

---

## 📌 Overview

TripSphere provides a centralized experience for travelers to discover hotels, explore property details, and prepare their accommodation searches.

The project is being developed with a modular architecture, separating the web application, backend services, infrastructure, and project documentation.

---

## ✨ Features

### Hotel Discovery
- Browse hotel/property listings.
- Search properties by destination.
- Filter properties using available criteria.
- Sort listings by price.
- View property details, images, and amenities.

### Travel Search
- Destination-based search.
- Check-in and check-out date selection.
- Guest and room selection.
- Search parameters preserved through URL query parameters.

### Authentication
- User registration and login.
- Authentication state management.
- Session restoration.
- Protected functionality where authentication is required.

### Property Details
- Property information and images.
- Room type information.
- Amenities and property policies.

### User Experience
- Responsive web interface.
- Loading and empty-result states.
- Search and navigation workflows.
- Reusable UI components.

### Architecture
- Modular frontend and backend structure.
- API-based communication.
- Environment-based configuration.
- Containerization and CI/CD infrastructure.

---

## 🛠️ Tech Stack

### Frontend
- Next.js
- React
- TypeScript
- Tailwind CSS

### Backend Services
- Node.js
- Express.js
- Python
- FastAPI

### Data & Infrastructure
- PostgreSQL
- Redis
- Docker
- GitHub Actions

### Development Tools
- Git
- GitHub
- npm
- REST APIs
- OpenAPI

---

## 🏗️ Architecture

TripSphere follows a modular application architecture.

```text
                     ┌──────────────────────┐
                     │        User          │
                     └──────────┬───────────┘
                                │
                                ▼
                     ┌──────────────────────┐
                     │   Next.js Frontend   │
                     │ React + TypeScript   │
                     └──────────┬───────────┘
                                │
                                ▼
                     ┌──────────────────────┐
                     │    API Services      │
                     │   Node / Express     │
                     │     FastAPI          │
                     └──────────┬───────────┘
                                │
                  ┌─────────────┴────────────┐
                  ▼                          ▼
        ┌──────────────────┐      ┌──────────────────┐
        │   PostgreSQL     │      │      Redis       │
        │ Persistent Data  │      │ Cache / Support  │
        └──────────────────┘      └──────────────────┘
```

The frontend communicates with backend APIs for application data and supported operations.

PostgreSQL provides persistent relational data storage, while Redis can support caching and other performance-oriented operations.

Docker and GitHub Actions support the project's infrastructure and automation workflows.

---

## 📂 Repository Structure

```text
TripSphere/
│
├── apps/
│   └── web/                 # Next.js web application
│
├── docs/                    # Project documentation
│
├── infra/                   # Infrastructure configuration
│
├── .github/
│   └── workflows/            # GitHub Actions workflows
│
├── .env.example             # Environment configuration template
├── .gitignore
├── openapi.json             # API specification
├── package.json             # Root project configuration
├── package-lock.json
└── README.md                # Main project documentation
```

---

## 🚀 Getting Started

### Prerequisites

Install the following tools:

- Node.js (LTS recommended)
- npm
- Git
- Docker (if using containerized services)
- PostgreSQL
- Redis

Additional runtime requirements may apply to individual backend services.

### 1. Clone the Repository

```bash
git clone https://github.com/Anil123-eng/TripSphere.git
```

```bash
cd TripSphere
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Copy the example environment file:

**Windows PowerShell**

```powershell
Copy-Item .env.example .env
```

Configure the required environment variables for your local setup.

Never commit `.env` files containing secrets, credentials, or private configuration.

### 4. Start the Application

Check the available root scripts:

```bash
npm run
```

Run the appropriate development scripts documented in the root package configuration and individual application packages.

The current local web development URL is:

```text
http://localhost:3008
```

The local API base is configured separately:

```text
http://localhost:4008
```

### 5. Seed Demo Data

`infra/postgres/seed.sql` is a **development-only reset**: it deletes every row and recreates demo accounts (`traveler@example.com`, `manager@example.com`, …) with the password `password`. Never run it against a shared or production database.

For deployed or otherwise non-empty databases use the non-destructive catalogue seed instead. It only adds the 9 demo hotels (room types, rate plans, cover images and 90 days of inventory), never deletes anything, and is safe to run repeatedly:

```powershell
$env:DATABASE_URL = "postgresql://user:password@host/database?sslmode=require"
npm run db:seed:demo
```

The runner uses the `pg` client, so no `psql` install is required. With `psql` available you can also apply the file directly:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f infra/postgres/seed-demo.sql
```

It creates `demo-manager@tripsphere.local` with a random password so the account cannot be logged into. To take ownership of the demo listings, set a real password first:

```sql
UPDATE users SET password_hash = crypt('choose-a-real-password', gen_salt('bf'))
WHERE email = 'demo-manager@tripsphere.local';
```

---

## 🔎 Hotel Search Workflow

1. Open the TripSphere homepage.
2. Enter a destination.
3. Select check-in and check-out dates.
4. Specify guests and rooms.
5. Click Search.
6. Explore matching hotel listings.
7. Apply supported filters and sorting.
8. Open a property to view its details.

Search criteria are carried through URL query parameters to support navigation and refreshing results.

**Availability Note:** Destination matching does not necessarily indicate confirmed room availability. Date-specific availability requires inventory data and availability logic from the backend.

---

## 🔐 Environment & Security

- Keep secrets in environment variables.
- Never commit passwords, API keys, tokens, or database credentials.
- Use `.env.example` for documenting required configuration.
- Keep protected API operations behind appropriate authentication and authorization.
- Configure production CORS, cookies, and allowed origins securely.

---

## 🧪 Testing

The project is undergoing continuous development and verification.

Testing may include:

- Frontend build and TypeScript checks.
- API endpoint testing.
- Authentication workflow testing.
- Hotel search and filtering.
- Property detail navigation.
- Responsive UI verification.
- Automated tests using the configured test framework.

Run only the test scripts currently defined in the relevant package configuration.

---

## 🐳 Infrastructure

TripSphere includes an infrastructure-oriented project structure and supports containerization-oriented development.

Docker configuration and deployment workflows are maintained within the repository's infrastructure and automation directories.

---

## 🗺️ Roadmap

- [x] Homepage and destination search interface
- [x] Hotel/property listing interface
- [x] Property details experience
- [x] Authentication workflow
- [x] Search query parameter integration
- [x] Destination-based property matching
- [ ] Date-specific inventory and availability
- [ ] Reservation lifecycle implementation
- [ ] Booking confirmation workflow
- [ ] Payment integration or simulation
- [ ] Expanded automated testing
- [ ] Production deployment
- [ ] Performance and security improvements

---

## 🎯 Project Goals

TripSphere is intended to demonstrate practical experience with:

- Full-stack web development.
- React and Next.js application architecture.
- REST API integration.
- Authentication and protected routes.
- Database-backed application development.
- Search, filtering, and sorting.
- Modular architecture and maintainability.
- Development tooling and deployment practices.

---

## 👨‍💻 Author

**M. Anil**

B.Tech Computer Science Graduate  
Aspiring Python Full-Stack / Web Developer

- GitHub: [Anil123-eng](https://github.com/Anil123-eng)
- LinkedIn: [m-anil-tech](https://linkedin.com/in/m-anil-tech/)

---

## 📄 License

A license has not yet been specified.

If you intend to make this project open source, add an appropriate LICENSE file before selecting a license.

---

⭐ If you find this project interesting, feel free to explore the repository.
