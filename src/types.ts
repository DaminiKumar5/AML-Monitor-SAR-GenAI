export interface Transaction {
  id: string;
  sourceAccount: string;
  destAccount: string;
  amount: number;
  currency: string;
  timestamp: string;
  type: string;
}

export interface AMLAlert {
  id: string;
  customerId: string;
  severity: "high" | "medium" | "low";
  typology: string; // e.g., "Structuring", "Velocity Spike", "Circular Flow"
  reasoning: string; // The "SHAP" style heuristic explanation
  relatedTransactions: string[]; // Transaction IDs
  timestamp: string;
}

export interface SuspiciousActivityReport {
  alertId: string;
  reportContent: string;
  generatedAt: string;
}
