
# 🛋️ ATELIER ZERO

**Premium 3D product configurator and e-commerce platform for furniture, architectural lighting and customizable interior objects.**

![Next.js](https://img.shields.io/badge/Next.js-000000?logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-000000?logo=threedotjs&logoColor=white)
![NestJS](https://img.shields.io/badge/NestJS-E0234E?logo=nestjs&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-2D3748?logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)

> A digital showroom for a fictional interior design brand. Customers explore products in 3D, change materials and dimensions, and save their own configurations.

> 🚧 **Status:** in development. Features below describe the intended platform; see the [roadmap](#-roadmap) for progress.

## 📑 Contents

[Features](#-features) · [Stack](#-stack) · [Architecture](#-architecture) · [Data model](#-data-model) · [Quickstart](#-quickstart) · [Security](#-security) · [Testing](#-testing) · [Deployment](#-deployment) · [Roadmap](#-roadmap) · [Author](#-author)

## ✨ Features

| Area | Planned capabilities |
|---|---|
| 🎬 Homepage | Cinematic intro, interactive 3D hero, scroll-driven transitions, editorial storytelling, responsive layouts |
| 🧊 3D configurator | Rotate, zoom, pan, hotspots; colors, materials, dimensions, components; live pricing and validation; saved configurations |
| 🛒 E-commerce | Accounts, catalog, search and filters, cart, wishlist, checkout, Stripe test payments, order tracking, email notifications |
| 📊 Admin panel | Products, 3D assets, inventory, low-stock monitoring, orders, customers, sales analytics |
| 🏢 B2B portal | Business verification, special pricing, project configurations, PDF quotations, bespoke requests |

**Visual identity:** off-white and warm neutrals, graphite, brushed metal, electric blue accents and oversized editorial typography.

**Rendering goals:** PBR materials, realistic lighting and reflections, shadows, optimized GLB/glTF assets and adaptive quality.

## 🧰 Stack

| Layer | Technologies |
|---|---|
| Frontend | Next.js, React, TypeScript, Tailwind CSS |
| 3D | Three.js, React Three Fiber, Drei |
| Motion | GSAP, Framer Motion |
| Backend | Node.js, NestJS |
| Data | PostgreSQL, Prisma |
| Services | Stripe, Cloudinary / Amazon S3 |
| Quality / infra | Vitest, Playwright, Docker, Vercel / AWS |

*This is the intended architecture; the current implementation may differ.*

## 🏗️ Architecture

```mermaid
flowchart LR
    U[Customer / Admin] --> W[Next.js app]
    W --> C[3D configurator<br/>Three.js / R3F]
    W -->|REST API| A[NestJS backend]
    A --> P[Prisma]
    P --> D[(PostgreSQL)]
    A --> S[Stripe]
    A --> M[Media and 3D storage]
```

## 🗄️ Data model

| Group | Entities |
|---|---|
| Users | User, Role, Address, BusinessAccount |
| Catalog | Product, Category, ProductVariant, Material, CustomizationOption, Inventory |
| Shopping | ProductConfiguration, Cart, CartItem, Wishlist |
| Sales | Order, OrderItem, Payment, Quotation |

## 👥 Roles

| Role | Access |
|---|---|
| Guest | Browse products and use public configurators |
| Customer | Account, wishlist, cart, configurations, orders |
| Business client | Professional pricing, quotations, project configurations |
| Administrator | Products, inventory, customers, orders, analytics |

## 🚀 Quickstart

**Prerequisites:** Node.js (LTS), npm, Git and PostgreSQL.

```bash
git clone https://github.com/MataProjekti/atelier-zero.git
cd atelier-zero
npm install
```

Create the `.env` files, then set up the database (run Prisma commands where `schema.prisma` can be found):

```bash
npx prisma generate
npx prisma migrate dev
npm run dev   # check package.json for available scripts
```

<details>
<summary><b>Environment variables (example)</b></summary>

```env
NODE_ENV=development
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/atelier_zero"
AUTH_SECRET="your-auth-secret"
STRIPE_SECRET_KEY="your-stripe-secret-key"
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY="your-stripe-publishable-key"
STRIPE_WEBHOOK_SECRET="your-stripe-webhook-secret"
CLOUDINARY_CLOUD_NAME="your-cloud-name"
CLOUDINARY_API_KEY="your-api-key"
CLOUDINARY_API_SECRET="your-api-secret"
```

Configure only what the implementation uses. **Never commit real credentials.**
</details>

## 🔐 Security

Design goals:

- Secure password handling and session management, with role checks enforced on the server.
- Request validation, input sanitization, rate limiting and centralized error handling.
- Tokenized Stripe flows, webhook signature verification and no stored card data.
- Transactional order processing and graceful fallbacks for asset loading.

## 🧪 Testing

| Type | Scope |
|---|---|
| Unit (Vitest) | Pricing, configuration rules, cart calculations |
| Integration | API, database, authentication, orders, payments |
| End-to-end (Playwright) | Registration, configurator, checkout, admin flows |
| Performance | Page load, 3D assets, rendering, Web Core Vitals |

## ☁️ Deployment

**Frontend on Vercel**

1. Set **Root Directory** to `apps/web`.
2. Set **Framework Preset** to `Next.js`.
3. Add production environment variables.
4. Deploy with `vercel --prod` or through a connected Git repository.

The NestJS backend and PostgreSQL need to be configured separately. Before going live, set up migrations, HTTPS, payment webhooks, 3D model compression, error monitoring and backups.

## 🗺️ Roadmap

| Phase | Focus | Status |
|---|---|---|
| 01 | Brand identity and visual direction | 🎨 Core concept |
| 02 | Homepage and navigation | 🚧 In development |
| 03 | Product catalog and detail pages | 🔄 Planned / evolving |
| 04 | 3D configurator | 🔄 Planned / evolving |
| 05 | Authentication and profiles | ⏳ Planned |
| 06 | Cart, wishlist, checkout | ⏳ Planned |
| 07 | Payments | ⏳ Planned |
| 08 | Admin dashboard | ⏳ Planned |
| 09 | B2B portal | ⏳ Planned |
| 10 | Testing and optimization | ⏳ Planned |
| 11 | Production deployment | ⏳ Planned |

**Later ideas:** AR visualization, room placement previews, AI design recommendations, collaborative sharing, multi-language and multi-currency support.

## 🧩 Engineering challenges

- Keeping 3D interaction smooth with detailed models.
- Keeping options, 3D model, specifications and price consistent.
- Keeping carts, orders, inventory and payments in sync.
- Modeling very different customization rules without unnecessary complexity.

## 🤝 Contributing

Use clear commit prefixes: `feat:`, `fix:`, `refactor:`, `perf:`, `style:`, `test:`, `docs:`.

## 👤 Author

**Mateja Aleksov**, Information Systems Graduate and Junior Software Developer

[GitHub](https://github.com/MataProjekti) · [Portfolio](https://sajt-mateja-aleksov-3v2fi1rw1-mateja-personal.vercel.app/) · [LinkedIn](https://www.linkedin.com/in/mateja-aleksov-03aa35272/)

## 📜 License

Personal portfolio project. Unless otherwise specified, rights to original code and design belong to the author. Third-party libraries and assets remain under their own licenses.

---

**ATELIER ZERO: where design meets technology.**
