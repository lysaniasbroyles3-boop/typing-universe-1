
const express = require("express");
const cors = require("cors");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: "10kb" }));

// Health check
app.get("/", (req, res) => {
    res.json({
        name: "TypeVers AI",
        status: "ONLINE",
        message: "TypeVers AI backend is running!"
    });
});

app.get("/api/health", (req, res) => {
    res.json({ status: "online" });
});

// Generate a typing paragraph
app.post("/api/generate", async (req, res) => {
    try {
        const { topic, difficulty, length } = req.body;

        if (!process.env.GROQ_API_KEY) {
            return res.status(503).json({
                error: "AI service is not configured yet."
            });
        }

        const safeTopic = String(topic || "technology").slice(0, 80);

        const allowedDifficulties = ["easy", "medium", "hard"];
        const safeDifficulty = allowedDifficulties.includes(difficulty)
            ? difficulty
            : "medium";

        const allowedLengths = [60, 100, 150];
        const safeLength = allowedLengths.includes(Number(length))
            ? Number(length)
            : 100;

        const response = await fetch(
            "https://api.groq.com/openai/v1/chat/completions",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${process.env.GROQ_API_KEY}`
                },
                body: JSON.stringify({
                    model: "openai/gpt-oss-20b",
                    messages: [
                        {
                            role: "system",
                            content:
                                "You create original, age-appropriate typing practice paragraphs. Return only one paragraph. Do not include a title, quotation marks, or explanations."
                        },
                        {
                            role: "user",
                            content:
                                `Write one typing practice paragraph about ${safeTopic}. ` +
                                `Difficulty: ${safeDifficulty}. ` +
                                `Aim for approximately ${safeLength} words. ` +
                                "Use appropriate vocabulary and punctuation."
                        }
                    ],
                    temperature: 0.8,
                    max_completion_tokens: 400
                })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            console.error("AI provider error:", data);
            return res.status(502).json({
                error: "The AI service could not generate a paragraph. Try again."
            });
        }

        const paragraph = data.choices?.[0]?.message?.content?.trim();

        if (!paragraph) {
            return res.status(502).json({
                error: "The AI returned an empty paragraph."
            });
        }

        res.json({ paragraph });

    } catch (error) {
        console.error("Generation error:", error);

        res.status(500).json({
            error: "Something went wrong while generating your paragraph."
        });
    }
});

app.listen(PORT, () => {
    console.log(`TypeVers AI running on port ${PORT}`);
});
