import { useLocation } from "wouter";
import { CustomerChat } from "@/components/chat-widget/customer-chat";

export default function WidgetPage() {
  const [location] = useLocation();
  const params = new URLSearchParams(location.split("?")[1] || "");
  const storeCode = (params.get("store") as "ie" | "uk") || "ie";

  return (
    <div className="min-h-screen bg-background">
      <CustomerChat storeCode={storeCode} initialOpen />
    </div>
  );
}
