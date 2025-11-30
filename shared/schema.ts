import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, timestamp, boolean, decimal, jsonb, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { relations } from "drizzle-orm";

// Staff users for dashboard authentication
export const staffUsers = pgTable("staff_users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  name: text("name").notNull(),
  role: text("role").notNull().default("staff"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertStaffUserSchema = createInsertSchema(staffUsers).pick({
  username: true,
  password: true,
  name: true,
  role: true,
});

export type InsertStaffUser = z.infer<typeof insertStaffUserSchema>;
export type StaffUser = typeof staffUsers.$inferSelect;

// Products synced from Magento
export const products = pgTable("products", {
  id: varchar("id").primaryKey(),
  magentoId: integer("magento_id").notNull(),
  sku: text("sku").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  shortDescription: text("short_description"),
  price: decimal("price", { precision: 10, scale: 2 }).notNull(),
  specialPrice: decimal("special_price", { precision: 10, scale: 2 }),
  imageUrl: text("image_url"),
  thumbnailUrl: text("thumbnail_url"),
  categoryId: integer("category_id"),
  categoryName: text("category_name"),
  stockQty: integer("stock_qty").default(0),
  isInStock: boolean("is_in_stock").default(true),
  storeCode: text("store_code").notNull(), // 'ie' or 'uk'
  deliveryInfo: text("delivery_info"),
  attributes: jsonb("attributes"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  storeIdx: index("products_store_idx").on(table.storeCode),
  categoryIdx: index("products_category_idx").on(table.categoryId),
  skuIdx: index("products_sku_idx").on(table.sku),
}));

export const insertProductSchema = createInsertSchema(products).omit({ updatedAt: true });
export type InsertProduct = z.infer<typeof insertProductSchema>;
export type Product = typeof products.$inferSelect;

// Product embeddings for vector search (stored as JSON array for simplicity)
export const productEmbeddings = pgTable("product_embeddings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  productId: varchar("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  embedding: jsonb("embedding"),
  textContent: text("text_content").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  productIdx: index("embeddings_product_idx").on(table.productId),
}));

export const insertProductEmbeddingSchema = createInsertSchema(productEmbeddings).omit({ id: true, createdAt: true });
export type InsertProductEmbedding = z.infer<typeof insertProductEmbeddingSchema>;
export type ProductEmbedding = typeof productEmbeddings.$inferSelect;

// Categories from Magento
export const categories = pgTable("categories", {
  id: varchar("id").primaryKey(),
  magentoId: integer("magento_id").notNull(),
  name: text("name").notNull(),
  parentId: integer("parent_id"),
  level: integer("level").default(1),
  storeCode: text("store_code").notNull(),
  productCount: integer("product_count").default(0),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertCategorySchema = createInsertSchema(categories).omit({ updatedAt: true });
export type InsertCategory = z.infer<typeof insertCategorySchema>;
export type Category = typeof categories.$inferSelect;

// Chat conversations
export const conversations = pgTable("conversations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sessionId: text("session_id").notNull(),
  storeCode: text("store_code").notNull(),
  customerEmail: text("customer_email"),
  status: text("status").default("active"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  sessionIdx: index("conversations_session_idx").on(table.sessionId),
}));

export const insertConversationSchema = createInsertSchema(conversations).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertConversation = z.infer<typeof insertConversationSchema>;
export type Conversation = typeof conversations.$inferSelect;

// Chat messages
export const messages = pgTable("messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  conversationId: varchar("conversation_id").notNull().references(() => conversations.id, { onDelete: "cascade" }),
  role: text("role").notNull(), // 'user' | 'assistant' | 'system'
  content: text("content").notNull(),
  metadata: jsonb("metadata"), // For product recommendations, etc.
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  conversationIdx: index("messages_conversation_idx").on(table.conversationId),
}));

export const insertMessageSchema = createInsertSchema(messages).omit({ id: true, createdAt: true });
export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type Message = typeof messages.$inferSelect;

