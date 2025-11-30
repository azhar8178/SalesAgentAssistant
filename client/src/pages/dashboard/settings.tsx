import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Settings,
  Database,
  Bot,
  Bell,
  Shield,
  Copy,
  Check,
  ExternalLink,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/hooks/use-toast";

interface SettingsData {
  widgetConfig: {
    embedCode: string;
    domains: string[];
  };
  connections: {
    magentoIE: boolean;
    magentoUK: boolean;
    openai: boolean;
    database: boolean;
  };
  notifications: {
    lowStockAlerts: boolean;
    dailyReports: boolean;
    syncErrors: boolean;
  };
}

export default function SettingsPage() {
  const { token, user } = useAuth();
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  const { data, isLoading } = useQuery<SettingsData>({
    queryKey: ["/api/settings"],
  });

  const copyEmbedCode = async () => {
    if (data?.widgetConfig.embedCode) {
      await navigator.clipboard.writeText(data.widgetConfig.embedCode);
      setCopied(true);
      toast({
        title: "Copied!",
        description: "Embed code copied to clipboard.",
      });
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const ConnectionStatus = ({ connected }: { connected: boolean }) => (
    <Badge variant={connected ? "outline" : "secondary"} className={connected ? "border-green-500 text-green-600 dark:text-green-400" : ""}>
      {connected ? "Connected" : "Not Connected"}
    </Badge>
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-serif font-bold" data-testid="text-page-title">
          Settings
        </h1>
        <p className="text-muted-foreground mt-1">
          Manage your dashboard configuration and integrations
        </p>
      </div>

      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5 text-primary" />
              <CardTitle className="text-lg">Chat Widget Embed Code</CardTitle>
            </div>
            <CardDescription>
              Add this script to your Magento store to enable the AI chat widget
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {isLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : (
              <>
                <div className="relative">
                  <pre className="bg-muted rounded-lg p-4 text-sm font-mono overflow-x-auto">
                    {data?.widgetConfig.embedCode || "Loading..."}
                  </pre>
                  <Button
                    size="sm"
                    variant="secondary"
                    className="absolute top-2 right-2"
                    onClick={copyEmbedCode}
                    data-testid="button-copy-embed"
                  >
                    {copied ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className="text-sm text-muted-foreground">Allowed domains:</span>
                  {(data?.widgetConfig.domains || []).map((domain) => (
                    <Badge key={domain} variant="outline">
                      {domain}
                    </Badge>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Database className="h-5 w-5 text-primary" />
              <CardTitle className="text-lg">Data Connections</CardTitle>
            </div>
            <CardDescription>
              Status of your external data source connections
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between py-2">
                  <div>
                    <p className="font-medium">Magento IE (lovefurniture.ie)</p>
                    <p className="text-sm text-muted-foreground">MySQL RDS connection</p>
                  </div>
                  <ConnectionStatus connected={data?.connections.magentoIE || false} />
                </div>
                <Separator />
                <div className="flex items-center justify-between py-2">
                  <div>
                    <p className="font-medium">Magento UK (lovefurniture.co.uk)</p>
                    <p className="text-sm text-muted-foreground">MySQL RDS connection</p>
                  </div>
                  <ConnectionStatus connected={data?.connections.magentoUK || false} />
                </div>
                <Separator />
                <div className="flex items-center justify-between py-2">
                  <div>
                    <p className="font-medium">OpenAI API</p>
                    <p className="text-sm text-muted-foreground">GPT-4 for AI chat</p>
                  </div>
                  <ConnectionStatus connected={data?.connections.openai || false} />
                </div>
                <Separator />
                <div className="flex items-center justify-between py-2">
                  <div>
                    <p className="font-medium">Vector Database</p>
                    <p className="text-sm text-muted-foreground">PostgreSQL with pgvector</p>
                  </div>
                  <ConnectionStatus connected={data?.connections.database || false} />
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-primary" />
              <CardTitle className="text-lg">Notification Preferences</CardTitle>
            </div>
            <CardDescription>
              Configure how you receive alerts and updates
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-4">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between py-2">
                  <div>
                    <p className="font-medium">Low Stock Alerts</p>
                    <p className="text-sm text-muted-foreground">
                      Get notified when items fall below minimum stock
                    </p>
                  </div>
                  <Switch
                    checked={data?.notifications.lowStockAlerts}
                    data-testid="switch-low-stock-alerts"
                  />
                </div>
                <Separator />
                <div className="flex items-center justify-between py-2">
                  <div>
                    <p className="font-medium">Daily Reports</p>
                    <p className="text-sm text-muted-foreground">
                      Receive daily summary of sales and performance
                    </p>
                  </div>
                  <Switch
                    checked={data?.notifications.dailyReports}
                    data-testid="switch-daily-reports"
                  />
                </div>
                <Separator />
                <div className="flex items-center justify-between py-2">
                  <div>
                    <p className="font-medium">Sync Errors</p>
                    <p className="text-sm text-muted-foreground">
                      Alert when data synchronization fails
                    </p>
                  </div>
                  <Switch
                    checked={data?.notifications.syncErrors}
                    data-testid="switch-sync-errors"
                  />
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" />
              <CardTitle className="text-lg">Account Information</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="grid gap-2">
                <Label>Name</Label>
                <Input value={user?.name || ""} disabled className="bg-muted" />
              </div>
              <div className="grid gap-2">
                <Label>Username</Label>
                <Input value={user?.username || ""} disabled className="bg-muted" />
              </div>
              <div className="grid gap-2">
                <Label>Role</Label>
                <Input value={user?.role || ""} disabled className="bg-muted capitalize" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
