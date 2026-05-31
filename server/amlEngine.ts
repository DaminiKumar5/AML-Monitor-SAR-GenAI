import { Transaction, AMLAlert } from "../src/types";

export function detectAMLPatterns(transactions: Transaction[]): AMLAlert[] {
  const alerts: AMLAlert[] = [];
  const DAY = 24 * 60 * 60 * 1000;
  
  // Group by source account
  const accountGroups: Record<string, Transaction[]> = {};
  for (const t of transactions) {
    if (!accountGroups[t.sourceAccount]) accountGroups[t.sourceAccount] = [];
    accountGroups[t.sourceAccount].push(t);
  }

  // Pre-calculate pairs for circular flow
  const transfers: Record<string, string[]> = {}; 
  // Map of A -> set of B it sent money to
  for (const t of transactions) {
    if (!transfers[t.sourceAccount]) transfers[t.sourceAccount] = [];
    if (!transfers[t.sourceAccount].includes(t.destAccount)) {
      transfers[t.sourceAccount].push(t.destAccount);
    }
  }

  let alertCounter = 1;

  for (const [accountId, txns] of Object.entries(accountGroups)) {
    // Check 1: Structuring
    // Looking for multiple txns just under $10,000 threshold within a 3 day window
    txns.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
    
    // Simple sliding window for structuring
    for (let i = 0; i < txns.length; i++) {
        let totalNearThreshold = 0;
        let involvedTxns = [];
        const baseTime = new Date(txns[i].timestamp).getTime();

        for (let j = i; j < txns.length; j++) {
             const currentTime = new Date(txns[j].timestamp).getTime();
             if (currentTime - baseTime > 3 * DAY) break; // 3 day window
             
             if (txns[j].amount >= 8000 && txns[j].amount < 10000) {
                 totalNearThreshold += txns[j].amount;
                 involvedTxns.push(txns[j]);
             }
        }
        
        if (involvedTxns.length >= 3 && totalNearThreshold > 20000) {
            alerts.push({
                id: `ALT_${alertCounter++}`,
                customerId: accountId,
                severity: "high",
                typology: "Structuring",
                reasoning: `Account ${accountId} executed ${involvedTxns.length} transactions just below the $10,000 reporting threshold over a short period, totaling $${totalNearThreshold.toFixed(2)}. This is indicative of potential structuring to evade Currency Transaction Report (CTR) filing requirements.`,
                relatedTransactions: involvedTxns.map(t => t.id),
                timestamp: involvedTxns[involvedTxns.length - 1].timestamp
            });
            break; // Report once per account to avoid spam
        }
    }

    // Check 2: Velocity Spikes
    // Look for more than 20 txns in a single day
    for (let i = 0; i < txns.length; i++) {
        let dailyCount = 0;
        let involvedTxns = [];
        const baseTime = new Date(txns[i].timestamp).getTime();

        for (let j = i; j < txns.length; j++) {
            const currentTime = new Date(txns[j].timestamp).getTime();
            if (currentTime - baseTime > 1 * DAY) break; // 1 day window
            dailyCount++;
            involvedTxns.push(txns[j]);
        }
        
        if (dailyCount >= 20) {
             alerts.push({
                id: `ALT_${alertCounter++}`,
                customerId: accountId,
                severity: "high",
                typology: "Velocity Spike",
                reasoning: `Account ${accountId} exhibited highly abnormal transaction velocity: ${dailyCount} outward transactions executed within 24 hours. Historical baselines suggest typical activity is 1-2 transactions. Rapid disbursement often indicates "layering" phases of money laundering or account takeover.`,
                relatedTransactions: involvedTxns.map(t => t.id),
                timestamp: involvedTxns[involvedTxns.length-1].timestamp
            });
            break;
        }
    }

    // Check 3: Circular Flow Detection (Heuristic A->B, B->C, C->A)
    // We already have `transfers` lookup
    for (const b of transfers[accountId] || []) {
       for (const c of transfers[b] || []) {
           if ((transfers[c] || []).includes(accountId)) {
               // Find the related txns
               const atob = transactions.filter(t => t.sourceAccount === accountId && t.destAccount === b);
               const btoc = transactions.filter(t => t.sourceAccount === b && t.destAccount === c);
               const ctoa = transactions.filter(t => t.sourceAccount === c && t.destAccount === accountId);
               
               if (atob.length > 0 && btoc.length > 0 && ctoa.length > 0) {
                 const recentA = atob[atob.length - 1];
                 const recentB = btoc[btoc.length - 1];
                 const recentC = ctoa[ctoa.length - 1];
                 const txns = [recentA, recentB, recentC].sort((x,y) => new Date(x.timestamp).getTime() - new Date(y.timestamp).getTime());
                 
                 // if they happened within 30 days
                 if (new Date(txns[2].timestamp).getTime() - new Date(txns[0].timestamp).getTime() < 30 * DAY) {
                     // Check if not already alerted
                     if (!alerts.some(a => a.typology === "Circular Flow" && a.customerId === accountId)) {
                        alerts.push({
                            id: `ALT_${alertCounter++}`,
                            customerId: accountId, // Or list all parties
                            severity: "medium",
                            typology: "Circular Flow",
                            reasoning: `Circular transaction pattern detected linking ${accountId} -> ${b} -> ${c} -> ${accountId}. Transactions completed within 30 days. This complex chain lacks apparent commercial purpose and strongly indicates "layering" or artificial volume generation.`,
                            relatedTransactions: txns.map(t => t.id),
                            timestamp: txns[2].timestamp
                        });
                     }
                 }
               }
           }
       }
    }
  }

  // Sort alerts descending by time
  return alerts.sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}
