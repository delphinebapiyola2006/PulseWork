
import { Router } from "express";
import multer from "multer";
import rateLimit from "express-rate-limit";
import Task from "../models/Task.js";
import { requireAuth } from "../middleware/auth.js";
import {
  uploadBuffer,
  deleteCloudinaryFile
} from "../utils/cloudinaryUpload.js";
import { extractText } from "../utils/extractText.js";

const router = Router();

const aiSummaryLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    message: "AI summary limit reached. Try again later."
  }
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 5
  },
  fileFilter: (_req, file, cb) => {
    const allowed = [
      "application/pdf",
      "text/plain",
      "text/markdown",
      "text/csv",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "image/png",
      "image/jpeg",
      "image/webp"
    ];

    cb(
      allowed.includes(file.mimetype)
        ? null
        : new Error(
            "Unsupported file type. Use PDF, DOCX, TXT, CSV, PNG, JPG or WEBP."
          ),
      allowed.includes(file.mimetype)
    );
  }
});

router.use(requireAuth);

// --------------------------------------------------
// AUTHENTICATION AND TASK VISIBILITY HELPERS
// --------------------------------------------------

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function getUserIdentities(user) {
  return [
    user.name,
    user.email,
    user.username
  ]
    .filter(Boolean)
    .map((value) => value.trim())
    .filter(Boolean);
}

function getOwnerMatches(user) {
  return getUserIdentities(user).map((identity) => ({
    owner: {
      $regex: `^${escapeRegex(identity)}$`,
      $options: "i"
    }
  }));
}

function canViewTask(task, user) {
  if (user.role === "admin") {
    return true;
  }

  const identities = getUserIdentities(user).map(
    (value) => value.toLowerCase()
  );

  return identities.includes(
    (task.owner || "").trim().toLowerCase()
  );
}

// Existing workspace task-management permission.
const canManageTask = () => true;

const emit = (req, event, payload) => {
  req.app.get("io")?.emit(event, {
    ...payload,
    event,
    actor: req.user.name,
    at: new Date().toISOString()
  });
};

// --------------------------------------------------
// GET ALL TASKS
// --------------------------------------------------

router.get("/", async (req, res) => {
  try {
    let tasks;

    if (req.user.role === "admin") {
      tasks = await Task.find()
        .sort({ createdAt: -1 })
        .lean();
    } else {
      const ownerMatches = getOwnerMatches(req.user);

      if (ownerMatches.length === 0) {
        return res.json([]);
      }

      tasks = await Task.find({
        $or: ownerMatches
      })
        .sort({ createdAt: -1 })
        .lean();
    }

    res.json(tasks);
  } catch (error) {
    console.error("Unable to load tasks:", error);

    res.status(500).json({
      message: "Unable to load tasks"
    });
  }
});

// --------------------------------------------------
// GET SINGLE TASK
// --------------------------------------------------

router.get("/:id", async (req, res) => {
  try {
    const task = await Task.findOne({
      id: Number(req.params.id)
    }).lean();

    if (!task) {
      return res.status(404).json({
        message: "Task not found"
      });
    }

    if (!canViewTask(task, req.user)) {
      return res.status(403).json({
        message: "You cannot view this task"
      });
    }

    res.json(task);
  } catch {
    res.status(400).json({
      message: "Invalid task ID"
    });
  }
});

// --------------------------------------------------
// CREATE TASK
// --------------------------------------------------

router.post("/", async (req, res) => {
  try {
    const {
      title,
      description = "",
      status = "todo",
      owner
    } = req.body;

    if (!title?.trim() || !owner?.trim()) {
      return res.status(400).json({
        message: "Title and owner are required"
      });
    }

    const last = await Task.findOne()
      .sort({ id: -1 })
      .select("id");

    const task = await Task.create({
      id: (last?.id || 0) + 1,
      title: title.trim(),
      description,
      status,
      owner: owner.trim(),
      createdBy: req.user._id
    });

    emit(req, "task:created", {
      taskId: task.id,
      title: task.title
    });

    res.status(201).json({
      message: "Task created",
      task
    });
  } catch (error) {
    res.status(400).json({
      message: error.message || "Unable to create task"
    });
  }
});

// --------------------------------------------------
// UPDATE TASK
// --------------------------------------------------

