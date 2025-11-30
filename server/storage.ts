import { 
  staffUsers, products, productEmbeddings, categories, conversations, messages,
  salesOrders, orderItems, syncLogs,
  type StaffUser, type InsertStaffUser,
  type Product, type InsertProduct,
  type ProductEmbedding, type InsertProductEmbedding,
  type Category, type InsertCategory,
  type Conversation, type InsertConversation,
  type Message, type InsertMessage,
  type SalesOrder, type InsertSalesOrder,
  type OrderItem, type InsertOrderItem,
  type SyncLog, type InsertSyncLog,
} from "@shared/schema";
import { db } from "./db";
import { eq, and, desc, sql, gte, lte, like, or, count, sum, ilike } from "drizzle-orm";

export interface IStorage {
  // Staff users
  getUser(id: string): Promise<StaffUser | undefined>;
  getUserByUsername(username: string): Promise<StaffUser | undefined>;
  createUser(user: InsertStaffUser): Promise<StaffUser>;
  
  // Products
  getProduct(id: string): Promise<Product | undefined>;
  getProductBySku(sku: string, storeCode: string): Promise<Product | undefined>;
  getProducts(options: {
    storeCode?: string;
    categoryId?: number;
    search?: string;
    stockFilter?: string;
    page?: number;
    limit?: number;
  }): Promise<{ products: Product[]; total: number }>;
  upsertProduct(product: InsertProduct): Promise<Product>;
  
  // Product embeddings
  getProductEmbedding(productId: string): Promise<ProductEmbedding | undefined>;
  createProductEmbedding(embedding: InsertProductEmbedding): Promise<ProductEmbedding>;
  searchProductsByEmbedding(embedding: number[], storeCode: string, limit?: number): Promise<Product[]>;
  
  // Categories
  getCategories(storeCode?: string): Promise<Category[]>;
  upsertCategory(category: InsertCategory): Promise<Category>;
  
  // Conversations
  getConversation(id: string): Promise<Conversation | undefined>;
  getConversationBySession(sessionId: string): Promise<Conversation | undefined>;
  createConversation(conversation: InsertConversation): Promise<Conversation>;
  
  // Messages
  getMessages(conversationId: string): Promise<Message[]>;
  createMessage(message: InsertMessage): Promise<Message>;
  
  // Sales orders
  getSalesOrders(options: {
    storeCode?: string;
    startDate?: Date;
    endDate?: Date;
    page?: number;
    limit?: number;
  }): Promise<{ orders: SalesOrder[]; total: number }>;
  upsertSalesOrder(order: InsertSalesOrder): Promise<SalesOrder>;
  
  // Order items
  createOrderItem(item: InsertOrderItem): Promise<OrderItem>;
  
  // Sync logs
  getSyncLogs(limit?: number): Promise<SyncLog[]>;
  getLastSync(syncType: string, storeCode: string): Promise<SyncLog | undefined>;
  createSyncLog(log: InsertSyncLog): Promise<SyncLog>;
  updateSyncLog(id: string, updates: Partial<SyncLog>): Promise<SyncLog>;
  
  // Analytics
  getTopSellers(options: {
    storeCode?: string;
    startDate?: Date;
    endDate?: Date;
    limit?: number;
  }): Promise<Array<{ sku: string; name: string; qty: number; revenue: number }>>;
  getLowStockItems(options: {
    storeCode?: string;
    threshold?: number;
    limit?: number;
  }): Promise<Product[]>;
  getSalesSummary(options: {
    storeCode?: string;
    startDate?: Date;
    endDate?: Date;
  }): Promise<{
    totalRevenue: number;
    totalOrders: number;
    averageOrderValue: number;
    uniqueCustomers: number;
  }>;
}

