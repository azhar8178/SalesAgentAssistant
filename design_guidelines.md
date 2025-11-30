# Design Guidelines: LoveFurniture AI Sales Agent & Staff Dashboard

## Design Approach

**Hybrid Approach**: This project requires two distinct interface paradigms:
- **Customer Chat Widget**: Inspired by modern e-commerce chat experiences (Intercom, Shopify, Drift) - warm, approachable, sales-oriented
- **Staff Dashboard**: Following Linear/Notion patterns for modern internal tools - clean, data-focused, efficient

## Typography System

**Font Families** (via Google Fonts):
- Primary: Inter (UI, body, chat interface)
- Accent: DM Sans (headings, dashboard titles)

**Chat Widget Scale**:
- Chat messages: 14px (0.875rem) regular
- Product titles: 16px (1rem) semibold
- Widget header: 18px (1.125rem) bold
- Small text (timestamps, metadata): 12px (0.75rem)

**Dashboard Scale**:
- Page headings: 32px (2rem) bold
- Section titles: 24px (1.5rem) semibold
- Card headings: 18px (1.125rem) semibold
- Body text: 15px (0.9375rem) regular
- Data labels: 13px (0.8125rem) medium

## Layout System

**Spacing Primitives**: Use Tailwind units of **2, 4, 6, 8, 12, 16** (e.g., p-4, gap-6, mt-8)

**Chat Widget Layout**:
- Collapsed: Fixed bottom-right (64px × 64px circle button), 20px from edges
- Expanded: 400px × 600px panel on desktop, full-screen on mobile
- Message padding: p-4 for bubbles, gap-4 between messages
- Product card padding: p-6

**Dashboard Layout**:
- Sidebar: Fixed 240px width on desktop, collapsible on tablet/mobile
- Main content: max-w-7xl container with px-8 py-6
- Card spacing: gap-6 for grids
- Section spacing: mb-12 between major sections

## Component Library

### Chat Widget Components

**Chat Bubble**:
- Customer messages: Aligned right, rounded-2xl, max-w-xs
- AI messages: Aligned left, rounded-2xl, max-w-md
- Tail indicators for message direction
- Avatar (AI): 32px circle with icon/logo

**Product Cards** (inline chat):
- Image: 120px × 120px, rounded-lg
- Title: 2-line truncation
- Price: Bold, larger size
- CTA button: Full-width, rounded-lg
- Stock indicator: Small badge
- Layout: Flex row on desktop, flex column on mobile

**Input Area**:
- Multi-line textarea with rounded-xl border
- Send button: 40px circle icon button, positioned absolute right
- Suggested prompts: Horizontal scrollable chips below input
- Height: Expands up to 120px max

**Widget Header**:
- Height: 64px
- Logo/Brand: Left-aligned, 32px height
- Status indicator: "Online" badge
- Minimize/Close: Icon buttons right-aligned
- Subtle shadow separator

### Dashboard Components

**Sidebar Navigation**:
- Logo area: 64px height
- Nav items: 44px height each, rounded-lg, with icons (24px)
- Section dividers: Labeled groups
- User profile: Bottom-pinned, 56px height

**Analytics Cards**:
- Grid: grid-cols-1 md:grid-cols-2 lg:grid-cols-4
- Height: min-h-[140px]
- Padding: p-6
- Content: Label (small, uppercase), value (large, bold), trend indicator
- Border: Subtle rounded-xl with shadow

**Data Tables**:
- Header row: Sticky, semibold, 48px height
- Body rows: 56px height, hover state
- Zebra striping for readability
- Action buttons: Icon buttons, right-aligned
- Pagination: Bottom-right, 40px height controls

**Chat Interface (Staff)**:
- Full-height layout (calc(100vh - header))
- Messages: Similar to customer widget but more compact
- Code blocks: Monospace font for data queries
- Export buttons: Inline with results

**Report Sections**:
- Chart containers: Aspect ratio 16:9, rounded-xl
- Date range picker: Inline, prominent placement
- Filter bar: Sticky top, 64px height, flex layout
- Export button: Top-right corner

### Form Elements

**Input Fields**:
- Height: 44px (48px for textareas minimum)
- Padding: px-4 py-3
- Border radius: rounded-lg
- Labels: mb-2, semibold, 14px
- Helper text: mt-1, 13px

**Buttons**:
- Primary: 44px height, px-6, rounded-lg, semibold
- Secondary: Same dimensions, outlined variant
- Icon buttons: 40px square, rounded-full
- Disabled state: Reduced opacity

**Authentication Pages**:
- Centered card: max-w-md, p-8
- Logo: Centered, 64px height, mb-8
- Form spacing: gap-4
- CTA button: Full width
- Footer links: Centered, mt-6

## Images

**Chat Widget**:
- Product images: 120px × 120px thumbnails in chat cards, 600px × 600px in expanded view
- AI avatar: 32px circular icon or brand logo

**Dashboard**:
- No hero image (utility-focused)
- Product thumbnails: 48px × 48px in data tables
- Chart placeholders: Use charting libraries (Chart.js, Recharts)
- Empty states: 240px × 240px centered illustrations

## Responsive Breakpoints

- Mobile: < 768px (single column, full-screen chat)
- Tablet: 768px - 1024px (2-column grids, sidebar collapse)
- Desktop: > 1024px (full multi-column layouts)

## Embeddable Widget Script Considerations

- Widget loads in shadow DOM for style isolation
- Z-index: 9999 for overlay positioning
- Transition: slide-up animation (300ms ease-out)
- Focus trap when expanded
- Accessible close on ESC key