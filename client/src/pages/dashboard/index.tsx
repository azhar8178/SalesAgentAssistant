import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format, subDays } from "date-fns";
import { DateRange } from "react-day-picker";
import { StatCard } from "@/components/dashboard/stat-card";
import { DataTable } from "@/components/dashboard/data-table";
import { DateRangePicker } from "@/components/dashboard/date-range-picker";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DollarSign,
  ShoppingCart,
  Package,
  AlertTriangle,
  TrendingUp,
  Store,
} from "lucide-react";

interface DashboardData {
  totalRevenue: number;
  revenueChange: number;
  totalOrders: number;
  ordersChange: number;
  totalProducts: number;
  lowStockCount: number;
  topSellers: Array<{
    sku: string;
    name: string;
    qty: number;
    revenue: number;
  }>;
  lowStockItems: Array<{
    sku: string;
    name: string;
    stockQty: number;
    storeCode: string;
  }>;
  recentOrders: Array<{
    id: string;
    magentoOrderId: string;
    grandTotal: number;
    status: string;
    itemCount: number;
    createdAt: string;
  }>;
}

export default function DashboardOverview() {
  const [dateRange, setDateRange] = useState<DateRange | undefined>({
    from: subDays(new Date(), 29),
    to: new Date(),
  });
  const [storeFilter, setStoreFilter] = useState<string>("all");

  const { data, isLoading } = useQuery<DashboardData>({
    queryKey: [
      "/api/analytics/dashboard",
      dateRange?.from?.toISOString(),
      dateRange?.to?.toISOString(),
      storeFilter,
    ],
  });

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-IE", {
      style: "currency",
      currency: "EUR",
    }).format(amount);
  };

  const topSellersColumns = [
    { key: "sku", header: "SKU", className: "font-mono text-sm" },
    { key: "name", header: "Product Name" },
    {
      key: "qty",
      header: "Qty Sold",
      render: (item: any) => (
        <Badge variant="secondary">{item.qty}</Badge>
      ),
    },
    {
      key: "revenue",
      header: "Revenue",
      render: (item: any) => (
        <span className="font-medium">{formatCurrency(item.revenue)}</span>
      ),
    },
  ];

  const lowStockColumns = [
    { key: "sku", header: "SKU", className: "font-mono text-sm" },
    { key: "name", header: "Product Name" },
    {
      key: "stockQty",
      header: "Stock Level",
      render: (item: any) => (
        <Badge variant={item.stockQty <= 5 ? "destructive" : "outline"}>
          {item.stockQty} units
        </Badge>
      ),
    },
    {
      key: "storeCode",
      header: "Store",
      render: (item: any) => (
        <Badge variant="outline" className="uppercase">
          {item.storeCode}
        </Badge>
      ),
    },
  ];

  const recentOrdersColumns = [
    { key: "magentoOrderId", header: "Order ID", className: "font-mono text-sm" },
    {
      key: "grandTotal",
      header: "Total",
      render: (item: any) => (
        <span className="font-medium">{formatCurrency(item.grandTotal)}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (item: any) => {
        const statusColors: Record<string, string> = {
          pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
          processing: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
          complete: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
          canceled: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
        };
        return (
          <span className={`px-2 py-1 rounded-md text-xs font-medium ${statusColors[item.status] || "bg-muted"}`}>
            {item.status}
          </span>
        );
      },
    },
    { key: "itemCount", header: "Items" },
    {
      key: "createdAt",
      header: "Date",
      render: (item: any) => format(new Date(item.createdAt), "MMM d, yyyy"),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold" data-testid="text-page-title">
            Dashboard Overview
          </h1>
          <p className="text-muted-foreground mt-1">
            Welcome back! Here's what's happening with your stores.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Select value={storeFilter} onValueChange={setStoreFilter}>
            <SelectTrigger className="w-[130px]" data-testid="select-store-filter">
              <Store className="h-4 w-4 mr-2" />
              <SelectValue placeholder="All Stores" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Stores</SelectItem>
              <SelectItem value="ie">Ireland (IE)</SelectItem>
              <SelectItem value="uk">United Kingdom (UK)</SelectItem>
            </SelectContent>
          </Select>
          <DateRangePicker
            date={dateRange}
            onDateChange={setDateRange}
            testId="dashboard-date-range"
          />
        </div>
      </div>

      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}>
              <CardHeader className="pb-2">
                <Skeleton className="h-4 w-24" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-8 w-32 mb-2" />
                <Skeleton className="h-4 w-20" />
              </CardContent>
            </Card>
          ))
        ) : (
          <>
            <StatCard
              title="Total Revenue"
              value={formatCurrency(data?.totalRevenue || 0)}
              change={data?.revenueChange || 0}
              trend={
                (data?.revenueChange || 0) > 0
                  ? "up"
                  : (data?.revenueChange || 0) < 0
                  ? "down"
                  : "neutral"
              }
              icon={DollarSign}
              testId="stat-revenue"
            />
            <StatCard
              title="Total Orders"
              value={data?.totalOrders || 0}
              change={data?.ordersChange || 0}
              trend={
                (data?.ordersChange || 0) > 0
                  ? "up"
                  : (data?.ordersChange || 0) < 0
                  ? "down"
                  : "neutral"
              }
              icon={ShoppingCart}
              testId="stat-orders"
            />
            <StatCard
              title="Active Products"
              value={data?.totalProducts || 0}
              icon={Package}
              testId="stat-products"
            />
            <StatCard
              title="Low Stock Alerts"
              value={data?.lowStockCount || 0}
              trend={(data?.lowStockCount || 0) > 10 ? "down" : "neutral"}
              icon={AlertTriangle}
              testId="stat-low-stock"
            />
          </>
        )}
      </div>

      <div className="grid gap-6 grid-cols-1 lg:grid-cols-2">
        <DataTable
          title="Top Selling Products"
          description="Best performers for the selected period"
          columns={topSellersColumns}
          data={data?.topSellers || []}
          isLoading={isLoading}
          emptyMessage="No sales data for this period"
          testId="table-top-sellers"
        />
        <DataTable
          title="Low Stock Alerts"
          description="Items requiring attention"
          columns={lowStockColumns}
          data={data?.lowStockItems || []}
          isLoading={isLoading}
          emptyMessage="All items are well stocked"
          testId="table-low-stock"
        />
      </div>

      <DataTable
        title="Recent Orders"
        description="Latest transactions across all stores"
        columns={recentOrdersColumns}
        data={data?.recentOrders || []}
        isLoading={isLoading}
        emptyMessage="No recent orders"
        testId="table-recent-orders"
      />
    </div>
  );
}
