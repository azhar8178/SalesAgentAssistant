import { useQuery, useMutation } from "@tanstack/react-query";
import { format } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import {
  RefreshCw,
  CheckCircle,
  XCircle,
  Clock,
  Database,
  Package,
  ShoppingCart,
  FolderTree,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { cn } from "@/lib/utils";

interface SyncStatus {
  lastSync: {
    products: { status: string; recordsProcessed: number; completedAt: string | null } | null;
    orders: { status: string; recordsProcessed: number; completedAt: string | null } | null;
    categories: { status: string; recordsProcessed: number; completedAt: string | null } | null;
  };
  stats: {
    totalProducts: number;
    totalOrders: number;
    totalCategories: number;
  };
  syncLogs: Array<{
    id: string;
    syncType: string;
    storeCode: string;
    status: string;
    recordsProcessed: number;
    errorMessage: string | null;
    startedAt: string;
    completedAt: string | null;
  }>;
}

export default function SyncPage() {
  const { token } = useAuth();
  const { toast } = useToast();

  const { data, isLoading, refetch } = useQuery<SyncStatus>({
    queryKey: ["/api/sync/status"],
  });

  const syncMutation = useMutation({
    mutationFn: async (syncType: string) => {
      const response = await apiRequest("POST", `/api/cron/sync-${syncType}`, {});
      return response.json();
    },
    onSuccess: (_, syncType) => {
      toast({
        title: "Sync started",
        description: `${syncType.charAt(0).toUpperCase() + syncType.slice(1)} sync has been initiated.`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/sync/status"] });
    },
    onError: (error) => {
      toast({
        title: "Sync failed",
        description: "Failed to start the sync. Please try again.",
        variant: "destructive",
      });
    },
  });

  const getStatusBadge = (status: string | null) => {
    if (!status) return <Badge variant="secondary">Never synced</Badge>;
    
    switch (status) {
      case "completed":
        return (
          <Badge variant="outline" className="border-green-500 text-green-600 dark:text-green-400 gap-1">
            <CheckCircle className="h-3 w-3" />
            Completed
          </Badge>
        );
      case "started":
        return (
          <Badge className="gap-1">
            <RefreshCw className="h-3 w-3 animate-spin" />
            In Progress
          </Badge>
        );
      case "failed":
        return (
          <Badge variant="destructive" className="gap-1">
            <XCircle className="h-3 w-3" />
            Failed
          </Badge>
        );
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const syncTypes = [
    {
      key: "products",
      title: "Products",
      description: "Sync product catalog from Magento stores",
      icon: Package,
      lastSync: data?.lastSync.products,
      count: data?.stats.totalProducts || 0,
    },
    {
      key: "orders",
      title: "Orders",
      description: "Sync sales orders and transactions",
      icon: ShoppingCart,
      lastSync: data?.lastSync.orders,
      count: data?.stats.totalOrders || 0,
    },
    {
      key: "categories",
      title: "Categories",
      description: "Sync category structure",
      icon: FolderTree,
      lastSync: data?.lastSync.categories,
      count: data?.stats.totalCategories || 0,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold" data-testid="text-page-title">
            Data Synchronization
          </h1>
          <p className="text-muted-foreground mt-1">
            Manage data sync between Magento and the dashboard
          </p>
        </div>
        <Button
          onClick={() => refetch()}
          variant="outline"
          data-testid="button-refresh-status"
        >
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh Status
        </Button>
      </div>

      <div className="grid gap-4 grid-cols-1 md:grid-cols-3">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <Card key={i}>
              <CardHeader className="pb-2">
                <Skeleton className="h-5 w-24" />
              </CardHeader>
              <CardContent className="space-y-4">
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-10 w-full" />
              </CardContent>
            </Card>
          ))
        ) : (
          syncTypes.map((sync) => (
            <Card key={sync.key} className="relative overflow-hidden">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
                      <sync.icon className="h-4 w-4 text-primary" />
                    </div>
                    <CardTitle className="text-base">{sync.title}</CardTitle>
                  </div>
                  {getStatusBadge(sync.lastSync?.status || null)}
                </div>
                <CardDescription className="mt-2">
                  {sync.description}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Records synced</span>
                  <span className="font-medium">
                    {sync.lastSync?.recordsProcessed?.toLocaleString() || 0}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Total in database</span>
                  <span className="font-medium">{sync.count.toLocaleString()}</span>
                </div>
                {sync.lastSync?.completedAt && (
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="h-3 w-3" />
                    Last synced: {format(new Date(sync.lastSync.completedAt), "MMM d, h:mm a")}
                  </div>
                )}
                <Button
                  className="w-full"
                  onClick={() => syncMutation.mutate(sync.key)}
                  disabled={syncMutation.isPending || sync.lastSync?.status === "started"}
                  data-testid={`button-sync-${sync.key}`}
                >
                  {syncMutation.isPending ? (
                    <>
                      <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                      Syncing...
                    </>
                  ) : (
                    <>
                      <RefreshCw className="h-4 w-4 mr-2" />
                      Sync Now
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg font-serif">Sync History</CardTitle>
          <CardDescription>
            Recent synchronization activity logs
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))}
            </div>
          ) : (data?.syncLogs || []).length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Database className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>No sync history available yet.</p>
              <p className="text-sm mt-1">Start a sync to see activity logs here.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {(data?.syncLogs || []).map((log) => (
                <div
                  key={log.id}
                  className={cn(
                    "flex items-center justify-between p-4 rounded-lg border",
                    log.status === "failed" && "border-destructive/50 bg-destructive/5"
                  )}
                >
                  <div className="flex items-center gap-3">
                    {getStatusBadge(log.status)}
                    <div>
                      <p className="font-medium text-sm">
                        {log.syncType.charAt(0).toUpperCase() + log.syncType.slice(1)} Sync
                        <Badge variant="outline" className="ml-2 uppercase text-xs">
                          {log.storeCode}
                        </Badge>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {format(new Date(log.startedAt), "MMM d, yyyy h:mm a")}
                        {log.errorMessage && (
                          <span className="text-destructive ml-2">
                            Error: {log.errorMessage}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-medium text-sm">
                      {log.recordsProcessed.toLocaleString()} records
                    </p>
                    {log.completedAt && (
                      <p className="text-xs text-muted-foreground">
                        Completed at {format(new Date(log.completedAt), "h:mm a")}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
