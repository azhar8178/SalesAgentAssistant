import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { DataTable } from "@/components/dashboard/data-table";
import { StatCard } from "@/components/dashboard/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Package,
  AlertTriangle,
  CheckCircle,
  Search,
  Store,
  Archive,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";

interface InventoryData {
  summary: {
    totalProducts: number;
    inStock: number;
    lowStock: number;
    outOfStock: number;
  };
  products: Array<{
    id: string;
    sku: string;
    name: string;
    stockQty: number;
    isInStock: boolean;
    price: number;
    categoryName: string;
    storeCode: string;
  }>;
  page: number;
  totalPages: number;
}

export default function InventoryPage() {
  const { token } = useAuth();
  const [search, setSearch] = useState("");
  const [storeFilter, setStoreFilter] = useState<string>("all");
  const [stockFilter, setStockFilter] = useState<string>("all");
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery<InventoryData>({
    queryKey: [
      "/api/inventory",
      search,
      storeFilter,
      stockFilter,
      page,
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
        search,
        storeCode: storeFilter,
        stockFilter,
      });
      
      const response = await fetch(`/api/inventory/export?${params}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      
      if (!response.ok) throw new Error("Export failed");
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "inventory-report.csv";
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error("Export failed:", error);
    }
  };

  const getStockBadge = (qty: number, isInStock: boolean) => {
    if (!isInStock || qty === 0) {
      return <Badge variant="destructive">Out of Stock</Badge>;
    }
    if (qty <= 5) {
      return <Badge variant="outline" className="border-yellow-500 text-yellow-600 dark:text-yellow-400">Low Stock ({qty})</Badge>;
    }
    if (qty <= 20) {
      return <Badge variant="secondary">{qty} units</Badge>;
    }
    return <Badge variant="outline" className="border-green-500 text-green-600 dark:text-green-400">{qty} units</Badge>;
  };

  const columns = [
    { key: "sku", header: "SKU", className: "font-mono text-sm" },
    { key: "name", header: "Product Name" },
    { key: "categoryName", header: "Category" },
    {
      key: "stockQty",
      header: "Stock Level",
      render: (item: any) => getStockBadge(item.stockQty, item.isInStock),
    },
    {
      key: "price",
      header: "Price",
      render: (item: any) => (
        <span className="font-medium">{formatCurrency(parseFloat(item.price))}</span>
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold" data-testid="text-page-title">
            Inventory Management
          </h1>
          <p className="text-muted-foreground mt-1">
            Monitor and manage your product inventory
          </p>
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
              title="Total Products"
              value={data?.summary.totalProducts || 0}
              icon={Package}
              testId="stat-total-products"
            />
            <StatCard
              title="In Stock"
              value={data?.summary.inStock || 0}
              icon={CheckCircle}
              testId="stat-in-stock"
            />
            <StatCard
              title="Low Stock"
              value={data?.summary.lowStock || 0}
              trend={
                (data?.summary.lowStock || 0) > 10 ? "down" : "neutral"
              }
              icon={AlertTriangle}
              testId="stat-low-stock"
            />
            <StatCard
              title="Out of Stock"
              value={data?.summary.outOfStock || 0}
              trend={
                (data?.summary.outOfStock || 0) > 5 ? "down" : "neutral"
              }
              icon={Archive}
              testId="stat-out-of-stock"
            />
          </>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg font-serif">Product Inventory</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by SKU or product name..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="pl-9"
                data-testid="input-search"
              />
            </div>
            <Select value={storeFilter} onValueChange={(v) => { setStoreFilter(v); setPage(1); }}>
              <SelectTrigger className="w-full sm:w-[150px]" data-testid="select-store">
                <Store className="h-4 w-4 mr-2" />
                <SelectValue placeholder="All Stores" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Stores</SelectItem>
                <SelectItem value="ie">Ireland (IE)</SelectItem>
                <SelectItem value="uk">United Kingdom (UK)</SelectItem>
              </SelectContent>
            </Select>
            <Select value={stockFilter} onValueChange={(v) => { setStockFilter(v); setPage(1); }}>
              <SelectTrigger className="w-full sm:w-[150px]" data-testid="select-stock">
                <Package className="h-4 w-4 mr-2" />
                <SelectValue placeholder="All Stock" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Stock</SelectItem>
                <SelectItem value="in-stock">In Stock</SelectItem>
                <SelectItem value="low-stock">Low Stock</SelectItem>
                <SelectItem value="out-of-stock">Out of Stock</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <DataTable
            title=""
            columns={columns}
            data={data?.products || []}
            isLoading={isLoading}
            onExport={handleExport}
            emptyMessage="No products found"
            page={page}
            totalPages={data?.totalPages || 1}
            onPageChange={setPage}
            testId="table-inventory"
          />
        </CardContent>
      </Card>
    </div>
  );
}
