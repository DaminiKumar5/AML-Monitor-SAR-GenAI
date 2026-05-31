import { Transaction, AMLAlert } from "../types";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell } from "recharts";
import { format, parseISO } from "date-fns";

export default function Dashboard({ transactions, alerts }: { transactions: Transaction[], alerts: AMLAlert[] }) {
  // Aggregate daily volume
  const dailyData: Record<string, number> = {};
  transactions.forEach(t => {
    const day = format(parseISO(t.timestamp), 'MMM dd');
    dailyData[day] = (dailyData[day] || 0) + 1;
  });

  const chartData = Object.entries(dailyData)
    .map(([date, count]) => ({ date, count }))
    .sort((a,b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  return (
    <div className="space-y-6 flex-col flex h-full">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
         <MetricCard title="Total Transactions" value={transactions.length} />
         <MetricCard title="Unique Accounts" value={new Set(transactions.map(t=>t.sourceAccount).concat(transactions.map(t=>t.destAccount))).size} />
         <MetricCard title="Total Volume" value={`$${Math.floor(transactions.reduce((acc, t) => acc + t.amount, 0)).toLocaleString()}`} />
         <MetricCard title="Active Alerts" value={alerts.length} danger={alerts.length > 0} />
      </div>
      
      <div className="flex-1 grid grid-cols-12 gap-8 min-h-[300px]">
        <div className="col-span-8 border border-border-line bg-zinc-900 p-6 flex flex-col">
          <h3 className="serif text-xl border-b border-border-line pb-4 mb-6">Aggregate Velocity (30 Days)</h3>
          <div className="flex-1 w-full min-h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: 'rgba(255,255,255,0.4)' }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: 'rgba(255,255,255,0.4)' }} />
                <Tooltip 
                   cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                   contentStyle={{ backgroundColor: '#0f0f0f', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '2px' }} 
                   labelStyle={{ color: 'rgba(255,255,255,0.8)' }}
                   itemStyle={{ color: 'rgba(255,255,255,1)' }}
                />
                <Bar dataKey="count" radius={[0, 0, 0, 0]}>
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.count >= 20 ? "#FF3B30" : "rgba(255,255,255,0.7)"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        
        <div className="col-span-4 border border-border-line bg-zinc-900 flex flex-col overflow-hidden">
          <div className="px-6 py-4 border-b border-border-line">
             <h3 className="serif text-lg">Raw Ledger Feed</h3>
          </div>
          <div className="flex-1 overflow-auto scroll-hide p-2">
            <table className="w-full text-left text-sm opacity-80">
               <thead className="text-[10px] uppercase tracking-widest opacity-50 sticky top-0 bg-zinc-900/90 backdrop-blur-sm z-10">
                 <tr>
                   <th className="px-4 py-2 font-normal">ID</th>
                   <th className="px-4 py-2 font-normal">Date</th>
                   <th className="px-4 py-2 font-normal text-right">Amt</th>
                 </tr>
               </thead>
               <tbody className="divide-y divide-white/5 font-light">
                 {transactions.slice(-50).reverse().map(t => (
                   <tr key={t.id} className="hover:bg-white/5 transition-colors">
                     <td className="px-4 py-3 font-mono text-[10px] opacity-70">{t.id.replace('txn_','')}</td>
                     <td className="px-4 py-3 text-xs">{format(parseISO(t.timestamp), 'MMM dd')}</td>
                     <td className="px-4 py-3 text-right font-medium text-white">${t.amount.toLocaleString()}</td>
                   </tr>
                 ))}
               </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

function MetricCard({ title, value, danger = false }: { title: string, value: string | number, danger?: boolean }) {
  return (
    <div className={`border-l pl-5 py-2 ${danger ? 'border-risk-high' : 'border-border-strong'}`}>
      <span className={`label-micro block mb-2 ${danger ? 'underline decoration-risk-high text-risk-high' : ''}`}>{title}</span>
      <span className={`text-3xl font-light ${danger ? 'text-risk-high' : ''}`}>{value}</span>
    </div>
  )
}
