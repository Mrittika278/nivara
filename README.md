# 🌍 NIVARA
### Smart Donation & Humanitarian Aid Distribution Network

<p align="center">
  <strong>Connecting resources. Predicting needs. Delivering hope.</strong>
</p>

<p align="center">
  A cloud-powered humanitarian coordination platform that transforms fragmented donations into intelligent, transparent and demand-driven resource distribution.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Domain-Humanitarian%20Technology-198754?style=for-the-badge" />
  <img src="https://img.shields.io/badge/Cloud-AWS-FF9900?style=for-the-badge&logo=amazonaws&logoColor=white" />
  <img src="https://img.shields.io/badge/Frontend-React%20%2B%20TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" />
  <img src="https://img.shields.io/badge/Architecture-Serverless-6C63FF?style=for-the-badge" />
</p>

---

## 01. The Problem We're Solving

**What if a shelter runs out of blankets while a collection centre just a few kilometres away has hundreds in stock?**

The problem in humanitarian assistance is not always the absence of donations. Often, it is the absence of coordination.

Traditional donation and relief distribution systems face several challenges:

- **Resource imbalance:** Some collection centres accumulate surplus donations while nearby shelters experience shortages.
- **Lack of visibility:** Donors cannot easily identify genuine, urgent requirements or understand where their contributions are most useful.
- **Inefficient coordination:** Shelters, collection centres and volunteers frequently operate through disconnected communication channels.
- **Reactive distribution:** Organisations often respond after shortages occur instead of anticipating future demand.
- **Inventory conflicts:** Multiple volunteers may attempt to claim the same available resources, resulting in over-allocation.
- **Emergency response delays:** During sudden disasters, the absence of a unified coordination system can slow down relief operations.

The result? Resources exist, people need them, but the connection between the two is inefficient.

### Our approach

Nivara turns humanitarian distribution into a coordinated, data-driven process.

Instead of simply collecting donations, we focus on connecting **available resources with actual and predicted needs**, coordinating the people involved and tracking the journey from collection to delivery.

---

## 02. What Is Nivara?

Nivara is a unified humanitarian resource coordination platform connecting five major stakeholders:

| Stakeholder | What they can do |
|---|---|
| Donors | Discover genuine needs, contribute funds and track donations |
| Collection Centres | Manage inventory, view demand and coordinate distribution |
| Shelters | Request essential supplies, reserve resources and track deliveries |
| Volunteers | Discover delivery opportunities, accept assignments and update delivery status |
| Administrators | Monitor the network, coordinate allocations and manage emergency response |

### The Nivara ecosystem

```mermaid
flowchart TD
    D[Donors] --> N[NIVARA PLATFORM]
    C[Collection Centres] --> N
    S[Shelters] --> N
    V[Volunteers] --> N
    A[Administrators] --> N

    N --> M[Intelligent Resource Matching]
    N --> I[Inventory Synchronisation]
    N --> F[Future Needs Forecasting]
    N --> E[Emergency Coordination]

    M --> R[Efficient Resource Allocation]
    I --> R
    F --> R
    E --> R

    R --> H[Humanitarian Aid Delivered]
```

---

## 03. Our Core Innovations

Nivara is designed to move beyond conventional donation management. Its major differentiator is the combination of **resource intelligence, predictive planning and coordinated emergency distribution**.

### 3.1 Intelligent Resource Matching

**Problem:** A shelter may urgently need 50 blankets while multiple collection centres have different quantities available.

A simple donation listing cannot determine the most suitable allocation.

**Our solution:**

Nivara's resource-matching engine evaluates factors such as:

- Item type and quantity required.
- Current available inventory.
- Distance between collection centres and shelters.
- Urgency and priority of requests.
- Delivery availability.
- Existing reservations and pending allocations.

It can then recommend suitable collection centres and possible allocation plans.

```mermaid
flowchart TD
    A[Shelter submits requirement] --> B[Retrieve nearby centres]
    B --> C[Check item availability]
    C --> D[Evaluate urgency and distance]
    D --> E[Check existing reservations]
    E --> F[Generate suitable matches]
    F --> G[Centre or Admin confirms allocation]
    G --> H[Volunteer delivery coordination]
```

