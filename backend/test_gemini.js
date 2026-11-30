require("dotenv").config();

const { GoogleGenAI } = require("@google/genai");

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

async function testGemini() {
    try {
        const response = await ai.models.generateContent({
            model: process.env.GEMINI_MODEL,
            contents: "Reply only with: UniHub AI connected successfully."
        });

        console.log("Model:", process.env.GEMINI_MODEL);
        console.log("Response:", response.text);

    } catch (error) {
        console.error("Gemini connection failed:", error.status || error.name);
    }
}

testGemini();