# Assessment 13 - Travel API Documentation

## Objective
Document search, availability, hold, reservation, payment, cancellation, refund, and property inventory contracts.

## Implementation
- `openapi.json` - OpenAPI 3.0 specification
- Served at `GET /openapi.json` by Express API

## Documented Endpoints
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/auth/register` | POST | Register account |
| `/auth/login` | POST | Authenticate |
| `/properties` | GET/POST | List/create properties |
| `/properties/{id}` | GET | Property details |
| `/inventory` | GET | Check availability |
| `/holds` | POST | Create inventory hold |
| `/reservations` | GET/POST | List/create reservations |
| `/reservations/{id}` | GET | Reservation details |
| `/payments` | POST | Process payment |
| `/payments/{id}` | GET | Payment details |
| `/cancellations` | POST | Cancel reservation |
| `/refunds` | POST | Issue refund |
| `/guests` | POST | Add guests |
| `/itinerary/{id}` | GET | Itinerary |
| `/notifications` | GET | Notifications |
| `/search/properties` | GET | Search properties |
| `/pricing/calculate` | POST | Price calculation |
| `/health`, `/ready` | GET | Health/readiness |
| `/openapi.json` | GET | OpenAPI spec |

## Auth
- Bearer JWT (access token from `/auth/login`)
- Applied globally via `security` field

## Postman Collection
- Available in repository as `postman/TripSphere.postman_collection.json` (reference)
