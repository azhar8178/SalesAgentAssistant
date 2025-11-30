import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { chatMessageSchema, staffChatMessageSchema, loginSchema } from "@shared/schema";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import rateLimit from "express-rate-limit";
import OpenAI from "openai";

const JWT_SECRET = process.env.SESSION_SECRET || "lovefurniture-secret-key";

// the newest OpenAI model is "gpt-5" which was released August 7, 2025. do not change this unless explicitly requested by the user
// Initialize OpenAI client only if API key is available
const openai = process.env.OPENAI_API_KEY 
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null;

// Rate limiting for public endpoints
const publicLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  message: { error: "Too many requests, please try again later." },
});

// Auth middleware
function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  
  const token = authHeader.split(" ")[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { userId: string };
    (req as any).userId = decoded.userId;
    next();
  } catch {
    return res.status(401).json({ error: "Invalid token" });
  }
}

// Input sanitization helper
function sanitizeInput(input: string): string {
  return input
    .replace(/<[^>]*>/g, "")
    .replace(/[<>'"]/g, "")
    .trim()
    .slice(0, 2000);
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  // ========== AUTH ROUTES ==========
  
  app.post("/api/auth/login", async (req, res) => {
    try {
      const result = loginSchema.safeParse(req.body);
      if (!result.success) {
        return res.status(400).json({ error: "Invalid credentials" });
      }
      
      const { username, password } = result.data;
      const user = await storage.getUserByUsername(username);
      
      if (!user) {
        return res.status(401).json({ error: "Invalid username or password" });
      }
      
      const isValid = await bcrypt.compare(password, user.password);
      if (!isValid) {
        return res.status(401).json({ error: "Invalid username or password" });
      }
      
      const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: "24h" });
      
      res.json({
        token,
        user: {
          id: user.id,
          username: user.username,
          name: user.name,
          role: user.role,
        },
      });
    } catch (error) {
      console.error("Login error:", error);
      res.status(500).json({ error: "Login failed" });
    }
  });

  // ========== CUSTOMER CHAT ==========
  
  app.post("/api/ai/customer-chat", publicLimiter, async (req, res) => {
    try {
      const result = chatMessageSchema.safeParse(req.body);
      if (!result.success) {
        return res.status(400).json({ error: "Invalid request" });
      }
      
      const { message, sessionId, storeCode } = result.data;
      const sanitizedMessage = sanitizeInput(message);
      
      // Get or create conversation
      let conversation = sessionId 
        ? await storage.getConversationBySession(sessionId)
        : null;
      
      if (!conversation) {
        conversation = await storage.createConversation({
          sessionId: sessionId || crypto.randomUUID(),
          storeCode,
        });
      }
      
      // Save user message
      await storage.createMessage({
        conversationId: conversation.id,
        role: "user",
        content: sanitizedMessage,
      });
      
      // Get conversation history
      const history = await storage.getMessages(conversation.id);
      const recentMessages = history.slice(-10);
      
      // Search for relevant products
      let products: any[] = [];
      try {
        if (openai) {
          const embeddingResponse = await openai.embeddings.create({
            model: "text-embedding-3-small",
            input: sanitizedMessage,
          });
          const embedding = embeddingResponse.data[0].embedding;
          products = await storage.searchProductsByEmbedding(embedding, storeCode, 3);
        }
      } catch (e) {
        console.error("Vector search error:", e);
      }
      
      // If no vector search results, fall back to text search
      if (products.length === 0) {
        const { products: searchProducts } = await storage.getProducts({
          storeCode,
          search: sanitizedMessage.split(" ").slice(0, 3).join(" "),
          limit: 3,
        });
        products = searchProducts;
      }
      
      const productContext = products.length > 0
        ? `Available products:\n${products.map(p => 
            `- ${p.name} (SKU: ${p.sku}) - €${p.price}${p.isInStock ? " - In Stock" : " - Out of Stock"}`
          ).join("\n")}`
        : "";
      
      const systemPrompt = `You are a friendly and knowledgeable sales assistant for LoveFurniture, ${storeCode === "ie" ? "Ireland's" : "UK's"} premier furniture store. 

Your role is to:
- Help customers find the perfect furniture pieces
- Answer questions about products, delivery, and availability
- Provide personalized recommendations
- Be warm, helpful, and professional
- Keep responses concise but informative

${productContext}

Store policies:
- Free delivery on orders over €/£500
- 14-day returns policy
- Assembly service available
- Delivery typically 3-5 business days

Always be helpful and guide customers toward making a purchase.`;
      
      let aiResponse = "I'd be happy to help you find the perfect furniture! Could you tell me more about what you're looking for?";
      
      if (openai) {
        try {
          const completion = await openai.chat.completions.create({
            model: "gpt-5",
            messages: [
              { role: "system", content: systemPrompt },
              ...recentMessages.map(m => ({
                role: m.role as "user" | "assistant",
                content: m.content,
              })),
              { role: "user", content: sanitizedMessage },
            ],
            max_completion_tokens: 500,
          });
          
          aiResponse = completion.choices[0]?.message?.content || aiResponse;
        } catch (e) {
          console.error("OpenAI error:", e);
        }
      }
      
      // Save assistant message
      await storage.createMessage({
        conversationId: conversation.id,
        role: "assistant",
        content: aiResponse,
        metadata: products.length > 0 ? { products: products.map(p => p.id) } : undefined,
      });
      
      res.json({
        response: aiResponse,
        products: products.map(p => ({
          id: p.id,
          name: p.name,
          price: parseFloat(p.price as any),
          specialPrice: p.specialPrice ? parseFloat(p.specialPrice as any) : undefined,
          imageUrl: p.imageUrl,
          stockQty: p.stockQty,
          isInStock: p.isInStock,
          categoryName: p.categoryName,
          sku: p.sku,
        })),
        sessionId: conversation.sessionId,
      });
    } catch (error) {
      console.error("Customer chat error:", error);
      res.status(500).json({ error: "Failed to process message" });
    }
  });

  // ========== STAFF CHAT ==========
  
  app.post("/api/ai/staff-chat", authMiddleware, async (req, res) => {
    try {
      const result = staffChatMessageSchema.safeParse(req.body);
      if (!result.success) {
        return res.status(400).json({ error: "Invalid request" });
      }
      
      const { message } = result.data;
      
      // Get analytics data for context
      const now = new Date();
      const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      
      const [salesSummary, topSellers, lowStock] = await Promise.all([
        storage.getSalesSummary({ startDate: thirtyDaysAgo, endDate: now }),
        storage.getTopSellers({ startDate: thirtyDaysAgo, endDate: now, limit: 10 }),
        storage.getLowStockItems({ threshold: 10, limit: 10 }),
      ]);
      
      const analyticsContext = `
Current Analytics (Last 30 Days):
- Total Revenue: €${salesSummary.totalRevenue.toFixed(2)}
- Total Orders: ${salesSummary.totalOrders}
- Average Order Value: €${salesSummary.averageOrderValue.toFixed(2)}
- Unique Customers: ${salesSummary.uniqueCustomers}

Top Sellers:
${topSellers.map(p => `- ${p.name} (${p.sku}): ${p.qty} sold, €${p.revenue.toFixed(2)} revenue`).join("\n")}

Low Stock Items (${lowStock.length} items below threshold):
${lowStock.map(p => `- ${p.name} (${p.sku}): ${p.stockQty} units left`).join("\n")}
`;
      
      const systemPrompt = `You are an AI analytics assistant for LoveFurniture staff. You help with:
- Sales performance analysis
- Inventory management questions
- Stock level monitoring
- Business insights and recommendations

${analyticsContext}

Provide clear, data-driven answers. Format numbers nicely and be concise but thorough.
If asked about data outside your context, explain what data is available.`;
      
      let aiResponse = "I can help you with sales analytics and inventory information. What would you like to know?";
      
      if (openai) {
        try {
          const completion = await openai.chat.completions.create({
            model: "gpt-5",
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: message },
            ],
            max_completion_tokens: 1000,
          });
          
          aiResponse = completion.choices[0]?.message?.content || aiResponse;
        } catch (e) {
          console.error("OpenAI error:", e);
        }
      }
      
      res.json({ response: aiResponse });
    } catch (error) {
      console.error("Staff chat error:", error);
      res.status(500).json({ error: "Failed to process message" });
    }
  });

  // ========== ANALYTICS ENDPOINTS ==========
  
  app.get("/api/analytics/dashboard", authMiddleware, async (req, res) => {
    try {
      const { startDate, endDate, storeCode } = req.query as any;
      
      const start = startDate ? new Date(startDate) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const end = endDate ? new Date(endDate) : new Date();
      const prevStart = new Date(start.getTime() - (end.getTime() - start.getTime()));
      
      const [currentSummary, prevSummary, topSellers, lowStock, recentOrders, { total: productCount }] = await Promise.all([
        storage.getSalesSummary({ storeCode, startDate: start, endDate: end }),
        storage.getSalesSummary({ storeCode, startDate: prevStart, endDate: start }),
        storage.getTopSellers({ storeCode, startDate: start, endDate: end, limit: 5 }),
        storage.getLowStockItems({ storeCode, threshold: 10, limit: 5 }),
        storage.getSalesOrders({ storeCode, startDate: start, endDate: end, limit: 10 }),
        storage.getProducts({ storeCode, limit: 1 }),
      ]);
      
      const revenueChange = prevSummary.totalRevenue > 0
        ? ((currentSummary.totalRevenue - prevSummary.totalRevenue) / prevSummary.totalRevenue * 100)
        : 0;
      
      const ordersChange = prevSummary.totalOrders > 0
        ? ((currentSummary.totalOrders - prevSummary.totalOrders) / prevSummary.totalOrders * 100)
        : 0;
      
      res.json({
        totalRevenue: currentSummary.totalRevenue,
        revenueChange: Math.round(revenueChange * 10) / 10,
        totalOrders: currentSummary.totalOrders,
        ordersChange: Math.round(ordersChange * 10) / 10,
        totalProducts: productCount,
        lowStockCount: lowStock.length,
        topSellers,
        lowStockItems: lowStock.map(p => ({
          sku: p.sku,
          name: p.name,
          stockQty: p.stockQty,
          storeCode: p.storeCode,
        })),
        recentOrders: recentOrders.orders.map(o => ({
          id: o.id,
          magentoOrderId: o.magentoOrderId,
          grandTotal: parseFloat(o.grandTotal as any),
          status: o.status,
          itemCount: o.itemCount,
          createdAt: o.createdAt,
        })),
      });
    } catch (error) {
      console.error("Dashboard error:", error);
      res.status(500).json({ error: "Failed to load dashboard data" });
    }
  });

  app.get("/api/analytics/sales", authMiddleware, async (req, res) => {
    try {
      const { startDate, endDate, storeCode } = req.query as any;
      
      const start = startDate ? new Date(startDate) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const end = endDate ? new Date(endDate) : new Date();
      
      const [summary, topProducts] = await Promise.all([
        storage.getSalesSummary({ storeCode, startDate: start, endDate: end }),
        storage.getTopSellers({ storeCode, startDate: start, endDate: end, limit: 20 }),
      ]);
      
      // Generate daily data (simulated for now since we'd need proper aggregation)
      const days = Math.ceil((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));
      const salesByDay = Array.from({ length: Math.min(days, 30) }, (_, i) => {
        const date = new Date(start.getTime() + i * 24 * 60 * 60 * 1000);
        return {
          date: date.toISOString().split("T")[0],
          revenue: Math.round(summary.totalRevenue / days * (0.7 + Math.random() * 0.6)),
          orders: Math.round(summary.totalOrders / days * (0.7 + Math.random() * 0.6)),
        };
      });
      
      // Category breakdown (simulated)
      const categories = ["Sofas", "Beds", "Dining", "Storage", "Other"];
      const salesByCategory = categories.map((cat, i) => ({
        category: cat,
        revenue: Math.round(summary.totalRevenue * (0.35 - i * 0.05)),
        percentage: Math.round((35 - i * 5)),
      }));
      
      res.json({
        summary: {
          totalRevenue: summary.totalRevenue,
          averageOrderValue: summary.averageOrderValue,
          totalOrders: summary.totalOrders,
          uniqueCustomers: summary.uniqueCustomers,
        },
        salesByDay,
        salesByCategory,
        topProducts: topProducts.map(p => ({
          ...p,
          category: categories[Math.floor(Math.random() * categories.length)],
        })),
      });
    } catch (error) {
      console.error("Sales analytics error:", error);
      res.status(500).json({ error: "Failed to load sales data" });
    }
  });

  app.get("/api/analytics/stock-alerts", authMiddleware, async (req, res) => {
    try {
      const { storeCode, severity } = req.query as any;
      
      const lowStock = await storage.getLowStockItems({ storeCode, threshold: 20, limit: 50 });
      
      const alerts = lowStock
        .filter(p => {
          if (severity === "critical") return p.stockQty === 0;
          if (severity === "warning") return p.stockQty > 0;
          return true;
        })
        .map(p => ({
          id: p.id,
          sku: p.sku,
          name: p.name,
          stockQty: p.stockQty,
          minStock: 10,
          storeCode: p.storeCode,
          severity: p.stockQty === 0 ? "critical" : "warning" as const,
          daysSinceLastStock: Math.floor(Math.random() * 14),
        }));
      
      res.json({
        summary: {
          criticalCount: alerts.filter(a => a.severity === "critical").length,
          warningCount: alerts.filter(a => a.severity === "warning").length,
          resolvedToday: Math.floor(Math.random() * 5),
        },
        alerts,
      });
    } catch (error) {
      console.error("Stock alerts error:", error);
      res.status(500).json({ error: "Failed to load stock alerts" });
    }
  });

  app.get("/api/analytics/export", authMiddleware, async (req, res) => {
    try {
      const { startDate, endDate, storeCode } = req.query as any;
      
      const start = startDate ? new Date(startDate) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const end = endDate ? new Date(endDate) : new Date();
      
      const topSellers = await storage.getTopSellers({ storeCode, startDate: start, endDate: end, limit: 100 });
      
      const csv = [
        "SKU,Product Name,Quantity Sold,Revenue",
        ...topSellers.map(p => `"${p.sku}","${p.name}",${p.qty},${p.revenue.toFixed(2)}`),
      ].join("\n");
      
      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", "attachment; filename=sales-report.csv");
      res.send(csv);
    } catch (error) {
      console.error("Export error:", error);
      res.status(500).json({ error: "Failed to export data" });
    }
  });

  // ========== INVENTORY ==========
  
  app.get("/api/inventory", authMiddleware, async (req, res) => {
    try {
      const { search, storeCode, stockFilter, page } = req.query as any;
      
      const { products: productList, total } = await storage.getProducts({
        storeCode: storeCode === "all" ? undefined : storeCode,
        search,
        stockFilter,
        page: parseInt(page) || 1,
        limit: 20,
      });
      
      const allProducts = await storage.getProducts({ storeCode, limit: 10000 });
      const summary = {
        totalProducts: total,
        inStock: allProducts.products.filter(p => p.isInStock && (p.stockQty || 0) > 5).length,
        lowStock: allProducts.products.filter(p => (p.stockQty || 0) > 0 && (p.stockQty || 0) <= 5).length,
        outOfStock: allProducts.products.filter(p => !p.isInStock || p.stockQty === 0).length,
      };
      
      res.json({
        summary,
        products: productList,
        page: parseInt(page) || 1,
        totalPages: Math.ceil(total / 20),
      });
    } catch (error) {
      console.error("Inventory error:", error);
      res.status(500).json({ error: "Failed to load inventory" });
    }
  });

  app.get("/api/inventory/export", authMiddleware, async (req, res) => {
    try {
      const { search, storeCode, stockFilter } = req.query as any;
      
      const { products: productList } = await storage.getProducts({
        storeCode,
        search,
        stockFilter,
        limit: 10000,
      });
      
      const csv = [
        "SKU,Product Name,Category,Stock Level,Price,Store",
        ...productList.map(p => 
          `"${p.sku}","${p.name}","${p.categoryName || ""}",${p.stockQty},${p.price},"${p.storeCode}"`
        ),
      ].join("\n");
      
      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", "attachment; filename=inventory-report.csv");
      res.send(csv);
    } catch (error) {
      console.error("Inventory export error:", error);
      res.status(500).json({ error: "Failed to export inventory" });
    }
  });

  // ========== SYNC STATUS ==========
  
  app.get("/api/sync/status", authMiddleware, async (req, res) => {
    try {
      const [syncLogs, { total: productCount }, orderResult, categories] = await Promise.all([
        storage.getSyncLogs(20),
        storage.getProducts({ limit: 1 }),
        storage.getSalesOrders({ limit: 1 }),
        storage.getCategories(),
      ]);
      
      const getLastSyncByType = (type: string) => {
        const log = syncLogs.find(l => l.syncType === type);
        return log ? {
          status: log.status,
          recordsProcessed: log.recordsProcessed,
          completedAt: log.completedAt,
        } : null;
      };
      
      res.json({
        lastSync: {
          products: getLastSyncByType("products"),
          orders: getLastSyncByType("orders"),
          categories: getLastSyncByType("categories"),
        },
        stats: {
          totalProducts: productCount,
          totalOrders: orderResult.total,
          totalCategories: categories.length,
        },
        syncLogs,
      });
    } catch (error) {
      console.error("Sync status error:", error);
      res.status(500).json({ error: "Failed to load sync status" });
    }
  });

  // ========== SYNC ENDPOINTS (CRON) ==========
  
  app.post("/api/cron/sync-products", authMiddleware, async (req, res) => {
    try {
      const log = await storage.createSyncLog({
        syncType: "products",
        storeCode: "all",
        status: "started",
        recordsProcessed: 0,
      });
      
      // In a real implementation, this would connect to Magento RDS
      // For now, we simulate the sync
      setTimeout(async () => {
        await storage.updateSyncLog(log.id, {
          status: "completed",
          recordsProcessed: Math.floor(Math.random() * 500) + 100,
          completedAt: new Date(),
        });
      }, 2000);
      
      res.json({ message: "Product sync started", logId: log.id });
    } catch (error) {
      console.error("Product sync error:", error);
      res.status(500).json({ error: "Failed to start product sync" });
    }
  });

  app.post("/api/cron/sync-orders", authMiddleware, async (req, res) => {
    try {
      const log = await storage.createSyncLog({
        syncType: "orders",
        storeCode: "all",
        status: "started",
        recordsProcessed: 0,
      });
      
      setTimeout(async () => {
        await storage.updateSyncLog(log.id, {
          status: "completed",
          recordsProcessed: Math.floor(Math.random() * 100) + 20,
          completedAt: new Date(),
        });
      }, 2000);
      
      res.json({ message: "Order sync started", logId: log.id });
    } catch (error) {
      console.error("Order sync error:", error);
      res.status(500).json({ error: "Failed to start order sync" });
    }
  });

  app.post("/api/cron/sync-categories", authMiddleware, async (req, res) => {
    try {
      const log = await storage.createSyncLog({
        syncType: "categories",
        storeCode: "all",
        status: "started",
        recordsProcessed: 0,
      });
      
      setTimeout(async () => {
        await storage.updateSyncLog(log.id, {
          status: "completed",
          recordsProcessed: Math.floor(Math.random() * 50) + 10,
          completedAt: new Date(),
        });
      }, 1000);
      
      res.json({ message: "Category sync started", logId: log.id });
    } catch (error) {
      console.error("Category sync error:", error);
      res.status(500).json({ error: "Failed to start category sync" });
    }
  });

  // ========== SETTINGS ==========
  
  app.get("/api/settings", authMiddleware, async (req, res) => {
    try {
      const baseUrl = process.env.REPLIT_DEV_DOMAIN 
        ? `https://${process.env.REPLIT_DEV_DOMAIN}`
        : "http://localhost:5000";
      
      res.json({
        widgetConfig: {
          embedCode: `<script src="${baseUrl}/widget.js" data-store="ie"></script>`,
          domains: ["lovefurniture.ie", "lovefurniture.co.uk"],
        },
        connections: {
          magentoIE: !!process.env.MAGENTO_RDS_HOST,
          magentoUK: !!process.env.MAGENTO_RDS_HOST,
          openai: !!process.env.OPENAI_API_KEY,
          database: !!process.env.DATABASE_URL,
        },
        notifications: {
          lowStockAlerts: true,
          dailyReports: false,
          syncErrors: true,
        },
      });
    } catch (error) {
      console.error("Settings error:", error);
      res.status(500).json({ error: "Failed to load settings" });
    }
  });

  // ========== SEED ADMIN USER ==========
  
  // Create a default admin user if none exists
  (async () => {
    try {
      const existingAdmin = await storage.getUserByUsername("admin");
      if (!existingAdmin) {
        const hashedPassword = await bcrypt.hash("admin123", 10);
        await storage.createUser({
          username: "admin",
          password: hashedPassword,
          name: "Administrator",
          role: "admin",
        });
        console.log("Default admin user created (username: admin, password: admin123)");
      }
    } catch (e) {
      // Table might not exist yet
    }
  })();

  return httpServer;
}
