export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") { res.status(200).end(); return; }

  const key = process.env.GROQ_API_KEY;
  if (!key) { res.status(500).json({ error: "Missing GROQ_API_KEY" }); return; }

  const body = req.body || {};
  const system = body.system || "You are a helpful assistant.";
  const messages = Array.isArray(body.messages) ? body.messages : [{ role: "user", content: "Hello" }];
  const max_tokens = body.max_tokens || 4000;

  const groqRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": "Bearer " + key,
    },
    body: JSON.stringify({
      model: "llama-3.3-70b-versatile",
      max_tokens: max_tokens,
      messages: [
        { role: "system", content: system },
        ...messages,
      ],
    }),
  });

  const data = await groqRes.json();

  if (!groqRes.ok) {
    res.status(500).json({ error: data.error?.message || "Groq error", details: data });
    return;
  }

  const text = data.choices?.[0]?.message?.content || "";
  res.status(200).json({ content: [{ type: "text", text }] });
}