router.put("/:id", async (req, res) => {
  try {
    const allowed = [
      "title",
      "description",
      "status",
      "owner"
    ];

    const updates = Object.fromEntries(
      allowed
        .filter((key) => req.body[key] !== undefined)
        .map((key) => [key, req.body[key]])
    );

    const task = await Task.findOne({
      id: Number(req.params.id)
    });

    if (!task) {
      return res.status(404).json({
        message: "Task not found"
      });
    }

    if (!canManageTask(task, req.user)) {
      return res.status(403).json({
        message: "You can only edit tasks you created"
      });
    }

    Object.assign(task, updates);

    await task.save();

    emit(req, "task:updated", {
      taskId: task.id,
      title: task.title
    });

    res.json({
      message: "Task updated",
      task
    });
  } catch (error) {
    res.status(400).json({
      message: error.message || "Unable to update task"
    });
  }
});

// --------------------------------------------------
// UPLOAD TASK DOCUMENTS
// --------------------------------------------------

router.post(
  "/:id/documents",
  upload.array("documents", 5),
  async (req, res) => {
    const uploaded = [];

    try {
      const task = await Task.findOne({
        id: Number(req.params.id)
      });

      if (!task) {
        return res.status(404).json({
          message: "Task not found"
        });
      }

      if (!canManageTask(task, req.user)) {
        return res.status(403).json({
          message: "You cannot upload documents to this task"
        });
      }

      if (!req.files?.length) {
        return res.status(400).json({
          message: "Choose at least one document"
        });
      }

      for (const file of req.files) {
        const result = await uploadBuffer(
          file,
          `pulseworks/tasks/task-${task.id}`
        );

        const doc = {
          publicId: result.public_id,
          url: result.url,
          secureUrl: result.secure_url,
          originalName: file.originalname,
          mimeType: file.mimetype,
          bytes: file.size,
          resourceType: "raw"
        };

        task.documents.push(doc);
        uploaded.push(doc);
      }

      await task.save();

      emit(req, "task:document-added", {
        taskId: task.id,
        count: uploaded.length
      });

      res.status(201).json({
        message: "Documents uploaded",
        task,
        documents: uploaded
      });
    } catch (error) {
      await Promise.all(
        uploaded.map((doc) =>
          deleteCloudinaryFile(doc.publicId).catch(() => {})
        )
      );

      res.status(500).json({
        message: error.message || "Document upload failed"
      });
    }
  }
);

// --------------------------------------------------
// DELETE TASK DOCUMENT
// --------------------------------------------------

router.delete("/:id/documents/:documentId", async (req, res) => {
  try {
    const task = await Task.findOne({
      id: Number(req.params.id)
    });

    if (!task) {
      return res.status(404).json({
        message: "Task not found"
      });
    }

    if (!canManageTask(task, req.user)) {
      return res.status(403).json({
        message: "You cannot remove documents from this task"
      });
    }

    const doc = task.documents.id(req.params.documentId);

    if (!doc) {
      return res.status(404).json({
        message: "Document not found"
      });
    }

    await deleteCloudinaryFile(
      doc.publicId,
      doc.resourceType
    );

    doc.deleteOne();

    await task.save();

    emit(req, "task:document-removed", {
      taskId: task.id
    });

    res.json({
      message: "Document removed",
      task
    });
  } catch {
    res.status(500).json({
      message: "Unable to remove document"
    });
  }
});

// --------------------------------------------------
// GENERATE PROFESSIONAL AI SUMMARY
// --------------------------------------------------

