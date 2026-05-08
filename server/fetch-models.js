import https from "https";
import dotenv from "dotenv";

dotenv.config();

const apiKey = process.env.GOOGLE_API_KEY;
const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`;

https.get(url, (res) => {
  let data = "";
  res.on("data", (chunk) => { data += chunk; });
  res.on("end", () => {
    try {
      const models = JSON.parse(data);
      console.log("All Available models:");
      models.models.forEach(m => {
        console.log(`- ${m.name} (${m.displayName}) -> Methods: ${m.supportedGenerationMethods.join(", ")}`);
      });
    } catch (e) {
      console.error("Error parsing response:", e.message);
      console.log("Raw response:", data);
    }
  });
}).on("error", (e) => {
  console.error("Error fetching models:", e.message);
});
