import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { ChatGoogleGenerativeAI, GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { CheerioWebBaseLoader } from "@langchain/community/document_loaders/web/cheerio";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { MemoryVectorStore } from "@langchain/classic/vectorstores/memory";
import { PromptTemplate } from "@langchain/core/prompts";
import { StringOutputParser } from "@langchain/core/output_parsers";
import { RunnableSequence, RunnablePassthrough } from "@langchain/core/runnables";
import { pathToFileURL } from "url";

dotenv.config();

const app = express();
const port = process.env.PORT || 3000;
const SCRAPE_TIMEOUT_MS = Number(process.env.SCRAPE_TIMEOUT_MS || 15000);

// Middleware
app.use(cors());
app.use(express.json());

// Health Check
app.get("/api/health", (req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
});

export function normalizeUrl(value) {
    if (typeof value !== "string") return null;

    try {
        const parsed = new URL(value.trim());
        if (!["http:", "https:"].includes(parsed.protocol)) return null;
        if (parsed.pathname.toLowerCase().endsWith(".pdf")) return null;
        return parsed.href;
    } catch {
        return null;
    }
}

export function validateUrlList(urls) {
    if (!Array.isArray(urls)) {
        return { validUrls: [], invalidUrls: [], error: "URLs must be provided as an array." };
    }

    const invalidUrls = [];
    const validUrls = [];
    const seen = new Set();

    for (const value of urls) {
        const normalized = normalizeUrl(value);
        if (!normalized) {
            invalidUrls.push(String(value));
            continue;
        }

        if (!seen.has(normalized)) {
            seen.add(normalized);
            validUrls.push(normalized);
        }
    }

    return { validUrls, invalidUrls };
}

async function withTimeout(promise, label) {
    let timeoutId;
    const timeout = new Promise((_, reject) => {
        timeoutId = setTimeout(() => {
            reject(new Error(`${label} timed out after ${SCRAPE_TIMEOUT_MS / 1000} seconds`));
        }, SCRAPE_TIMEOUT_MS);
    });

    try {
        return await Promise.race([promise, timeout]);
    } finally {
        clearTimeout(timeoutId);
    }
}

export function extractJsonArray(text) {
    const trimmed = String(text || "").trim();
    const directStart = trimmed.indexOf("[");
    const directEnd = trimmed.lastIndexOf("]");

    if (directStart !== -1 && directEnd > directStart) {
        try {
            const parsed = JSON.parse(trimmed.slice(directStart, directEnd + 1));
            if (Array.isArray(parsed)) return parsed;
        } catch {
            // Fall back to line parsing below.
        }
    }

    return trimmed
        .split("\n")
        .map(line => line.replace(/^[-*\d.)\s]+/, "").trim())
        .filter(Boolean);
}

// AI Model & Embedding Configuration
const model = new ChatGoogleGenerativeAI({
    apiKey: process.env.GOOGLE_API_KEY,
    model: "gemini-flash-latest",
    maxOutputTokens: 2048,
});

const embeddings = new GoogleGenerativeAIEmbeddings({
    apiKey: process.env.GOOGLE_API_KEY,
    model: "gemini-embedding-001",
});

async function loadDocumentsFromUrl(url) {
    console.log(`Loading content from: ${url}`);

    let loader = new CheerioWebBaseLoader(url, {
        selector: "main, article, .content, .main-content, #main-content, section, .body-content",
    });
    let docs = await withTimeout(loader.load(), `Loading ${url}`);

    if (docs.length === 0 || docs.every(d => d.pageContent.trim().length < 100)) {
        console.log(`No content found with selectors for ${url}, falling back to full page.`);
        loader = new CheerioWebBaseLoader(url);
        docs = await withTimeout(loader.load(), `Loading ${url}`);
    }

    return docs.map(doc => {
        const text = doc.pageContent
            .replace(/\s\s+/g, " ")
            .replace(/Cookie Policy|Privacy Policy|Terms of Use|Menu|Sign In|All Rights Reserved|Cookie Settings|Learn More|Contact Us|Feedback|Sign Up/gi, "")
            .trim();
        return { ...doc, pageContent: text };
    }).filter(doc => doc.pageContent.length > 150);
}

