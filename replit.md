# LoveFurniture AI Sales Agent & Staff Dashboard

## Overview

This is a full-stack AI-powered sales and analytics platform for LoveFurniture's dual webstore operations (lovefurniture.ie and lovefurniture.co.uk). The system provides two distinct interfaces:

1. **Customer-Facing AI Sales Agent**: An embeddable chat widget that acts as a conversational sales assistant, helping customers find products, check availability, get delivery information, and receive personalized recommendations.

2. **Internal Staff Dashboard**: A protected analytics and management interface for staff to view sales metrics, monitor inventory, track low-stock items, and interact with an AI assistant for business intelligence queries.

The application syncs product data from Magento stores for both regions and uses AI (OpenAI) to provide intelligent conversational experiences for both customers and staff.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Framework**: React 18 with TypeScript, built using Vite as the build tool and development server.

**UI Component Library**: Shadcn/ui (Radix UI primitives) with the "new-york" style preset, providing accessible, composable components. The design follows a hybrid approach with two distinct visual paradigms:
- Customer chat widget: Warm, approachable e-commerce chat experience
- Staff dashboard: Clean, data-focused internal tool inspired by Linear/Notion

**Styling**: Tailwind CSS with custom design tokens defined in CSS variables, supporting both light and dark themes. Typography uses Inter for UI/body text and DM Sans for headings.

**State Management**: TanStack Query (React Query) for server state management, with custom query client configuration for API interactions and authentication token handling.

**Routing**: Wouter for lightweight client-side routing with routes for login, widget, and dashboard sections.

**Authentication**: Context-based auth provider storing JWT tokens in localStorage, with automatic token injection into API requests via custom fetch wrapper.

### Backend Architecture

**Runtime**: Node.js with Express.js server using TypeScript and ESM modules.

**API Design**: RESTful endpoints under `/api` namespace with JSON request/response format. Raw body buffering enabled for webhook integrations (e.g., Stripe).

**Authentication & Authorization**: JWT-based authentication with bcrypt password hashing. Auth middleware validates Bearer tokens on protected routes. Rate limiting applied to public endpoints (30 requests per minute).

**Logging**: Custom logging middleware that captures request method, path, status code, duration, and response bodies for API routes.

**Build Process**: Custom esbuild-based server bundler that bundles allowlisted dependencies to reduce cold start times. Client built separately with Vite. Production serves static files from dist/public.

**Development Environment**: Vite middleware mode with HMR over WebSocket, integrated with Replit-specific development plugins.

### Data Storage Solutions

**Database**: PostgreSQL via Neon serverless driver with WebSocket connections for serverless compatibility.

**ORM**: Drizzle ORM with schema-first approach. Schema definitions in `shared/schema.ts` are shared between client and server for type safety.

**Schema Design**:
- `staff_users`: Dashboard authentication and user management
- `products`: Synced product catalog from both Magento stores with store_code differentiation
- `product_embeddings`: Vector embeddings for semantic product search
- `categories`: Product categorization hierarchy
- `conversations` & `messages`: Customer chat history and context
- `sales_orders` & `order_items`: Transaction records for analytics
- `sync_logs`: Magento data synchronization tracking

**Indexes**: Strategic indexes on store_code, category_id, SKU, and session_id for optimized queries.

**Storage Abstraction**: Storage interface pattern (`IStorage`) provides clean separation between data access and business logic, making testing and maintenance easier.

### AI Integration

**Provider**: OpenAI API (currently configured for GPT-5, latest model as of August 2025) for conversational AI experiences.

**Customer Chat AI**: Processes customer queries with context from product catalog, provides recommendations, answers questions about availability and delivery.

**Staff Assistant AI**: Analyzes sales data, inventory levels, and business metrics to answer analytical queries from dashboard users.

**Vector Search**: Product embeddings stored for semantic similarity search, enabling intelligent product recommendations beyond keyword matching.

**Input Sanitization**: All user inputs sanitized (HTML stripping, character escaping, length limits) before processing to prevent injection attacks.

## External Dependencies

### Third-Party Services

**OpenAI API**: Required for AI chat functionality. API key stored in `OPENAI_API_KEY` environment variable. System gracefully handles missing API key by initializing client as null.

**Neon Database**: PostgreSQL-compatible serverless database. Connection string required in `DATABASE_URL` environment variable.

**Magento E-commerce Platform**: External product data source for both lovefurniture.ie and lovefurniture.co.uk stores. System syncs products, categories, and inventory data.

### UI Component Libraries

- **Radix UI**: Headless UI primitives (@radix-ui/* packages) for accessible, unstyled components
- **Lucide React**: Icon library for consistent iconography
- **Recharts**: Charting library for analytics visualizations (implied by chart component)
- **React Hook Form**: Form state management with Zod validation (@hookform/resolvers)

### Build & Development Tools

- **Vite**: Frontend build tool and dev server with React plugin
- **Tailwind CSS**: Utility-first CSS framework with PostCSS
- **TypeScript**: Type safety across full stack
- **Drizzle Kit**: Database migration and schema management CLI
- **ESBuild**: Fast server bundling for production

### Authentication & Security

- **jsonwebtoken**: JWT token generation and verification
- **bcrypt**: Password hashing
- **express-rate-limit**: API rate limiting middleware
- **express-session**: Session management (with connect-pg-simple for PostgreSQL session store)

### Session Storage

**Memorystore**: In-memory session storage for development, with PostgreSQL session store (connect-pg-simple) option for production persistence.

**Session Secret**: Stored in `SESSION_SECRET` environment variable, defaults to "lovefurniture-secret-key" for development.