router.post(
  "/:id/summarize",
  aiSummaryLimiter,
  async (req, res) => {
    try {
      const task = await Task.findOne({
        id: Number(req.params.id)
      });

      if (!task) {
        return res.status(404).json({
          message: "Task not found"
        });
      }

      if (!canManageTask(task, req.user)) {
        return res.status(403).json({
          message: "You cannot generate a summary for this task"
        });
      }

      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({
          message:
            "AI is not configured. Add GEMINI_API_KEY to backend environment."
        });
      }

      // Download and extract documents concurrently.
      const documentResults = await Promise.all(
        (task.documents || []).map(async (doc) => {
          try {
            const response = await fetch(doc.secureUrl, {
              signal: AbortSignal.timeout(15000)
            });

            if (!response.ok) {
              console.warn(
                `Unable to download document: ${doc.originalName}`
              );
              return "";
            }

            const buffer = Buffer.from(
              await response.arrayBuffer()
            );

            const extracted = await extractText({
              buffer,
              mimetype: doc.mimeType,
              originalname: doc.originalName
            });

            if (!extracted?.trim()) return "";

            return (
              `DOCUMENT: ${doc.originalName}\n` +
              extracted.slice(0, 7000)
            );
          } catch (error) {
            console.warn(
              `Document processing skipped: ${doc.originalName}`,
              error.message
            );
            return "";
          }
        })
      );

      const parts = documentResults.filter(Boolean);

      if (!task.description?.trim() && parts.length === 0) {
        return res.status(400).json({
          message:
            "Add a task description or a readable document before generating a summary."
        });
      }

      const source = [
        `TASK TITLE: ${task.title}`,
        `TASK DESCRIPTION: ${task.description || "Not provided"}`,
        ...parts
      ].join("\n\n").slice(0, 24000);

      const model =
        process.env.GEMINI_MODEL || "gemini-3.8-flash";

      const prompt = `
You are a professional project management report writer.

Create a polished, formal and well-structured business report
using ONLY the information provided in the source material.

REPORT FORMAT:

# TASK SUMMARY

**Task Title:** Use the supplied task title.

## 1. Executive Summary
Provide a concise overview of the task.

## 2. Objective
Explain the purpose and expected outcome of the task.

## 3. Key Information and Work Completed
Present available work details and important findings
using clear bullet points.

## 4. Current Status
Describe progress or status only when supported
by the source material.

## 5. Pending Activities and Observations
Identify outstanding work, missing information or
issues explicitly mentioned in the source.

## 6. Recommended Next Actions
Give practical, relevant next steps based on the
available information.

## 7. Conclusion
Write a short, professional closing paragraph.

WRITING REQUIREMENTS:

- Use formal business English.
- Use complete, grammatically correct sentences.
- Use clear headings and properly organized bullet points.
- Maintain a professional and objective tone.
- Avoid casual language, repetition and unnecessary wording.
- Do not invent dates, names, numbers, achievements,
  completed work or progress.
- If information is unavailable, clearly state
  "Not specified in the provided information."
- Keep the report concise but informative.
- Return the report in Markdown format.

SOURCE MATERIAL:

${source}
`;

      // Allow up to 90 seconds for Gemini generation and response parsing.
      const controller = new AbortController();

      const timeout = setTimeout(() => {
        controller.abort();
      }, 90000);

      let response;
      let data;

      try {
        response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
            },
            signal: controller.signal,
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    {
                      text: prompt
                    }
                  ]
                }
              ],
              generationConfig: {
                temperature: 0.2,
                maxOutputTokens: 1100
              }
            })
          }
        );

        data = await response.json();
      } finally {
        clearTimeout(timeout);
      }

      if (!response.ok) {
        console.error("Gemini API error:", data.error);

        return res.status(502).json({
          message:
            data.error?.message ||
            "AI summary generation failed."
        });
      }

      const summary = data.candidates?.[0]?.content?.parts
        ?.map((part) => part.text || "")
        .join("\n")
        .trim();

      if (!summary) {
        return res.status(502).json({
          message:
            "AI did not return a summary. Please try again."
        });
      }

      task.aiSummary = summary;
      task.summaryUpdatedAt = new Date();

      await task.save();

      emit(req, "task:summary-generated", {
        taskId: task.id,
        title: task.title
      });

      return res.json({
        message: "AI summary generated",
        task
      });

    } catch (error) {
      console.error("AI summary generation error:", error);

      if (
        error.name === "AbortError" ||
        error.name === "TimeoutError"
      ) {
        return res.status(504).json({
          message:
            "AI summary timed out. Please try again."
        });
      }

      return res.status(500).json({
        message:
          "Unable to generate the AI summary. Please try again."
      });
    }
  }
);

// --------------------------------------------------
// DELETE TASK
// --------------------------------------------------

router.delete("/:id", async (req, res) => {
  try {
    const task = await Task.findOne({
      id: Number(req.params.id)
    });

    if (!task) {
      return res.status(404).json({
        message: "Task not found"
      });
    }

    if (!canManageTask(task, req.user)) {
      return res.status(403).json({
        message: "You can only delete tasks you created"
      });
    }

    await Task.deleteOne({
      _id: task._id
    });

    await Promise.all(
      task.documents.map((doc) =>
        deleteCloudinaryFile(
          doc.publicId,
          doc.resourceType
        ).catch(() => {})
      )
    );

    emit(req, "task:deleted", {
      taskId: task.id,
      title: task.title
    });

    res.json({
      message: "Task deleted",
      deletedTask: task
    });
  } catch {
    res.status(500).json({
      message: "Unable to delete task"
    });
  }
});

export default router;
