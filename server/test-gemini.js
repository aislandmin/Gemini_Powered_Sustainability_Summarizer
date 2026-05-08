import { GoogleGenerativeAI } from "@google/generative-ai";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, ".env") });

async function listModels() {
    const key = process.env.GOOGLE_API_KEY;
    if (!key) {
        console.error("Error: GOOGLE_API_KEY not found in .env file.");
        return;
    }

    console.log(`Testing key: ${key.substring(0, 5)}...${key.substring(key.length - 4)}`);
    
    try {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${key}`);
        const data = await response.json();
        
        if (data.error) {
            console.error("API Error Response:", JSON.stringify(data.error, null, 2));
            return;
        }

        console.log("\nSuccessfully connected! Supported models for your key:");
        const contentModels = data.models?.filter(m => m.supportedGenerationMethods.includes("generateContent"));
        
        if (contentModels && contentModels.length > 0) {
            contentModels.forEach(m => {
                console.log(`- ${m.name.replace('models/', '')} (${m.displayName})`);
            });
        } else {
            console.log("No models found that support content generation.");
        }
    } catch (error) {
        console.error("Network/Fetch Error:", error);
    }
}

listModels();
