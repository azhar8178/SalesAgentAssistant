import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format, subDays } from "date-fns";
import { DateRange } from "react-day-picker";
import { DateRangePicker } from "@/components/dashboard/date-range-picker";
import { DataTable } from "@/components/dashboard/data-table";
import { StatCard } from "@/components/dashboard/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  TrendingUp,
  DollarSign,
  ShoppingBag,
  Users,
  Download,
  Store,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";

interface AnalyticsData {
  summary: {
    totalRevenue: number;
    averageOrderValue: number;
    totalOrders: number;
    uniqueCustomers: number;
  };
  salesByDay: Array<{
    date: string;
    revenue: number;
    orders: number;
  }>;
  salesByCategory: Array<{
    category: string;
    revenue: number;
    percentage: number;
  }>;
  topProducts: Array<{
    sku: string;
    name: string;
    qty: number;
    revenue: number;
    category: string;
  }>;
}

const CHART_COLORS = [
  "hsl(25, 85%, 48%)",
  "hsl(187, 71%, 42%)",
  "hsl(142, 55%, 42%)",
  "hsl(45, 90%, 48%)",
  "hsl(280, 65%, 55%)",
];

export default function AnalyticsPage() {
  const { token } = useAuth();
  const [dateRange, setDateRange] = useState<DateRange | undefined>({
    from: subDays(new Date(), 29),
    to: new Date(),
  });
  const [storeFilter, setStoreFilter] = useState<string>("all");

  const { data, isLoading } = useQuery<AnalyticsData>({
    queryKey: [
      "/api/analytics/sales",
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

  const handleExport = async () => {
    try {
      const params = new URLSearchParams({
        startDate: dateRange?.from?.toISOString() || "",
        endDate: dateRange?.to?.toISOString() || "",
        storeCode: storeFilter,
      });
      
      const response = await fetch(`/api/analytics/export?${params}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      
      if (!response.ok) throw new Error("Export failed");
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `sales-report-${format(new Date(), "yyyy-MM-dd")}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error("Export failed:", error);
    }
  };

  const topProductsColumns = [
    { key: "sku", header: "SKU", className: "font-mono text-sm" },
    { key: "name", header: "Product Name" },
    { key: "category", header: "Category" },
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
        <span className="font-semibold">{formatCurrency(item.revenue)}</span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold" data-testid="text-page-title">
            Sales Analytics
          </h1>
          <p className="text-muted-foreground mt-1">
            Detailed insights into your sales performance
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
            testId="analytics-date-range"
          />
          <Button onClick={handleExport} data-testid="button-export">
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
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
                <Skeleton className="h-8 w-32" />
              </CardContent>
            </Card>
          ))
        ) : (
          <>
            <StatCard
              title="Total Revenue"
              value={formatCurrency(data?.summary.totalRevenue || 0)}
              icon={DollarSign}
              testId="stat-total-revenue"
            />
            <StatCard
              title="Average Order Value"
              value={formatCurrency(data?.summary.averageOrderValue || 0)}
              icon={TrendingUp}
              testId="stat-aov"
            />
            <StatCard
              title="Total Orders"
              value={data?.summary.totalOrders || 0}
              icon={ShoppingBag}
              testId="stat-total-orders"
            />
            <StatCard
              title="Unique Customers"
              value={data?.summary.uniqueCustomers || 0}
              icon={Users}
              testId="stat-customers"
            />
          </>
        )}
      </div>

      <div className="grid gap-6 grid-cols-1 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg font-serif">Revenue Over Time</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="h-[300px] flex items-center justify-center">
                <Skeleton className="h-full w-full" />
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={data?.salesByDay || []}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(value) => format(new Date(value), "MMM d")}
                    className="text-xs"
                  />
                  <YAxis
                    tickFormatter={(value) => `€${value / 1000}k`}
                    className="text-xs"
                  />
                  <Tooltip
                    formatter={(value: number) => [formatCurrency(value), "Revenue"]}
                    labelFormatter={(label) => format(new Date(label), "MMM d, yyyy")}
                  />
                  <Line
                    type="monotone"
                    dataKey="revenue"
                    stroke="hsl(25, 85%, 48%)"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg font-serif">Sales by Category</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="h-[300px] flex items-center justify-center">
                <Skeleton className="h-full w-full" />
              </div>
            ) : (
              <div className="flex items-center gap-4">
                <ResponsiveContainer width="50%" height={300}>
                  <PieChart>
                    <Pie
                      data={data?.salesByCategory || []}
                      dataKey="revenue"
                      nameKey="category"
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={2}
                    >
                      {(data?.salesByCategory || []).map((_, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={CHART_COLORS[index % CHART_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value: number) => formatCurrency(value)} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="flex-1 space-y-2">
                  {(data?.salesByCategory || []).map((cat, index) => (
                    <div key={cat.category} className="flex items-center gap-2">
                      <div
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }}
                      />
                      <span className="text-sm truncate flex-1">{cat.category}</span>
                      <span className="text-sm text-muted-foreground">
                        {cat.percentage.toFixed(1)}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg font-serif">Orders by Day</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="h-[250px] flex items-center justify-center">
              <Skeleton className="h-full w-full" />
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={data?.salesByDay || []}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis
                  dataKey="date"
                  tickFormatter={(value) => format(new Date(value), "MMM d")}
                  className="text-xs"
                />
                <YAxis className="text-xs" />
                <Tooltip
                  formatter={(value: number) => [value, "Orders"]}
                  labelFormatter={(label) => format(new Date(label), "MMM d, yyyy")}
                />
                <Bar dataKey="orders" fill="hsl(187, 71%, 42%)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <DataTable
        title="Top Products"
        description="Best performing products for the selected period"
        columns={topProductsColumns}
        data={data?.topProducts || []}
        isLoading={isLoading}
        onExport={handleExport}
        emptyMessage="No product data for this period"
        testId="table-top-products"
      />
    </div>
  );
}
