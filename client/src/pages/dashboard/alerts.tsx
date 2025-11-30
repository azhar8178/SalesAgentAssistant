import { useQuery, useMutation } from "@tanstack/react-query";
import { DataTable } from "@/components/dashboard/data-table";
import { StatCard } from "@/components/dashboard/stat-card";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertTriangle,
  AlertCircle,
  Bell,
  CheckCircle,
  Store,
  RefreshCw,
} from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";

interface AlertsData {
  summary: {
    criticalCount: number;
    warningCount: number;
    resolvedToday: number;
  };
  alerts: Array<{
    id: string;
    sku: string;
    name: string;
    stockQty: number;
    minStock: number;
    storeCode: string;
    severity: "critical" | "warning";
    daysSinceLastStock: number;
  }>;
}

export default function AlertsPage() {
  const { token } = useAuth();
  const { toast } = useToast();
  const [storeFilter, setStoreFilter] = useState<string>("all");
  const [severityFilter, setSeverityFilter] = useState<string>("all");

  const { data, isLoading, refetch } = useQuery<AlertsData>({
    queryKey: ["/api/analytics/stock-alerts", storeFilter, severityFilter],
  });

  const getSeverityBadge = (severity: string, stockQty: number) => {
    if (stockQty === 0 || severity === "critical") {
      return (
        <Badge variant="destructive" className="gap-1">
          <AlertCircle className="h-3 w-3" />
          Critical
        </Badge>
      );
    }
    return (
      <Badge variant="outline" className="border-yellow-500 text-yellow-600 dark:text-yellow-400 gap-1">
        <AlertTriangle className="h-3 w-3" />
        Warning
      </Badge>
    );
  };

  const columns = [
    {
      key: "severity",
      header: "Severity",
      render: (item: any) => getSeverityBadge(item.severity, item.stockQty),
    },
    { key: "sku", header: "SKU", className: "font-mono text-sm" },
    { key: "name", header: "Product Name" },
    {
      key: "stockQty",
      header: "Current Stock",
      render: (item: any) => (
        <span className={item.stockQty === 0 ? "text-destructive font-semibold" : "font-medium"}>
          {item.stockQty} units
        </span>
      ),
    },
    {
      key: "minStock",
      header: "Min Required",
      render: (item: any) => (
        <span className="text-muted-foreground">{item.minStock} units</span>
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
    {
      key: "daysSinceLastStock",
      header: "Days Low",
      render: (item: any) => (
        <span className="text-sm text-muted-foreground">
          {item.daysSinceLastStock} days
        </span>
      ),
    },
  ];

  const handleRefresh = async () => {
    await refetch();
    toast({
      title: "Alerts refreshed",
      description: "Stock alerts have been updated.",
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold" data-testid="text-page-title">
            Stock Alerts
          </h1>
          <p className="text-muted-foreground mt-1">
            Monitor low stock and out-of-stock items
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={handleRefresh} data-testid="button-refresh">
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>
      </div>

      <div className="grid gap-4 grid-cols-1 sm:grid-cols-3">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, i) => (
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
              title="Critical Alerts"
              value={data?.summary.criticalCount || 0}
              trend={
                (data?.summary.criticalCount || 0) > 0 ? "down" : "neutral"
              }
              icon={AlertCircle}
              testId="stat-critical"
            />
            <StatCard
              title="Warning Alerts"
              value={data?.summary.warningCount || 0}
              trend={
                (data?.summary.warningCount || 0) > 10 ? "down" : "neutral"
              }
              icon={AlertTriangle}
              testId="stat-warning"
            />
            <StatCard
              title="Resolved Today"
              value={data?.summary.resolvedToday || 0}
              trend="up"
              icon={CheckCircle}
              testId="stat-resolved"
            />
          </>
        )}
      </div>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div>
            <CardTitle className="text-lg font-serif">Active Alerts</CardTitle>
            <CardDescription>
              Items requiring immediate attention based on stock levels
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Select value={storeFilter} onValueChange={setStoreFilter}>
              <SelectTrigger className="w-[130px]" data-testid="select-store">
                <Store className="h-4 w-4 mr-2" />
                <SelectValue placeholder="All Stores" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Stores</SelectItem>
                <SelectItem value="ie">Ireland (IE)</SelectItem>
                <SelectItem value="uk">United Kingdom (UK)</SelectItem>
              </SelectContent>
            </Select>
            <Select value={severityFilter} onValueChange={setSeverityFilter}>
              <SelectTrigger className="w-[130px]" data-testid="select-severity">
                <Bell className="h-4 w-4 mr-2" />
                <SelectValue placeholder="All Alerts" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Alerts</SelectItem>
                <SelectItem value="critical">Critical Only</SelectItem>
                <SelectItem value="warning">Warnings Only</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          <DataTable
            title=""
            columns={columns}
            data={data?.alerts || []}
            isLoading={isLoading}
            emptyMessage="No stock alerts at this time"
            testId="table-alerts"
          />
        </CardContent>
      </Card>
    </div>
  );
}