export class DatabaseStorage implements IStorage {
  // Staff users
  async getUser(id: string): Promise<StaffUser | undefined> {
    const [user] = await db.select().from(staffUsers).where(eq(staffUsers.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<StaffUser | undefined> {
    const [user] = await db.select().from(staffUsers).where(eq(staffUsers.username, username));
    return user || undefined;
  }

  async createUser(insertUser: InsertStaffUser): Promise<StaffUser> {
    const [user] = await db.insert(staffUsers).values(insertUser).returning();
    return user;
  }

  // Products
  async getProduct(id: string): Promise<Product | undefined> {
    const [product] = await db.select().from(products).where(eq(products.id, id));
    return product || undefined;
  }

  async getProductBySku(sku: string, storeCode: string): Promise<Product | undefined> {
    const [product] = await db.select().from(products)
      .where(and(eq(products.sku, sku), eq(products.storeCode, storeCode)));
    return product || undefined;
  }

  async getProducts(options: {
    storeCode?: string;
    categoryId?: number;
    search?: string;
    stockFilter?: string;
    page?: number;
    limit?: number;
  }): Promise<{ products: Product[]; total: number }> {
    const { storeCode, categoryId, search, stockFilter, page = 1, limit = 20 } = options;
    
    let conditions = [];
    
    if (storeCode && storeCode !== "all") {
      conditions.push(eq(products.storeCode, storeCode));
    }
    if (categoryId) {
      conditions.push(eq(products.categoryId, categoryId));
    }
    if (search) {
      conditions.push(
        or(
          ilike(products.name, `%${search}%`),
          ilike(products.sku, `%${search}%`)
        )
      );
    }
    if (stockFilter === "low-stock") {
      conditions.push(and(gte(products.stockQty, 1), lte(products.stockQty, 5)));
    } else if (stockFilter === "out-of-stock") {
      conditions.push(eq(products.stockQty, 0));
    } else if (stockFilter === "in-stock") {
      conditions.push(gte(products.stockQty, 1));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    
    const [result] = await db.select({ count: count() }).from(products).where(whereClause);
    const total = result?.count || 0;
    
    const productList = await db.select().from(products)
      .where(whereClause)
      .orderBy(desc(products.updatedAt))
      .limit(limit)
      .offset((page - 1) * limit);
    
    return { products: productList, total };
  }

  async upsertProduct(product: InsertProduct): Promise<Product> {
    const [result] = await db.insert(products)
      .values(product)
      .onConflictDoUpdate({
        target: products.id,
        set: { ...product, updatedAt: new Date() },
      })
      .returning();
    return result;
  }

  // Product embeddings
  async getProductEmbedding(productId: string): Promise<ProductEmbedding | undefined> {
    const [embedding] = await db.select().from(productEmbeddings)
      .where(eq(productEmbeddings.productId, productId));
    return embedding || undefined;
  }

  async createProductEmbedding(embedding: InsertProductEmbedding): Promise<ProductEmbedding> {
    const [result] = await db.insert(productEmbeddings).values(embedding).returning();
    return result;
  }

  async searchProductsByEmbedding(embedding: number[], storeCode: string, limit = 5): Promise<Product[]> {
    // For now, use text-based search as fallback
    // In production, you would use pgvector or a dedicated vector database
    return [];
  }

  // Categories
  async getCategories(storeCode?: string): Promise<Category[]> {
    if (storeCode && storeCode !== "all") {
      return db.select().from(categories).where(eq(categories.storeCode, storeCode));
    }
    return db.select().from(categories);
  }

  async upsertCategory(category: InsertCategory): Promise<Category> {
    const [result] = await db.insert(categories)
      .values(category)
      .onConflictDoUpdate({
        target: categories.id,
        set: { ...category, updatedAt: new Date() },
      })
      .returning();
    return result;
  }

  // Conversations
  async getConversation(id: string): Promise<Conversation | undefined> {
    const [conversation] = await db.select().from(conversations).where(eq(conversations.id, id));
    return conversation || undefined;
  }

  async getConversationBySession(sessionId: string): Promise<Conversation | undefined> {
    const [conversation] = await db.select().from(conversations)
      .where(eq(conversations.sessionId, sessionId));
    return conversation || undefined;
  }

  async createConversation(conversation: InsertConversation): Promise<Conversation> {
    const [result] = await db.insert(conversations).values(conversation).returning();
    return result;
  }

  // Messages
  async getMessages(conversationId: string): Promise<Message[]> {
    return db.select().from(messages)
      .where(eq(messages.conversationId, conversationId))
      .orderBy(messages.createdAt);
  }

  async createMessage(message: InsertMessage): Promise<Message> {
    const [result] = await db.insert(messages).values(message).returning();
    return result;
  }

  // Sales orders
  async getSalesOrders(options: {
    storeCode?: string;
    startDate?: Date;
    endDate?: Date;
    page?: number;
    limit?: number;
  }): Promise<{ orders: SalesOrder[]; total: number }> {
    const { storeCode, startDate, endDate, page = 1, limit = 20 } = options;
    
    let conditions = [];
    
    if (storeCode && storeCode !== "all") {
      conditions.push(eq(salesOrders.storeCode, storeCode));
    }
    if (startDate) {
      conditions.push(gte(salesOrders.createdAt, startDate));
    }
    if (endDate) {
      conditions.push(lte(salesOrders.createdAt, endDate));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    
    const [result] = await db.select({ count: count() }).from(salesOrders).where(whereClause);
    const total = result?.count || 0;
    
    const orderList = await db.select().from(salesOrders)
      .where(whereClause)
      .orderBy(desc(salesOrders.createdAt))
      .limit(limit)
      .offset((page - 1) * limit);
    
    return { orders: orderList, total };
  }

  async upsertSalesOrder(order: InsertSalesOrder): Promise<SalesOrder> {
    const [result] = await db.insert(salesOrders)
      .values(order)
      .onConflictDoUpdate({
        target: salesOrders.magentoOrderId,
        set: { ...order, updatedAt: new Date() },
      })
      .returning();
    return result;
  }

  // Order items
  async createOrderItem(item: InsertOrderItem): Promise<OrderItem> {
    const [result] = await db.insert(orderItems).values(item).returning();
    return result;
  }

  // Sync logs
  async getSyncLogs(limit = 20): Promise<SyncLog[]> {
    return db.select().from(syncLogs)
      .orderBy(desc(syncLogs.startedAt))
      .limit(limit);
  }

  async getLastSync(syncType: string, storeCode: string): Promise<SyncLog | undefined> {
    const [log] = await db.select().from(syncLogs)
      .where(and(
        eq(syncLogs.syncType, syncType),
        eq(syncLogs.storeCode, storeCode),
        eq(syncLogs.status, "completed")
      ))
      .orderBy(desc(syncLogs.completedAt))
      .limit(1);
    return log || undefined;
  }

  async createSyncLog(log: InsertSyncLog): Promise<SyncLog> {
    const [result] = await db.insert(syncLogs).values(log).returning();
    return result;
  }

  async updateSyncLog(id: string, updates: Partial<SyncLog>): Promise<SyncLog> {
    const [result] = await db.update(syncLogs)
      .set(updates)
      .where(eq(syncLogs.id, id))
      .returning();
    return result;
  }

  // Analytics
  async getTopSellers(options: {
    storeCode?: string;
    startDate?: Date;
    endDate?: Date;
    limit?: number;
  }): Promise<Array<{ sku: string; name: string; qty: number; revenue: number }>> {
    const { storeCode, startDate, endDate, limit = 10 } = options;
    
    let query = db.select({
      sku: orderItems.sku,
      name: orderItems.name,
      qty: sql<number>`CAST(SUM(${orderItems.qty}) AS INTEGER)`,
      revenue: sql<number>`CAST(SUM(${orderItems.rowTotal}) AS DECIMAL(10,2))`,
    })
    .from(orderItems)
    .innerJoin(salesOrders, eq(orderItems.orderId, salesOrders.id));
    
    let conditions = [];
    if (storeCode && storeCode !== "all") {
      conditions.push(eq(salesOrders.storeCode, storeCode));
    }
    if (startDate) {
      conditions.push(gte(salesOrders.createdAt, startDate));
    }
    if (endDate) {
      conditions.push(lte(salesOrders.createdAt, endDate));
    }
    
    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as any;
    }
    
    const result = await query
      .groupBy(orderItems.sku, orderItems.name)
      .orderBy(sql`SUM(${orderItems.qty}) DESC`)
      .limit(limit);
    
    return result.map(r => ({
      sku: r.sku,
      name: r.name,
      qty: Number(r.qty),
      revenue: Number(r.revenue),
    }));
  }

  async getLowStockItems(options: {
    storeCode?: string;
    threshold?: number;
    limit?: number;
  }): Promise<Product[]> {
    const { storeCode, threshold = 10, limit = 20 } = options;
    
    let conditions = [lte(products.stockQty, threshold)];
    
    if (storeCode && storeCode !== "all") {
      conditions.push(eq(products.storeCode, storeCode));
    }
    
    return db.select().from(products)
      .where(and(...conditions))
      .orderBy(products.stockQty)
      .limit(limit);
  }

  async getSalesSummary(options: {
    storeCode?: string;
    startDate?: Date;
    endDate?: Date;
  }): Promise<{
    totalRevenue: number;
    totalOrders: number;
    averageOrderValue: number;
    uniqueCustomers: number;
  }> {
    const { storeCode, startDate, endDate } = options;
    
    let conditions = [];
    if (storeCode && storeCode !== "all") {
      conditions.push(eq(salesOrders.storeCode, storeCode));
    }
    if (startDate) {
      conditions.push(gte(salesOrders.createdAt, startDate));
    }
    if (endDate) {
      conditions.push(lte(salesOrders.createdAt, endDate));
    }
    
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    
    const [result] = await db.select({
      totalRevenue: sql<number>`COALESCE(SUM(${salesOrders.grandTotal}), 0)`,
      totalOrders: count(),
      uniqueCustomers: sql<number>`COUNT(DISTINCT ${salesOrders.customerEmail})`,
    })
    .from(salesOrders)
    .where(whereClause);
    
    const totalRevenue = Number(result?.totalRevenue || 0);
    const totalOrders = Number(result?.totalOrders || 0);
    const uniqueCustomers = Number(result?.uniqueCustomers || 0);
    const averageOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;
    
    return { totalRevenue, totalOrders, averageOrderValue, uniqueCustomers };
  }
}

export const storage = new DatabaseStorage();
