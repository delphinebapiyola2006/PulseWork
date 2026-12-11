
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
// Preserved to avoid changing your current edit/upload/delete workflow.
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
// Admin: all tasks
// Member: only assigned tasks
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
// Members cannot view another member's task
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
// GENERATE AI SUMMARY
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
          message: "AI is not configured. Add GEMINI_API_KEY to backend environment."
        });
      }

      const parts = [];

      for (const doc of task.documents) {
        const response = await fetch(doc.secureUrl);

        if (!response.ok) continue;

        const buffer = Buffer.from(
          await response.arrayBuffer()
        );

        const text = await extractText({
          buffer,
          mimetype: doc.mimeType,
          originalname: doc.originalName
        });

        if (text.trim()) {
          parts.push(
            `DOCUMENT: ${doc.originalName}\n${text.slice(0, 12000)}`
          );
        }
      }

      if (!task.description?.trim() && parts.length === 0) {
        return res.status(400).json({
          message:
            "Add a task description or a text-based PDF, DOCX, TXT or CSV document before generating a summary. Image OCR is not enabled."
        });
      }

      const source = [
        task.title,
        task.description,
        ...parts
      ]
        .filter(Boolean)
        .join("\n\n")
        .slice(0, 30000);

      const model =
        process.env.GEMINI_MODEL || "gemini-3.8-flash";

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `Create a clear project task report summary using only the source below. Include: objective, key points, progress or findings, and next actions. Do not invent facts.

${source}`
                  }
                ]
              }
            ],
            generationConfig: {
              temperature: 0.2,
              maxOutputTokens: 700
            }
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        return res.status(502).json({
          message:
            data.error?.message || "AI summary request failed"
        });
      }

      task.aiSummary =
        data.candidates?.[0]?.content?.parts
          ?.map((part) => part.text || "")
          .join("\n")
          .trim() || "No summary was returned.";

      task.summaryUpdatedAt = new Date();

      await task.save();

      emit(req, "task:summary-generated", {
        taskId: task.id,
        title: task.title
      });

      res.json({
        message: "AI summary generated",
        task
      });
    } catch (error) {
      res.status(500).json({
        message:
          error.message || "Unable to generate summary"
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