**Engineering decision:** Separate matching recommendations from final stock allocation. A recommendation must never be treated as a successful reservation until the backend confirms the inventory transaction.

### 3.2 Booking-Style Atomic Stock Reservation

**Problem:** What happens when two volunteers attempt to claim the same stock simultaneously?

Consider this scenario:

- Available blankets: 100
- Volunteer A requests: 70
- Volunteer B requests: 70

A conventional read-then-update approach can allow both volunteers to see 100 available blankets and independently attempt to reserve 70.

This can lead to overselling.

**Our solution:**

Nivara is designed around atomic reservation using DynamoDB conditional writes and transactions.

```mermaid
sequenceDiagram
    participant A as Volunteer A
    participant B as Volunteer B
    participant API as API Gateway
    participant L as Lambda
    participant DB as DynamoDB

    A->>API: Reserve 70 blankets
    B->>API: Reserve 70 blankets

    API->>L: Process reservation requests
    L->>DB: Conditional transaction

    DB-->>L: One reservation succeeds
    DB-->>L: Other reservation rejected

    L-->>A: Reservation confirmed
    L-->>B: Insufficient available stock
```

The reservation operation must:

1. Verify the available quantity.
2. Atomically decrement available stock and increase reserved stock.
3. Create a reservation record within the same transaction.
4. Reject requests that violate stock conditions.
5. Use idempotency keys to prevent duplicate processing.
6. Support reservation expiry and safe release.
7. Preserve an audit trail of allocation changes.

**Why this matters:** Inventory correctness is a critical requirement in humanitarian distribution. A system that displays available stock but cannot guarantee it during concurrent operations is not reliable.

### 3.3 Weather-Based Future Needs Forecasting

**Problem:** Humanitarian demand can change with weather conditions.

For example:

- Heavy rainfall can increase demand for blankets, dry clothing, food and temporary shelter.
- Cold weather can increase demand for warm clothing and bedding.
- Extreme heat can increase demand for drinking water, cooling supplies and medical assistance.
- Severe weather warnings can indicate the need to prepare emergency supplies before demand peaks.

**Our solution:**

Nivara's forecasting module is designed to combine:

- Historical shelter demand.
- Previous fulfilment patterns.
- Current collection-centre inventory.
- Pending reservations.
- Seasonal demand patterns.
- Weather forecasts and weather alerts.
- Regional emergency information, where available.

It aims to estimate future demand and identify potential resource shortages before they become critical.

#### Forecasting pipeline

```mermaid
flowchart TD
    A[Historical Demand] --> F[Forecasting Engine]
    B[Current Inventory] --> F
    C[Pending Reservations] --> F
    D[Weather Forecast Data] --> F
    E[Regional Demand Patterns] --> F

    F --> G[Predicted Resource Requirements]
    G --> H[Shortage Detection]
    H --> I[Replenishment Recommendations]
    H --> J[Resource Redistribution]
    H --> K[Admin Notifications]
    H --> L[Collection Centre Alerts]
```

#### Example prediction

| Resource | Available stock | Predicted demand | Potential shortage |
|---|---:|---:|---:|
| Blankets | 120 | 200 | 80 |
| Drinking water | 500 | 750 | 250 |
| Dry food kits | 300 | 420 | 120 |

*Illustrative data only.*

The platform can use these estimates to recommend redistribution from centres with surplus stock or replenishment from donors and suppliers.

**Engineering decision:** Start with transparent, explainable forecasting rules and historical demand calculations. Introduce trained machine-learning models when sufficient reliable historical data becomes available. Weather data must be treated as an input signal, not proof that a shortage will occur.

### 3.4 Predicting Resource Shortages

Instead of waiting for a shelter to report that its inventory has run out, Nivara aims to identify shortages proactively.

For each shelter and resource category, the forecasting engine can evaluate:

