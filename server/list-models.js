import { GoogleGenerativeAI } from "@google/generative-ai";
import dotenv from "dotenv";

dotenv.config();

async function listModels() {
  const genAI = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY);
  try {
    const result = await genAI.getGenerativeModel({ model: "gemini-1.5-flash" }); // just to check connection
    console.log("Connection successful.");
    
    // There isn't a direct listModels in the high-level SDK easily accessible this way, 
    // but we can try the REST API or check common names.
    // Let's try to embed a simple string with the most common name.
    const embedModel = genAI.getGenerativeModel({ model: "text-embedding-004" });
    const test = await embedModel.embedContent("test");
    console.log("text-embedding-004 works!");
  } catch (error) {
    console.error("Error with text-embedding-004:", error.message);
    
    try {
        const embedModel = genAI.getGenerativeModel({ model: "embedding-001" });
        await embedModel.embedContent("test");
        console.log("embedding-001 works!");
    } catch (err2) {
        console.error("Error with embedding-001:", err2.message);
    }
  }
}

listModels();
