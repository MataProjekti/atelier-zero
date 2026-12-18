# ATELIER ZERO
### Premium 3D Product Configurator & E-Commerce Platform

**An immersive digital design studio for premium furniture, architectural lighting, and customizable interior objects.**

ATELIER ZERO is a premium 3D e-commerce platform concept that combines immersive product visualization, real-time customization, modern online shopping, and business management capabilities.

The platform is designed to simulate the digital experience of a high-end furniture and lighting brand, allowing customers to explore products in an interactive 3D environment, customize their appearance and specifications, and create personalized product configurations.

Rather than following the structure of a conventional online store, ATELIER ZERO focuses on the intersection of digital craftsmanship, interactive 3D technology, and sophisticated e-commerce experiences.

---

## Table of Contents

- [Project Overview](#project-overview)
- [Vision & Objectives](#vision--objectives)
- [Core Features](#core-features)
  - [Immersive Homepage](#1-immersive-homepage)
  - [Interactive 3D Product Configurator](#2-interactive-3d-product-configurator)
  - [E-Commerce Platform](#3-full-e-commerce-system)
  - [Administration Dashboard](#4-business-administration-panel)
  - [B2B Client Portal](#5-b2b-client-portal)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Database Design](#database-design)
- [User Roles & Permissions](#user-roles--permissions)
- [Security & Reliability](#security--reliability)
- [Testing Strategy](#testing-strategy)
- [Installation & Setup](#installation--setup)
- [Environment Variables](#environment-variables)
- [Development Workflow](#development-workflow)
- [Deployment](#deployment)
- [Project Roadmap](#project-roadmap)
- [Engineering Challenges](#engineering-challenges)
- [Future Improvements](#future-improvements)
- [Author](#author)
- [License](#license)

---

## Project Overview

ATELIER ZERO represents a digital showroom and commerce ecosystem for a fictional premium interior design brand specializing in:

- Designer furniture.
- Architectural lighting.
- Decorative objects.
- Customizable interior products.
- Premium materials and finishes.

The main concept is to give customers more control over their purchasing decisions through interactive product visualization.

Instead of relying exclusively on static product photographs, customers can interact with detailed 3D models, inspect individual components, experiment with materials, and visualize different product variations before making a purchase.

The platform combines several engineering disciplines:

- Modern frontend engineering.
- Full-stack web application development.
- Real-time 3D rendering.
- E-commerce architecture.
- Relational database design.
- Authentication and authorization.
- Payment processing.
- Business administration.
- Performance optimization.

## Vision & Objectives

The primary objective is to develop a sophisticated digital commerce platform that delivers an experience closer to an interactive architectural design studio than a traditional online store.

### Key Objectives

1. Create an immersive and visually distinctive digital storefront.
2. Develop interactive 3D product visualization and customization.
3. Implement a complete product catalog and shopping workflow.
4. Build reliable backend services and structured data models.
5. Introduce administrative tools for managing products, customers, inventory, and orders.
6. Support professional customers through a dedicated B2B experience.
7. Maintain performance, accessibility, security, and scalability.

---

# Core Features

## 1. Immersive Homepage

The homepage serves as the primary digital introduction to the ATELIER ZERO brand.

It is designed around editorial storytelling, immersive product presentation, and sophisticated motion design.

### Planned Experience

- Cinematic introductory animations.
- Interactive 3D hero product reacting to pointer movement.
- Scroll-driven product transitions.
- Editorial photography and visual storytelling.
- Interactive product categories.
- Featured collections and selected products.
- Brand philosophy and craftsmanship sections.
- Material and manufacturing presentations.
- Smooth transitions between application pages.
- Responsive layouts for desktop, tablet, and mobile.

### Design Philosophy

The visual identity combines:

- Off-white and warm neutral surfaces.
- Graphite and charcoal tones.
- Brushed metallic details.
- Carefully selected electric blue accents.
- Oversized editorial typography.
- Minimalist layouts.
- High-quality product imagery.
- Subtle motion and interaction design.

The objective is to create a consistent premium identity without compromising usability.

## 2. Interactive 3D Product Configurator

The 3D configurator is one of the central components of ATELIER ZERO.

It allows customers to interact with product models in real time and customize their appearance according to available product specifications.

### 3D Product Interaction

- 360-degree product rotation.
- Interactive camera controls.
- Zoom and detailed inspection.
- Panning and repositioning.
- Smooth camera transitions.
- Interactive product hotspots.
- Component selection.
- Reset camera and configuration controls.
- Responsive rendering.

### Product Customization

Depending on the product, customers can customize:

- Product colors.
- Material finishes.
- Wood types.
- Metal finishes.
- Glass and ceramic surfaces.
- Dimensions and proportions.
- Individual components.
- Optional accessories.
- Available product variants.

### Real-Time Configuration

The configurator is designed to update the product visualization immediately when a customer changes a configuration option.

The configuration system should also support:

- Dynamic pricing calculations.
- Configuration validation.
- Available material combinations.
- Product-specific customization rules.
- Configuration persistence.
- Saving and reopening configurations.
- Adding customized products to the shopping cart.

### Rendering & Visualization

The 3D experience focuses on realistic presentation through:

- Physically Based Rendering (PBR).
- High-quality material definitions.
- Realistic lighting.
- Environment reflections.
- Shadows and ambient occlusion where appropriate.
- Detailed product geometry.
- Optimized GLB/glTF assets.
- Adaptive rendering quality.

**Core technologies:** Three.js, React Three Fiber, Drei.

## 3. Full E-Commerce System

ATELIER ZERO is designed to support the complete customer purchasing journey.

### Customer Accounts

- User registration.
- Secure authentication.
- Login and logout.
- Password recovery.
- Customer profiles.
- Account settings.
- Saved delivery information.

### Product Catalog

- Product categories.
- Product detail pages.
- Product variants.
- Product specifications.
- Material information.
- Product availability.
- Search and filtering.
- Featured collections.

### Shopping Cart

- Add products to cart.
- Update product quantities.
- Remove products.
- Support customized product configurations.
- Automatic price recalculation.
- Cart persistence.

### Wishlist

- Save favorite products.
- Remove products from wishlist.
- Manage saved items.
- Move wishlist products into the shopping cart.

### Checkout & Payments

- Structured checkout process.
- Shipping information.
- Order summary.
- Payment integration.
- Stripe test-mode payments.
- Payment status handling.
- Order confirmation.

### Order Management

- Order history.
- Order details.
- Order status tracking.
- Purchase records.
- Customer order notifications.
- Administrative order management.

### Notifications

- Account-related emails.
- Order confirmation emails.
- Payment status notifications.
- Shipping and order updates.

## 4. Business Administration Panel

The administration dashboard provides operational control over the platform.

It is intended to support the day-to-day management of an online furniture and lighting business.

### Product Management

Administrators can:

- Create products.
- Edit product information.
- Delete or archive products.
- Manage categories.
- Upload product images and 3D assets.
- Configure product variants.
- Manage available materials.
- Define customization options.
- Set product prices.

### Inventory Management

- Track stock availability.
- Update inventory quantities.
- Manage product availability.
- Monitor low-stock products.
- Maintain inventory records.

### Order Management

- View customer orders.
- Inspect order details.
- Update order statuses.
- Review payment information.
- Manage order fulfillment.
- Access customer purchase history.

### Customer Management

- View registered customers.
- Inspect customer profiles.
- Manage account permissions.
- Review customer activity.

### Business Analytics

The dashboard is designed to provide useful operational insights, including:

- Total sales.
- Revenue trends.
- Number of orders.
- Average order value.
- Best-selling products.
- Product performance.
- Inventory overview.
- Customer activity.

## 5. B2B Client Portal

The B2B portal extends ATELIER ZERO beyond standard retail e-commerce.

It is intended for professional customers such as:

- Interior designers.
- Architects.
- Design studios.
- Hospitality businesses.
- Commercial furnishing companies.

### Business Accounts

- Business registration.
- Company profiles.
- Business account verification.
- Role-based access.
- Dedicated customer dashboards.

### Professional Pricing

- Special B2B pricing.
- Business-specific discounts.
- Customized product quotations.
- Professional order management.

### Project Configurations

Professional customers can:

- Save product configurations.
- Organize configurations by project.
- Create configurations for individual clients.
- Reopen and modify saved designs.
- Share configuration details.

### PDF Quotations

The platform is designed to support downloadable professional quotations containing:

- Company information.
- Product specifications.
- Selected materials.
- Dimensions.
- Configuration details.
- Individual product prices.
- Total estimated cost.

### Custom Product Requests

Business customers can submit requests for:

- Custom dimensions.
- Special material combinations.
- Product modifications.
- Bespoke manufacturing requirements.

---

# Technology Stack

The architecture is designed around modern web development technologies and a modular full-stack approach.

| Layer | Technology | Purpose |
|---|---|---|
| Frontend | Next.js | Application framework |
| UI | React | Component-based interface |
| Language | TypeScript | Type safety |
| Styling | Tailwind CSS | Responsive styling |
| Animation | GSAP | Advanced motion and scroll animations |
| Animation | Framer Motion | UI transitions and interactions |
| 3D Engine | Three.js | 3D rendering |
| 3D Integration | React Three Fiber | Three.js integration with React |
| 3D Utilities | Drei | 3D helpers and controls |
| Backend | Node.js | Server-side runtime |
| Backend Framework | NestJS | Modular backend architecture |
| Database | PostgreSQL | Relational data storage |
| ORM | Prisma | Database access and schema management |
| Payments | Stripe | Payment processing |
| Storage | Cloudinary / Amazon S3 | Media and asset storage |
| Unit Testing | Vitest | Unit and integration testing |
| E2E Testing | Playwright | Browser automation and end-to-end testing |
| Containers | Docker | Containerization |
| Deployment | Vercel / AWS | Application hosting |

*The technology list describes the intended architecture. Actual implementation details may vary depending on the current project configuration.*

---

# System Architecture

The platform is organized around a separation of frontend presentation, backend business logic, persistent data storage, and external integrations.

### High-Level Architecture

```text
                    ATELIER ZERO
                         |
          +--------------+--------------+
          |                             |
      FRONTEND                      BACKEND
          |                             |
       Next.js                    Node.js / NestJS
          |                             |
    React Components              REST API / Services
          |                             |
    3D Configurator               Business Logic
          |                             |
 Three.js / R3F                         |
                                        |
                   +--------------------+-------------------+
                   |                    |                   |
               PostgreSQL            Stripe             Storage
                   |                    |                   |
               Prisma ORM          Payments           3D Assets
                                                        Images
```

### Architectural Principles

- Separation of concerns.
- Modular application structure.
- Reusable UI components.
- Centralized business logic.
- Secure API communication.
- Consistent data validation.
- Structured error handling.
- Scalable database design.
- Optimized 3D asset delivery.

---

# Database Design

PostgreSQL provides the relational foundation for the platform.

The intended data model supports customers, products, customization options, configurations, shopping carts, orders, payments, and business accounts.

### Core Entities

| Entity | Responsibility |
|---|---|
| User | Customer and administrator accounts |
| Role | User permissions |
| Product | Main product information |
| Category | Product classification |
| ProductVariant | Available product variations |
| Material | Available materials and finishes |
| CustomizationOption | Configurable product properties |
| ProductConfiguration | Saved customized products |
| Cart | Customer shopping cart |
| CartItem | Individual cart entries |
| Wishlist | Saved customer products |
| Order | Customer purchase records |
| OrderItem | Products included in orders |
| Payment | Payment transaction records |
| Address | Customer delivery information |
| BusinessAccount | Professional customer profiles |
| Quotation | B2B price quotations |
| Inventory | Stock management |

### Data Integrity

The database design aims to maintain:

- Referential integrity.
- Unique identifiers.
- Appropriate foreign-key relationships.
- Consistent product pricing.
- Reliable order records.
- Configuration ownership.
- Transactional order processing.

---

# User Roles & Permissions

The platform is designed around role-based access control (RBAC).

| Role | Permissions |
|---|---|
| Guest | Browse products and interact with public configurators |
| Customer | Manage account, wishlist, cart, configurations, and orders |
| Business Client | Access professional pricing, quotations, and project configurations |
| Administrator | Manage products, inventory, customers, orders, and analytics |

Permissions should be enforced on the backend rather than relying exclusively on frontend visibility.

---

# Security & Reliability

Security is an important consideration throughout the application architecture.

### Authentication & Authorization

- Secure password handling.
- Authentication session management.
- Role-based authorization.
- Protected application routes.
- Server-side permission validation.

### API Security

- Request validation.
- Input sanitization.
- Centralized error handling.
- Rate limiting where appropriate.
- Secure environment variable management.
- Protection against common web vulnerabilities.

### Payment Security

- Stripe-hosted or tokenized payment flows.
- Server-side payment verification.
- Webhook signature verification.
- Payment status validation.
- No storage of raw payment card details.

### Reliability

- Database transaction handling.
- Consistent order creation.
- Error logging.
- Graceful failure handling.
- Asset loading fallbacks.

---

# Testing Strategy

Testing is intended to cover the critical functionality of the application.

### Unit Testing

Using Vitest:

- Pricing calculations.
- Configuration validation.
- Product customization rules.
- Cart calculations.
- Utility functions.
- Business logic.

### Integration Testing

- API endpoints.
- Database operations.
- Authentication flows.
- Order creation.
- Payment integration.
- Configuration persistence.

### End-to-End Testing

Using Playwright:

- User registration and login.
- Product browsing.
- 3D configurator interactions.
- Adding products to cart.
- Checkout workflow.
- Order management.
- Administrative workflows.

### Performance Testing

Particular attention should be given to:

- Initial page load.
- 3D asset loading.
- Rendering performance.
- Responsive behavior.
- Image optimization.
- Web Core Vitals.

---

# Installation & Setup

Follow these steps to run the project locally.

### Prerequisites

Make sure the following tools are installed:

- Node.js (LTS).
- npm.
- Git.
- PostgreSQL.
- A code editor such as Visual Studio Code.

### 1. Clone the Repository

```bash
git clone https://github.com/MataProjekti/atelier-zero.git
```

### 2. Navigate to the Project

```bash
cd atelier-zero
```

### 3. Install Dependencies

```bash
npm install
```

*If the repository uses npm workspaces or a monorepo structure, install dependencies from the root directory.*

### 4. Configure Environment Variables

Create the appropriate `.env` files based on the project's configuration.

See the [Environment Variables](#environment-variables) section.

### 5. Configure the Database

If PostgreSQL and Prisma are configured:

```bash
npx prisma generate
```

Apply database migrations:

```bash
npx prisma migrate dev
```

### 6. Start the Development Server

Use the development command defined in the root `package.json`.

For example:

```bash
npm run dev
```

The application should then be available at the local development URL printed in the terminal.

*Available scripts may differ depending on the current repository configuration.*

---

# Environment Variables

The following variables illustrate the configuration required by the intended architecture.

```env
# Application
NODE_ENV=development

# Database
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/atelier_zero"

# Authentication
AUTH_SECRET="your-auth-secret"

# Stripe
STRIPE_SECRET_KEY="your-stripe-secret-key"
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY="your-stripe-publishable-key"
STRIPE_WEBHOOK_SECRET="your-stripe-webhook-secret"

# Storage
CLOUDINARY_CLOUD_NAME="your-cloud-name"
CLOUDINARY_API_KEY="your-api-key"
CLOUDINARY_API_SECRET="your-api-secret"
```

Only configure variables required by the actual implementation.

**Never commit real credentials, API keys, database passwords, or private environment files to GitHub.**

---

# Development Workflow

The project follows a structured development workflow.

### Git Workflow

```bash
git add .
git commit -m "Describe your changes"
git push
```

### Suggested Commit Convention

- `feat:` New functionality.
- `fix:` Bug fixes.
- `refactor:` Code restructuring.
- `perf:` Performance improvements.
- `style:` Visual and styling changes.
- `test:` Testing improvements.
- `docs:` Documentation changes.

Examples:

```bash
git commit -m "feat: add interactive product configurator"
git commit -m "feat: implement product customization"
git commit -m "fix: improve 3D model loading"
git commit -m "perf: optimize product rendering"
git commit -m "docs: update project documentation"
```

---

# Deployment

The platform is intended to support production deployment through modern hosting infrastructure.

### Frontend Deployment

Vercel can be used to deploy the Next.js application.

Typical deployment workflow:

1. Connect the GitHub repository.
2. Configure the project build settings.
3. Add production environment variables.
4. Configure the production database and integrations.
5. Deploy the application.
6. Verify production functionality.

### Backend Deployment

If the backend is deployed separately, it can be hosted using a suitable cloud or container platform.

### Production Considerations

- Secure environment variables.
- Production database configuration.
- Database migrations.
- HTTPS.
- Payment webhook configuration.
- Optimized static assets.
- 3D model compression.
- Error monitoring.
- Backup strategy.

---

# Project Roadmap

The roadmap is organized into development phases.

| Phase | Focus | Status |
|---|---|---|
| 01 | Brand identity and visual direction | Core concept |
| 02 | Immersive homepage and navigation | In development |
| 03 | Product catalog and detail pages | Planned / evolving |
| 04 | Interactive 3D product configurator | Planned / evolving |
| 05 | Customer authentication and profiles | Planned |
| 06 | Cart, wishlist, and checkout | Planned |
| 07 | Payment integration | Planned |
| 08 | Administration dashboard | Planned |
| 09 | B2B client portal | Planned |
| 10 | Automated testing and optimization | Planned |
| 11 | Production deployment | Planned |

*Update the status of each phase as functionality is implemented and tested.*

---

# Engineering Challenges

The project explores several technically demanding areas of modern web application development.

### 1. Real-Time 3D Rendering

Maintaining smooth and responsive 3D interactions while presenting detailed product models requires careful management of geometry, materials, lighting, and rendering performance.

### 2. Dynamic Product Configuration

A configurable product requires a consistent relationship between the selected options, the rendered 3D model, product specifications, and the final price.

### 3. E-Commerce Business Logic

Shopping carts, orders, inventory, and payments must remain consistent across multiple application components and backend services.

### 4. Scalable Data Architecture

Products with different customization rules require a flexible data model that can support multiple product categories without introducing unnecessary complexity.

### 5. Performance Optimization

Large 3D assets and animation-heavy interfaces require optimization techniques to maintain a responsive experience across different devices.

### 6. Business Workflow Integration

The administration and B2B systems introduce additional requirements around permissions, pricing, quotations, and operational data management.

---

# Future Improvements

Potential future enhancements include:

- Advanced physically based material customization.
- Additional furniture and architectural lighting models.
- Augmented Reality (AR) product visualization.
- Web-based room placement and spatial previews.
- AI-assisted interior design recommendations.
- AI-powered product discovery.
- Saved design collections.
- Collaborative configuration sharing.
- Advanced B2B quotation workflows.
- Multi-language support.
- Multi-currency pricing.
- Product recommendation engine.
- Advanced sales analytics.

---

# What This Project Demonstrates

ATELIER ZERO is intended to demonstrate practical knowledge across multiple areas of software engineering.

| Area | Skills Demonstrated |
|---|---|
| Frontend Development | React, Next.js, TypeScript |
| UI Engineering | Responsive design, component architecture |
| 3D Web Development | Three.js, React Three Fiber |
| Animation | GSAP, Framer Motion |
| Backend Development | Node.js, NestJS, REST APIs |
| Database Engineering | PostgreSQL, Prisma, relational modeling |
| E-Commerce | Cart, checkout, orders, product management |
| Payment Integration | Stripe |
| Security | Authentication, RBAC, API validation |
| Testing | Vitest, Playwright |
| Deployment | Vercel, Docker, cloud infrastructure |

The project brings together interactive visualization and practical business functionality in a single application.

---

# Author

**Mateja Aleksov**

Information Systems Graduate | Junior Software Developer

- **GitHub:** [MataProjekti](https://github.com/MataProjekti)
- **Portfolio:** [Personal Portfolio](https://sajt-mateja-aleksov-3v2fi1rw1-mateja-personal.vercel.app/)
- **LinkedIn:** [Mateja Aleksov](https://www.linkedin.com/in/mateja-aleksov-03aa35272/)

---

# License

This project is developed as a personal portfolio and software engineering project.

Unless otherwise specified, all rights to original project code and design belong to the author. Third-party libraries, assets, and resources remain subject to their respective licenses.

---

**ATELIER ZERO — Where design meets technology.**