- Current usable stock.
- Expected consumption.
- Incoming deliveries.
- Confirmed reservations.
- Historical fulfilment rates.
- Forecasted regional demand.

A simple baseline model can calculate:

```text
Projected Stock =
Current Stock
+ Expected Incoming Supplies
- Expected Consumption

Potential Shortage =
MAX(0, Predicted Demand - Projected Stock)
```

The system can classify requirements into:

- Normal: Sufficient resources expected.
- Warning: Stock may become insufficient.
- Critical: Predicted demand exceeds expected supply.
- Emergency: Immediate intervention is required.

This helps administrators take action before a shortage becomes a crisis.

### 3.5 Emergency Mode and Alert Coordination

**Problem:** During disasters, ordinary resource coordination may not be fast enough.

**Our solution: Emergency Mode**

Administrators can activate an emergency response mode for affected regions.

When activated, the platform is designed to:

1. Identify affected shelters and collection centres.
2. Highlight urgent resource requirements.
3. Prioritise critical shelter requests.
4. Notify relevant volunteers and collection centres.
5. Recommend nearby available supplies.
6. Coordinate emergency delivery assignments.
7. Monitor active relief operations.

```mermaid
flowchart TD
    A[Emergency Identified] --> B[Admin Activates Emergency Mode]
    B --> C[Identify Affected Region]
    C --> D[Prioritise Shelter Requirements]
    D --> E[Find Available Resources]
    E --> F[Notify Centres and Volunteers]
    F --> G[Allocate Resources]
    G --> H[Track Emergency Deliveries]
    H --> I[Monitor Response Progress]
```

**Engineering decision:** Emergency mode is an administrative control, not an unrestricted override. Every override should be authorised, logged and traceable. Notifications should be targeted to relevant regions and stakeholders rather than unnecessarily alerting the entire network.

### 3.6 Role-Based Access Control (RBAC)

Nivara handles different types of users and sensitive operational information. Giving everyone access to everything would introduce security and data-integrity risks.

We implement a role-based access approach in which each user receives only the permissions necessary for their responsibilities.

| Capability | Donor | Shelter | Centre | Volunteer | Admin |
|---|---:|---:|---:|---:|---:|
| View available resources | ✓ | ✓ | ✓ | ✓ | ✓ |
| Create shelter requests | — | ✓ | — | — | ✓ |
| Manage own inventory | — | — | ✓ | — | ✓ |
| Accept delivery jobs | — | — | — | ✓ | ✓ |
| Make donations | ✓ | — | — | — | — |
| View administrative analytics | — | — | — | — | ✓ |
| Activate emergency mode | — | — | — | — | ✓ |

**Security design decisions:**

- Amazon Cognito provides the authentication foundation.
- JWT claims can carry verified identity and role information.
- Lambda functions enforce permissions on every protected operation.
- Ownership checks prevent shelters and centres from modifying other organisations' records.
- DynamoDB operations enforce stock and reservation constraints.
- Administrative overrides are audited.

Hiding a button in the frontend is not security. Nivara's access-control decisions must be enforced by the backend.

### 3.7 Location-Aware Relief Distribution

Nivara aims to provide geographical visibility across the humanitarian network.

Its map interface can display:

- Nearby collection centres.
- Shelters and their requirements.
- Available volunteers.
- Urgent requests.
- Active delivery assignments.
- Suggested delivery routes.

**Technology:** Leaflet, OpenStreetMap and routing services such as OSRM.

Location access should require user permission. Volunteer GPS information should only be shared with appropriate consent. When live tracking is unavailable, the platform should clearly display the last reported location and timestamp instead of presenting stale information as live GPS.

---

## 04. System Architecture

Nivara follows a modular, serverless architecture designed to separate presentation, business logic, authentication, persistence and external integrations.

### High-level architecture

