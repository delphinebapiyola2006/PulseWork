import pdf from "pdf-parse";
import mammoth from "mammoth";

export async function extractText(file) {
  const type = file.mimetype || "";
  const name = (file.originalname || "").toLowerCase();
  if (type === "application/pdf" || name.endsWith(".pdf")) {
    const result = await pdf(file.buffer);
    return result.text || "";
  }
  if (type.includes("wordprocessingml") || name.endsWith(".docx")) {
    const result = await mammoth.extractRawText({ buffer: file.buffer });
    return result.value || "";
  }
  if (type.startsWith("text/") || name.endsWith(".txt") || name.endsWith(".md") || name.endsWith(".csv")) {
    return file.buffer.toString("utf8");
  }
  return "";
}
