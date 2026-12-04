export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const { food, image } = req.body || {};
  const isPhoto = image !== undefined;
  if (isPhoto) {
    if (typeof image !== "string" || !image || image.length > 2000000) {
      return res.status(400).json({ error: "Invalid image" });
    }
  } else if (!food || typeof food !== "string" || food.length > 200) {
    return res.status(400).json({ error: "Invalid food name" });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return res.status(500).json({ error: "API key not configured" });

  const fields = '"name":"<name in Indonesian>","cal":<number>,"p":<protein>,"c":<carbs>,"f":<fat>';
  const content = isPhoto
    ? [
        { type: "image", source: { type: "base64", media_type: "image/jpeg", data: image } },
        { type: "text", text: `Identify each food component in this photo separately (often Indonesian), e.g. rice, meatballs, beef, sauce as separate items. Group pieces of the same food into one item. For each item give calories and macros per 100g, and its estimated total weight in grams. If there is no food, respond with {"error":"no_food"}. Respond ONLY with a JSON object, no markdown, no backticks: {"items":[{${fields},"grams":<estimated weight>}],"note":"<short note in Indonesian>"}` },
      ]
    : `Estimate the macronutrients for this food per 100g: "${food}". Respond ONLY with a JSON object, no markdown, no backticks: {${fields},"per":100,"note":"<short note>"}`;

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-5-5",
        max_tokens: 2048,
        thinking: { type: "between_tools" },
        output_config: { effort: "low" },
        messages: [{ role: "user", content }],
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      console.error("Anthropic error:", response.status, data.error?.message);
      return res.status(502).json({ error: "AI request failed" });
    }
    const text = data.content?.filter((b) => b.type === "text").map((b) => b.text).join("") || "";
    const parsed = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
    if (parsed.error) return res.status(422).json(parsed);
    const valid = (x) => x && [x.cal, x.p, x.c, x.f].every(Number.isFinite);
    if (isPhoto) {
      if (!Array.isArray(parsed.items) || !parsed.items.length || !parsed.items.every(valid)) throw new Error("Bad shape");
      return res.status(200).json(parsed);
    }
    if (!valid(parsed)) throw new Error("Bad shape");
    return res.status(200).json({ ...parsed, per: 100 });
  } catch (err) {
    console.error("Estimation error:", err.message);
    return res.status(500).json({ error: "Failed to estimate" });
  }
}