```mermaid
flowchart TB
    subgraph CLIENT["CLIENT LAYER"]
        WEB["React + TypeScript + Vite"]
        MAP["Leaflet + OpenStreetMap"]
    end

    subgraph AUTH["IDENTITY LAYER"]
        COG["Amazon Cognito"]
    end

    subgraph API["API LAYER"]
        APIG["Amazon API Gateway HTTP API"]
    end

    subgraph COMPUTE["COMPUTE LAYER"]
        L1["Authentication & User Lambda"]
        L2["Inventory Lambda"]
        L3["Shelter Request Lambda"]
        L4["Reservation Lambda"]
        L5["Delivery Lambda"]
        L6["Analytics & Forecast Lambda"]
        L7["Emergency Coordination Lambda"]
    end

    subgraph DATA["DATA LAYER"]
        DB[("Amazon DynamoDB")]
    end

    subgraph EXTERNAL["EXTERNAL INTEGRATIONS"]
        WEATHER["Weather Data API"]
        ROUTE["OSRM Routing"]
        NOTIFY["Amazon SNS"]
    end

    WEB --> COG
    WEB --> APIG
    MAP --> WEB
    COG --> APIG

    APIG --> L1
    APIG --> L2
    APIG --> L3
    APIG --> L4
    APIG --> L5
    APIG --> L6
    APIG --> L7

    L1 --> DB
    L2 --> DB
    L3 --> DB
    L4 --> DB
    L5 --> DB
    L6 --> DB
    L7 --> DB

    L6 --> WEATHER
    L5 --> ROUTE
    L7 --> NOTIFY
```

*This diagram represents the target architecture. Only services actually provisioned and integrated should be marked as deployed in project demonstrations.*

### Why serverless?

We chose a serverless architecture because humanitarian demand is unpredictable.

A relief application may experience ordinary traffic most of the time and a sudden increase in activity during emergencies.

AWS Lambda and API Gateway allow backend execution to scale without managing a traditional application server. DynamoDB provides managed database infrastructure for high-volume application operations.

This approach reduces infrastructure-management overhead and lets development focus on application logic.

---

## 05. Technology Stack

| Layer | Technology | Purpose |
|---|---|---|
| Frontend | React | Component-based interface |
| Language | TypeScript | Type safety and maintainability |
| Build tool | Vite | Fast development and builds |
| Routing | React Router | Navigation and role-specific pages |
| Icons | Lucide React | Consistent interface icons |
| Backend | Node.js + TypeScript | Business logic |
| API | Amazon API Gateway | HTTP API communication |
| Compute | AWS Lambda | Serverless execution |
| Database | Amazon DynamoDB | Operational data storage |
| Authentication | Amazon Cognito | User identity and authentication |
| Infrastructure | AWS SAM | Infrastructure as code |
| Maps | Leaflet | Interactive maps |
| Map data | OpenStreetMap | Geographical information |
| Routing | OSRM | Route calculation |
| Notifications | Amazon SNS | Event notifications |
| Monitoring | Amazon CloudWatch | Logs and operational monitoring |
| Hosting | AWS Amplify | Frontend hosting and deployment |

---

## 06. How We Use AWS

AWS is not simply a hosting choice for Nivara. It forms the foundation of the platform's backend architecture.

### Amazon DynamoDB — Reliable Resource Management

Stores application data such as:

- User profiles and roles.
- Collection-centre inventory.
- Shelter requirements.
- Reservations and claims.
- Delivery records.
- Donation records.
- Audit events.
- Forecast results.

**Why DynamoDB?**

Humanitarian operations involve frequent inventory updates, request creation and concurrent reservation attempts. DynamoDB supports conditional writes and transactional operations, which are essential for protecting stock consistency.

### AWS Lambda — Business Logic

Separate Lambda functions can handle:

- User and role validation.
- Inventory updates.
- Shelter request processing.
- Resource matching.
- Atomic stock reservations.
- Delivery assignment.
- Forecast calculations.
- Emergency coordination.

**Why Lambda?**

It provides independent, event-driven backend execution without requiring us to operate servers.

### Amazon API Gateway — Frontend/Backend Communication

Exposes HTTP endpoints to connect the React frontend with backend Lambda functions.

**Why API Gateway?**

It provides a managed API entry point, centralising frontend communication with backend operations.

### Amazon Cognito — Identity and Access

