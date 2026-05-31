import { useState, useEffect, useRef } from "react";
import { Transaction, AMLAlert } from "../types";
import { Activity, AlertTriangle, ShieldCheck, FileText, ArrowRight, RefreshCw, XCircle, Upload } from "lucide-react";
import { format, parseISO } from "date-fns";

export default function AlertsManager({ 
  alerts, 
  transactions,
  isLoading, 
  onUpload 
}: { 
  alerts: AMLAlert[], 
  transactions: Transaction[],
  isLoading: boolean, 
  onUpload: (e: React.ChangeEvent<HTMLInputElement>) => void 
}) {
  const [selectedAlert, setSelectedAlert] = useState<AMLAlert | null>(null);
  const [sarContent, setSarContent] = useState<string | null>(null);
  const [isGeneratingSAR, setIsGeneratingSAR] = useState(false);
  const [errorSAR, setErrorSAR] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleGenerateSAR = async (alert: AMLAlert) => {
    setIsGeneratingSAR(true);
    setSarContent(null);
    setErrorSAR(null);
    try {
      const res = await fetch("/api/generate-sar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ alert })
      });
      const data = await res.json();
      if (res.ok) {
        setSarContent(data.reportContent);
      } else {
        setErrorSAR(data.error || "Failed to generate SAR");
      }
    } catch (e: any) {
      setErrorSAR(e.message || "Network Error");
    } finally {
      setIsGeneratingSAR(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full overflow-hidden">
      {/* LEFT COLUMN: ALERTS LIST */}
      <section className="col-span-4 flex flex-col overflow-hidden">
        <div className="mb-6 flex justify-between items-center">
          <h2 className="serif text-xl">Live Alert Feed</h2>
          <input 
            type="file" 
            accept=".csv" 
            ref={fileInputRef} 
            className="hidden" 
            onChange={onUpload} 
          />
          <button 
            onClick={() => fileInputRef.current?.click()}
            disabled={isLoading}
            className="text-xs opacity-50 hover:opacity-100 transition-opacity flex items-center gap-1 disabled:opacity-30"
          >
            {isLoading ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Upload className="w-3 h-3" />}
            Upload CSV Ledger
          </button>
        </div>
        
        <div className="space-y-4 flex-1 overflow-y-auto scroll-hide pb-10">
          {isLoading ? (
            <div className="flex justify-center items-center h-32 opacity-50">Analyzing ledger data...</div>
          ) : transactions.length === 0 ? (
            <div className="flex flex-col justify-center items-center h-32 opacity-50 text-center px-4">
               <Upload className="w-10 h-10 mb-2 opacity-50" />
               <p className="text-sm">No ledger data loaded.<br/>Upload a CSV to begin surveillance.</p>
            </div>
          ) : alerts.length === 0 ? (
            <div className="flex flex-col justify-center items-center h-32 opacity-50 text-center px-4">
               <ShieldCheck className="w-10 h-10 mb-2 opacity-50 text-green-400" />
               <p className="text-sm">No suspicious activity detected in the verified ledger.</p>
            </div>
          ) : (
            alerts.map(alert => (
              <div 
                key={alert.id} 
                onClick={() => { setSelectedAlert(alert); setSarContent(null); setErrorSAR(null); }}
                className={`p-4 border transition-colors cursor-pointer rounded-sm ${
                  selectedAlert?.id === alert.id 
                    ? 'border-border-line bg-white/10' 
                    : 'border-border-line bg-zinc-900 hover:bg-white/5 opacity-80'
                }`}
              >
                <div className="flex justify-between mb-2 items-start">
                  <span className="font-mono text-xs opacity-60">{alert.id}</span>
                  <span className={`label-micro ${
                      alert.severity === 'high' ? 'text-risk-high' : 'text-risk-mid'
                    }`}>
                      {alert.severity === 'high' ? 'Critical Risk' : 'Medium Risk'}
                  </span>
                </div>
                <div className="text-sm mb-1 opacity-80">Entity: {alert.customerId}</div>
                <div className="text-lg font-medium tracking-tight">
                  {alert.typology} 
                  <span className="text-xs font-light opacity-50 ml-2 block mt-1 line-clamp-1">{alert.reasoning}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* RIGHT COLUMN: ALERT DETAIL & SAR */}
      <section className="col-span-8 flex flex-col gap-6 overflow-hidden flex-1 pb-10">
        {selectedAlert ? (
          <>
            <div className="grid grid-cols-2 gap-6 flex-shrink-0">
               <div className="p-6 border border-border-line bg-zinc-900">
                 <h3 className="serif text-lg mb-4">Investigative Details <span className="text-xs font-sans opacity-40">— Heuristics</span></h3>
                 <div className="flex gap-4 text-sm mb-3 opacity-80">
                   <div className="flex-1">
                     <span className="label-micro block mb-1">Entity</span>
                     <span className="font-medium">{selectedAlert.customerId}</span>
                   </div>
                   <div className="flex-1">
                     <span className="label-micro block mb-1">Pattern</span>
                     <span className="font-medium">{selectedAlert.typology}</span>
                   </div>
                   <div className="flex-1">
                     <span className="label-micro block mb-1">Detected</span>
                     <span className="font-mono text-xs">{format(parseISO(selectedAlert.timestamp), 'MMM dd, HH:mm')}</span>
                   </div>
                 </div>
                 <div className="mt-4 pt-4 border-t border-border-line">
                   <span className="label-micro block mb-2">Heuristic Reasoning</span>
                   <p className="text-sm opacity-80 leading-relaxed font-light">{selectedAlert.reasoning}</p>
                 </div>
               </div>
               
               <div className="p-6 border border-border-line bg-zinc-900 flex flex-col justify-center items-center text-center">
                  <div className={`w-16 h-16 rounded-full border-2 flex items-center justify-center font-bold text-xl mb-2
                     ${selectedAlert.severity === 'high' ? 'border-risk-high text-risk-high' : 'border-risk-mid text-risk-mid'}`}>
                    {selectedAlert.severity === 'high' ? 'HIGH' : 'MID'}
                  </div>
                  <span className="label-micro">Aggregate Risk Level</span>
                  <p className="text-xs opacity-50 mt-2 px-6 italic">Based on {selectedAlert.relatedTransactions.length} scrutinized transactions.</p>
               </div>
            </div>

            <div className="flex-1 border border-border-line p-8 bg-white relative overflow-hidden text-black flex flex-col">
              <div className="absolute top-0 right-0 p-4 z-10">
                 {isGeneratingSAR ? (
                   <span className="bg-black text-white px-4 py-2 text-xs flex items-center gap-2">
                     <RefreshCw className="w-3 h-3 animate-spin" /> GENERATING...
                   </span>
                 ) : !sarContent ? (
                   <button onClick={() => handleGenerateSAR(selectedAlert)} className="bg-black text-white px-4 py-2 text-xs font-bold uppercase tracking-widest hover:bg-black/80 transition-colors">
                     Draft SAR Narrative
                   </button>
                 ) : (
                   <button className="bg-black text-white px-4 py-2 text-xs font-bold uppercase tracking-widest hover:bg-black/80 transition-colors">
                     Export / File SAR
                   </button>
                 )}
              </div>
              <span className="label-micro text-black/40 mb-4 block">
                {sarContent ? `Drafted by Sentinel GenAI (${selectedAlert.id})` : 'AI Report Generation Required'}
              </span>
              <h2 className="serif text-3xl mb-4 italic">Investigation Narrative</h2>
              
              <div className="flex-1 overflow-y-auto scroll-hide relative">
                {!sarContent && !isGeneratingSAR && !errorSAR && (
                   <div className="opacity-40 serif text-lg text-black/80 max-w-2xl mt-8">
                     <p>A formal Suspicious Activity Report (SAR) has not yet been drafted for this anomaly.</p>
                     <p className="mt-4">Click "Draft SAR Narrative" to invoke the GenAI reasoning engine and automatically compose a FinCEN-compliant regulatory document based on the heuristic evidence.</p>
                   </div>
                )}
                
                {isGeneratingSAR && (
                   <div className="opacity-60 serif text-lg text-black/50 max-w-2xl mt-8 animate-pulse">
                     <p>Synthesizing transaction history...</p>
                     <p className="mt-2">Correlating heuristic weights...</p>
                     <p className="mt-2 text-black">Drafting formal narrative...</p>
                   </div>
                )}

                {errorSAR && (
                   <div className="text-risk-high serif text-lg max-w-2xl mt-8">
                     An error occurred while generating the report: {errorSAR}
                   </div>
                )}

                {sarContent && (
                   <div className="serif text-sm leading-relaxed max-w-2xl text-zinc-800 pb-12 whitespace-pre-wrap">
                      {sarContent}
                   </div>
                )}
              </div>
              
              {sarContent && <div className="absolute bottom-0 left-0 w-full h-12 bg-gradient-to-t from-white to-transparent pointer-events-none"></div>}
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center border border-border-line opacity-50 p-8 text-center bg-zinc-900">
             <h3 className="serif text-2xl italic mb-2">No Alert Selected</h3>
             <p className="opacity-50 font-light text-sm max-w-md">Select an anomaly from the live feed to review heuristic explainability and generate an investigation narrative.</p>
          </div>
        )}
      </section>
    </div>
  );
}
