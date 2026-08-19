module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") { res.status(200).end(); return; }

  const key = process.env.GROQ_API_KEY;
  if (!key) { res.status(500).json({ error: "Missing key" }); return; }

  const system = (req.body && req.body.system) ? req.body.system : "You are a helpful resume writer.";
  const userMessages = (req.body && Array.isArray(req.body.messages)) ? req.body.messages : [];
  const allMessages = [{ role: "system", content: system }, ...userMessages];

  const groqRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": "Bearer " + key,
    },
    body: JSON.stringify({
      model: "llama-3.3-70b-versatile",
      max_tokens: 4000,
      messages: allMessages,
    }),
  });

  const data = await groqRes.json();
  if (!groqRes.ok) { res.status(500).json({ error: data.error ? data.error.message : "Groq error" }); return; }

  const text = data.choices && data.choices[0] ? data.choices[0].message.content : "";
  res.status(200).json({ content: [{ type: "text", text: text }] });
}
