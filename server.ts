import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { detectAMLPatterns } from "./server/amlEngine";
import { GoogleGenAI } from "@google/genai";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '50mb' }));

  // In-memory cache for data so frontend operations are consistent
  let cachedTransactions: any[] = [];
  let cachedAlerts: any[] = [];

  app.get("/api/transactions", (req, res) => {
     res.json(cachedTransactions);
  });

  app.get("/api/alerts", (req, res) => {
     res.json(cachedAlerts);
  });

  app.post("/api/upload", (req, res) => {
     const { transactions } = req.body;
     if (!Array.isArray(transactions)) {
         return res.status(400).json({ error: "Invalid payload, expected array of transactions." });
     }
     cachedTransactions = transactions;
     cachedAlerts = detectAMLPatterns(cachedTransactions);
     res.json({ success: true, count: cachedTransactions.length });
  });

  app.post("/api/generate-sar", async (req, res) => {
    try {
      const { alert } = req.body;
      if (!alert) {
         return res.status(400).json({ error: "No alert provided." });
      }
      
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
         return res.status(500).json({ error: "Gemini API key not configured on server." });
      }

      const ai = new GoogleGenAI({ apiKey });
      const prompt = `You are an expert Anti-Money Laundering (AML) Compliance Officer.
      
A monitoring heuristic has flagged the following customer activity as highly suspicious.
Please draft a professional, regulatory-compliant Suspicious Activity Report (SAR) narrative based on the provided alert data.

Alert Details:
- Customer ID: ${alert.customerId}
- Identified Typology: ${alert.typology}
- Severity: ${alert.severity}
- Heuristic Explanation (Why flagged): ${alert.reasoning}
- Number of associated transactions: ${alert.relatedTransactions?.length || 0}
- Date Flagged: ${alert.timestamp}

Your SAR narrative should be structured formally, objective in tone, and include:
1. Subject Information: Brief statement of the entity involved.
2. Suspicious Activity Summary: Overview of what was detected (${alert.typology}).
3. Detailed Analysis: Expansion on the heuristic reasoning, explaining why this pattern implies illicit behavior.
4. Suggested Action: Next steps for compliance/law enforcement.

Do not use filler phrases like "Certainly, here is the report", just output the report text. Use markdown for structuring.`;

      const aiResponse = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt
      });

      const reportText = aiResponse.text;
      
      res.json({ reportContent: reportText, generatedAt: new Date().toISOString() });

    } catch (error: any) {
      console.error("SAR Generation Error:", error);
      const errorMsg = error?.message || "Failed to generate SAR using GenAI.";
      res.status(500).json({ error: errorMsg });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*all', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
