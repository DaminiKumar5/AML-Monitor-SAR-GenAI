import { useState, useEffect } from "react";
import AlertsManager from "./components/AlertsManager";
import Dashboard from "./components/Dashboard";
import { Transaction, AMLAlert } from "./types";
import { ShieldCheck, LayoutDashboard, Flag } from "lucide-react";

export default function App() {
  const [activeTab, setActiveTab] = useState<"dashboard" | "alerts">("alerts");
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [alerts, setAlerts] = useState<AMLAlert[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [txRes, alertsRes] = await Promise.all([
        fetch("/api/transactions"),
        fetch("/api/alerts")
      ]);
      setTransactions(await txRes.json());
      setAlerts(await alertsRes.json());
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsLoading(true);
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const text = event.target?.result as string;
        import('papaparse').then(async (Papa) => {
           Papa.parse(text, {
              header: true,
              skipEmptyLines: true,
              complete: async (results) => {
                 let data = results.data as any[];
                 // Normalize types just in case
                 const formatted = data.map((row: any, i) => ({
                    id: row.id || `txn_up_${i}`,
                    sourceAccount: row.sourceAccount || row.sender || "UNKNOWN",
                    destAccount: row.destAccount || row.receiver || "UNKNOWN",
                    amount: parseFloat(row.amount) || 0,
                    currency: row.currency || "USD",
                    timestamp: row.timestamp || new Date().toISOString(),
                    type: row.type || "transfer"
                 }));

                 try {
                   await fetch("/api/upload", { 
                       method: "POST", 
                       headers: { "Content-Type": "application/json" },
                       body: JSON.stringify({ transactions: formatted })
                   });
                   await fetchData();
                 } catch (err) {
                   console.error("Upload failed", err);
                   setIsLoading(false);
                 }
              }
           });
        });
      } catch (err) {
         console.error(err);
         setIsLoading(false);
      }
    };
    reader.readAsText(file);
  };

  useEffect(() => {
    fetchData();
  }, []);

  return (
    <div className="min-h-screen bg-bg-dark text-white flex flex-col font-sans p-10 overflow-hidden">
      {/* Header Layout */}
      <header className="flex justify-between items-end mb-12 border-b border-border-line pb-8 flex-shrink-0">
        <div className="flex flex-col">
           <span className="label-micro mb-2">Sentinel Systems — AML v4.02</span>
           <h1 className="editorial-title">Anomaly<br/>Surveillance</h1>
        </div>
        <div className="flex gap-12 items-end">
           <nav className="flex gap-6 mr-12 items-end border-l border-border-strong pl-6">
              <button 
                onClick={() => setActiveTab("dashboard")}
                className={`text-sm tracking-wide ${activeTab === 'dashboard' ? 'opacity-100 border-b border-white pb-1' : 'opacity-50 hover:opacity-100 transition-opacity pb-1'}`}
              >
                System Overview
              </button>
              <button 
                onClick={() => setActiveTab("alerts")}
                className={`text-sm tracking-wide flex items-center gap-2 ${activeTab === 'alerts' ? 'opacity-100 border-b border-white pb-1' : 'opacity-50 hover:opacity-100 transition-opacity pb-1'}`}
              >
                Alerts & Reports
                {alerts.length > 0 && <span className="bg-risk-high text-white text-[10px] px-1.5 py-0.5 rounded-sm font-bold">{alerts.length}</span>}
              </button>
           </nav>
           <div className="flex gap-12">
              <div className="border-l border-border-strong pl-6">
                <span className="label-micro block mb-1">Status</span>
                <span className="text-2xl font-light text-green-400">Online</span>
              </div>
              <div className="border-l border-border-strong pl-6">
                <span className="label-micro block mb-1">GenAI Mod</span>
                <span className="text-2xl font-light">Active</span>
              </div>
           </div>
        </div>
      </header>

      {/* Main Content Pane */}
      <main className="flex-1 overflow-hidden flex flex-col">
          {activeTab === 'dashboard' && (
            <Dashboard transactions={transactions} alerts={alerts} />
          )}
          {activeTab === 'alerts' && (
             <AlertsManager 
                alerts={alerts} 
                transactions={transactions} 
                isLoading={isLoading} 
                onUpload={handleFileUpload}
             />
          )}
      </main>
    </div>
  );
}