Provides authentication infrastructure for the five stakeholder categories.

**Why Cognito?**

Authentication should be handled by a managed identity service rather than implemented through an insecure custom password system. Backend role and ownership checks remain essential.

### AWS SAM — Infrastructure as Code

Defines and manages the serverless resources required by Nivara.

**Why SAM?**

It makes infrastructure configuration repeatable and easier to version-control than relying entirely on manual console configuration.

### Amazon CloudWatch — Observability

Supports backend logging, monitoring and troubleshooting.

**Why CloudWatch?**

A humanitarian platform needs visibility into failed reservations, API errors and delivery-related operations.

### AWS Architecture Summary

| AWS Service | Responsibility |
|---|---|
| Amazon DynamoDB | Data persistence and transactional inventory updates |
| AWS Lambda | Backend business logic |
| Amazon API Gateway | API exposure and request routing |
| Amazon Cognito | Authentication |
| AWS SAM | Infrastructure definition and deployment |
| Amazon CloudWatch | Logging and monitoring |
| Amazon SNS | Notification delivery |
| AWS Amplify | Frontend hosting |

---

## 07. Data and Inventory Integrity

The platform's core data model is organised around the relationships between users, organisations, resources and delivery operations.

### Main entities

```mermaid
erDiagram
    USERS ||--o| SHELTERS : represents
    USERS ||--o| CENTRES : represents
    USERS ||--o| VOLUNTEERS : represents
    USERS ||--o| DONORS : represents

    CENTRES ||--o{ INVENTORY : maintains
    SHELTERS ||--o{ REQUESTS : creates
    REQUESTS ||--o{ RESERVATIONS : receives
    INVENTORY ||--o{ RESERVATIONS : allocates
    RESERVATIONS ||--o| DELIVERIES : supports
    VOLUNTEERS ||--o{ DELIVERIES : handles
    DONORS ||--o{ DONATIONS : makes

    USERS {
        string userId PK
        string role
        string status
    }

    CENTRES {
        string centreId PK
        string location
        string name
    }

    SHELTERS {
        string shelterId PK
        string location
        string name
    }

    INVENTORY {
        string inventoryId PK
        string centreId FK
        string itemType
        number available
        number reserved
    }

    REQUESTS {
        string requestId PK
        string shelterId FK
        string itemType
        number quantity
        string urgency
    }

    RESERVATIONS {
        string reservationId PK
        string requestId FK
        number quantity
        string status
    }

    DELIVERIES {
        string deliveryId PK
        string volunteerId FK
        string status
    }

    DONATIONS {
        string donationId PK
        string donorId FK
        number amount
        string status
    }
```

The actual DynamoDB implementation uses access-pattern-driven partition and sort keys rather than assuming relational foreign keys or joins.

### Inventory lifecycle

```mermaid
stateDiagram-v2
    [*] --> Available
    Available --> Reserved: Reservation confirmed
    Reserved --> Available: Reservation released
    Reserved --> PickedUp: Collection confirmed
    PickedUp --> Delivered: Delivery confirmed
    Reserved --> Expired: Reservation expires
    Expired --> Available: Stock released
```

Stock quantities should be tracked separately as available, reserved, picked-up and delivered. An expired reservation must be actively released through safe backend logic; DynamoDB TTL deletion alone is not a real-time stock-release mechanism.

---

## 08. Engineering Decisions: Why We Built It This Way

| Engineering challenge | Technical decision | Expected benefit |
|---|---|---|
| Unpredictable demand | Serverless architecture | Elastic backend execution |
| Concurrent inventory claims | DynamoDB transactions and conditional writes | Prevent over-allocation |
| Different stakeholder permissions | Cognito + backend RBAC | Controlled access |
| Geographical resource imbalance | Location-based matching | Better allocation decisions |
| Weather-driven demand | Weather-aware forecasting inputs | Earlier preparedness |
| Delayed shortage detection | Demand and inventory analysis | Proactive replenishment |
| Emergency coordination delays | Emergency mode and targeted alerts | Faster response coordination |
| Difficult troubleshooting | CloudWatch observability | Better operational visibility |

