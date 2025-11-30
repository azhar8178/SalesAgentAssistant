import { ChatInterface } from "@/components/dashboard/chat-interface";
import { useAuth } from "@/lib/auth-context";

export default function AssistantPage() {
  const { token } = useAuth();

  const handleSendMessage = async (message: string): Promise<string> => {
    const response = await fetch("/api/ai/staff-chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ message }),
    });

    if (!response.ok) {
      throw new Error("Failed to get response");
    }

    const data = await response.json();
    return data.response;
  };

  return (
    <div className="h-[calc(100vh-8rem)]">
      <ChatInterface
        title="AI Analytics Assistant"
        placeholder="Ask about sales, inventory, trends, or any business analytics..."
        onSendMessage={handleSendMessage}
        suggestedPrompts={[
          "What were our top 10 sellers last week?",
          "Which items are below minimum stock?",
          "Show me sales trends for sofas over the last 6 months",
          "Compare IE vs UK store performance this month",
          "What's our average order value?",
          "List products that haven't sold in 30 days",
        ]}
        testId="staff-assistant"
      />
    </div>
  );
}
