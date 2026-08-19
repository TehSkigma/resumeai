const https = require("https");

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

  const payload = JSON.stringify({
    model: "llama-3.3-70b-versatile",
    max_tokens: 4000,
    messages: allMessages,
  });

  const result = await new Promise((resolve, reject) => {
    const options = {
      hostname: "api.groq.com",
      path: "/openai/v1/chat/completions",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + key,
        "Content-Length": Buffer.byteLength(payload),
      },
    };
    const request = https.request(options, (response) => {
      let data = "";
      response.on("data", (chunk) => { data += chunk; });
      response.on("end", () => {
        try { resolve({ status: response.statusCode, body: JSON.parse(data) }); }
        catch(e) { resolve({ status: response.statusCode, body: { error: { message: data } } }); }
      });
    });
    request.on("error", reject);
    request.write(payload);
    request.end();
  });

  if (result.status !== 200) {
    res.status(500).json({ error: result.body.error ? result.body.error.message : "Groq error" });
    return;
  }

  const text = result.body.choices && result.body.choices[0] ? result.body.choices[0].message.content : "";
  res.status(200).json({ content: [{ type: "text", text: text }] });
}