Our design philosophy is to protect the integrity of critical operations first, then optimise the experience around them.

---

## 09. Learning and Growth

Building Nivara involves more than developing a web application. It brings together cloud engineering, distributed systems, data modelling, security and humanitarian problem-solving.

### Technical learning

**Cloud-native engineering**

Understanding how to structure a serverless application using AWS Lambda, API Gateway and DynamoDB.

**Database consistency and concurrency**

Learning why traditional read-then-write inventory updates are unsafe and how conditional writes, transactions and idempotency help protect shared resources.

**Secure application architecture**

Understanding authentication versus authorisation, JWT validation, role-based permissions, least-privilege access and ownership validation.

**Data-driven decision-making**

Exploring how historical demand, inventory and weather information can be combined to identify potential future shortages.

**Geospatial systems**

Working with maps, coordinates, nearby-resource discovery and route calculation.

**System design**

Designing modular services, defining data access patterns, considering failure scenarios and separating recommendations from committed operations.

### What this project taught us

Technology becomes meaningful when it solves an actual coordination problem.

Nivara challenged us to think beyond individual features and consider the complete journey of a donation: where it originates, who needs it, how it is allocated, who transports it and whether it reaches its destination.

Our goal is not just to build another donation application. It is to explore how cloud technology and intelligent resource coordination can make humanitarian assistance more proactive, accountable and effective.

---

## 10. Getting Started

### Prerequisites

- Node.js and npm.
- Git.
- AWS account for cloud integrations.
- AWS CLI and AWS SAM CLI for infrastructure deployment.

### Clone the repository

```bash
git clone <YOUR_REPOSITORY_URL>
cd nivara
```

### Install dependencies

```bash
npm install
```

### Start the frontend

```bash
npm run dev
```

Open the local Vite development URL shown in your terminal.

### Backend setup

The backend infrastructure is designed around AWS SAM, Lambda, API Gateway and DynamoDB.

Once the backend infrastructure files and environment configuration are available:

```bash
cd backend
sam build
sam deploy --guided
```

Configure the frontend with the deployed API endpoint and the required Cognito configuration through environment variables.

**Never commit AWS credentials, secret keys or sensitive environment files to GitHub.**

---

## 11. Roadmap

- [x] React and TypeScript frontend foundation
- [x] Initial dashboard and inventory interface
- [ ] Complete five-role authentication and dashboards
- [ ] Backend API integration
- [ ] DynamoDB inventory and request persistence
- [ ] Atomic stock reservation and release
- [ ] Intelligent resource matching
- [ ] Location-based discovery and route coordination
- [ ] Weather-aware demand forecasting
- [ ] Future shortage prediction
- [ ] Emergency mode and targeted notifications
- [ ] Administrative analytics
- [ ] End-to-end testing and cloud deployment

*Update the checklist as each feature is genuinely implemented and verified.*

---

## 12. Future Possibilities

Nivara's architecture can be extended to support:

- Machine-learning-based demand forecasting trained on verified historical data.
- Automated resource redistribution recommendations.
- Integration with verified NGOs and disaster-response organisations.
- Real-time delivery tracking with volunteer consent.
- Payment gateway integration for transparent monetary donations.
- Regional emergency data integrations.
- Advanced optimisation algorithms for multi-centre allocation and delivery planning.
- Multilingual interfaces for wider accessibility.

---

## 13. Our Vision

Imagine a world where a shelter's shortage is identified before supplies run out, where a nearby collection centre is automatically considered as a resource source, where volunteers can claim deliveries without inventory conflicts, and where donors can see how their contributions support real needs.

That is the future Nivara aims to help build.

**We don't just want to move donations. We want to make humanitarian resources move intelligently.**

<p align="center">
  <strong>🌍 NIVARA</strong><br/>
  <em>Connecting resources and delivering hope.</em>
</p>

---

<p align="center">
  Built with purpose, powered by technology, and driven by the belief that every resource should reach someone who needs it.
</p>
