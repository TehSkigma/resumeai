export default async function handler(req, res) {
  const key = process.env.GROQ_API_KEY;
  res.status(200).json({
    hasKey: !!key,
    keyStart: key ? key.slice(0, 8) : "MISSING",
    keyLength: key ? key.length : 0,
  });
}