// Helper: Process multiple URLs
async function loadAndSplitDocuments(urls) {
    const results = await Promise.allSettled(urls.map(url => loadDocumentsFromUrl(url)));
    const allDocs = results.flatMap((result, index) => {
        if (result.status === "fulfilled") return result.value;

        console.error(`Error loading ${urls[index]}:`, result.reason.message);
        return [];
    });

    if (allDocs.length === 0) return [];

    const textSplitter = new RecursiveCharacterTextSplitter({
        chunkSize: 1200, // Slightly larger chunks for better context
        chunkOverlap: 200,
    });

    return await textSplitter.splitDocuments(allDocs);
}

// RAG Endpoint: Summarize from Links
app.post("/api/summarize", async (req, res) => {
    const { urls, prompt } = req.body;

    if (!urls || !Array.isArray(urls) || urls.length === 0) {
        return res.status(400).json({ error: "At least one URL is required." });
    }

    const { validUrls, invalidUrls } = validateUrlList(urls);
    if (invalidUrls.length > 0) {
        return res.status(400).json({
            error: "Some source links are invalid. Please use complete http or https HTML page URLs.",
            invalidUrls,
        });
    }

    if (validUrls.length === 0) {
        return res.status(400).json({ error: "No valid URLs were provided." });
    }

    try {
        // 1. Load and split documents
        const splitDocs = await loadAndSplitDocuments(validUrls);
        if (splitDocs.length === 0) {
            return res.status(422).json({
                error: "The links were valid, but no readable article content could be retrieved. Try direct HTML article or report pages.",
            });
        }

        // 2. Create temporary vector store
        const vectorStore = await MemoryVectorStore.fromDocuments(splitDocs, embeddings);
        const retriever = vectorStore.asRetriever();

        // 3. Define the prompt
        const template = `
        You are a research assistant. Based on the provided context, generate a professional, concise summary.
        
        Formatting Requirements:
        1. If the request asks for "impact", use the title "**Summary of Environmental Impact**".
        2. If the request asks for "solutions", use the title "**Summary of Sustainable Solutions**".
        3. Use **bold headers** for different sections.
        4. Use bullet points for all supporting details to ensure high readability.
        5. Do not use the words "Report" or "Analysis" in your title.
        
        If you don't know the answer based on the context, just say you don't know.

        Context: {context}

        Request: {question}

        Answer:`;

        const customPrompt = PromptTemplate.fromTemplate(template);

        // 4. Create the chain
        const chain = RunnableSequence.from([
            {
                context: retriever.pipe((docs) => docs.map((d) => d.pageContent).join("\n\n")),
                question: new RunnablePassthrough(),
            },
            customPrompt,
            model,
            new StringOutputParser(),
        ]);

        // 5. Execute
        const response = await chain.invoke(prompt || "Provide a detailed one-page summary of the sustainability initiatives mentioned in these articles.");

        res.json({ response });
    } catch (error) {
        console.error("RAG Error:", error);
        res.status(500).json({ error: "An error occurred during the RAG process: " + error.message });
    }
});

// Discovery Endpoint: Find relevant links
app.post("/api/discover", async (req, res) => {
    const { topic } = req.body;
    if (!topic || typeof topic !== "string" || topic.trim().length < 10) {
        return res.status(400).json({ error: "A descriptive topic is required." });
    }

    try {
        const prompt = `You are an expert research assistant. Provide exactly 4-6 highly relevant, official, and direct HTML URLs for: "${topic}".

        Requirements:
        1. Prioritize direct article/report pages (DO NOT provide .pdf links).
        2. Ensure every URL is complete and ends correctly.
        3. Return ONLY a valid JSON array of URL strings. No markdown, no numbering, no descriptions.

        Example:
        ["https://example.com/report","https://example.com/article"]`;

        const response = await model.invoke([["human", prompt]]);
        const candidates = extractJsonArray(response.content);
        const { validUrls } = validateUrlList(candidates);
        const links = validUrls.filter(link => {
            const isNotTruncated = !link.endsWith("-") && !link.endsWith("...");
            const hasMinimumDepth = (link.match(/\//g) || []).length >= 3;
            return isNotTruncated && hasMinimumDepth;
        }).slice(0, 6);

        if (links.length === 0) {
            return res.status(502).json({
                error: "Gemini did not return usable source links. Please try again or paste links manually.",
            });
        }

        res.json({ links });
    } catch (error) {
        res.status(500).json({ error: "Article discovery failed: " + error.message });
    }
});

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
    app.listen(port, () => {
        console.log(`Server running at http://localhost:${port}`);
    });
}