// Sales data (aggregated from Magento)
export const salesOrders = pgTable("sales_orders", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  magentoOrderId: text("magento_order_id").notNull().unique(),
  storeCode: text("store_code").notNull(),
  customerEmail: text("customer_email"),
  subtotal: decimal("subtotal", { precision: 10, scale: 2 }).notNull(),
  grandTotal: decimal("grand_total", { precision: 10, scale: 2 }).notNull(),
  status: text("status").notNull(),
  itemCount: integer("item_count").default(0),
  createdAt: timestamp("created_at").notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  storeIdx: index("orders_store_idx").on(table.storeCode),
  createdAtIdx: index("orders_created_at_idx").on(table.createdAt),
}));

export const insertSalesOrderSchema = createInsertSchema(salesOrders).omit({ id: true, updatedAt: true });
export type InsertSalesOrder = z.infer<typeof insertSalesOrderSchema>;
export type SalesOrder = typeof salesOrders.$inferSelect;

// Order items for analytics
export const orderItems = pgTable("order_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orderId: varchar("order_id").notNull().references(() => salesOrders.id, { onDelete: "cascade" }),
  productId: varchar("product_id"),
  sku: text("sku").notNull(),
  name: text("name").notNull(),
  qty: integer("qty").notNull(),
  price: decimal("price", { precision: 10, scale: 2 }).notNull(),
  rowTotal: decimal("row_total", { precision: 10, scale: 2 }).notNull(),
}, (table) => ({
  orderIdx: index("order_items_order_idx").on(table.orderId),
  skuIdx: index("order_items_sku_idx").on(table.sku),
}));

export const insertOrderItemSchema = createInsertSchema(orderItems).omit({ id: true });
export type InsertOrderItem = z.infer<typeof insertOrderItemSchema>;
export type OrderItem = typeof orderItems.$inferSelect;

// Sync logs for tracking data imports
export const syncLogs = pgTable("sync_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  syncType: text("sync_type").notNull(), // 'products' | 'orders' | 'categories'
  storeCode: text("store_code").notNull(),
  status: text("status").notNull(), // 'started' | 'completed' | 'failed'
  recordsProcessed: integer("records_processed").default(0),
  errorMessage: text("error_message"),
  startedAt: timestamp("started_at").defaultNow().notNull(),
  completedAt: timestamp("completed_at"),
});

export const insertSyncLogSchema = createInsertSchema(syncLogs).omit({ id: true, startedAt: true });
export type InsertSyncLog = z.infer<typeof insertSyncLogSchema>;
export type SyncLog = typeof syncLogs.$inferSelect;

// Relations
export const conversationsRelations = relations(conversations, ({ many }) => ({
  messages: many(messages),
}));

export const messagesRelations = relations(messages, ({ one }) => ({
  conversation: one(conversations, {
    fields: [messages.conversationId],
    references: [conversations.id],
  }),
}));

export const salesOrdersRelations = relations(salesOrders, ({ many }) => ({
  items: many(orderItems),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(salesOrders, {
    fields: [orderItems.orderId],
    references: [salesOrders.id],
  }),
}));

// API request/response types
export const chatMessageSchema = z.object({
  message: z.string().min(1).max(2000),
  sessionId: z.string().optional(),
  storeCode: z.enum(["ie", "uk"]),
});

export type ChatMessageInput = z.infer<typeof chatMessageSchema>;

export const staffChatMessageSchema = z.object({
  message: z.string().min(1).max(5000),
  conversationId: z.string().optional(),
});

export type StaffChatMessageInput = z.infer<typeof staffChatMessageSchema>;

export const dateRangeSchema = z.object({
  startDate: z.string(),
  endDate: z.string(),
  storeCode: z.enum(["ie", "uk", "all"]).optional(),
});

export type DateRangeInput = z.infer<typeof dateRangeSchema>;

export const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

export type LoginInput = z.infer<typeof loginSchema>;

// Legacy types for compatibility
export const users = staffUsers;
export const insertUserSchema = insertStaffUserSchema;
export type InsertUser = InsertStaffUser;
export type User = StaffUser;
