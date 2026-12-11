import mongoose from "mongoose";

const documentSchema = new mongoose.Schema({
  publicId: { type: String, required: true },
  url: { type: String, required: true },
  secureUrl: { type: String, required: true },
  originalName: { type: String, required: true },
  mimeType: { type: String, default: "application/octet-stream" },
  bytes: { type: Number, default: 0 },
  resourceType: { type: String, default: "raw" },
  uploadedAt: { type: Date, default: Date.now }
}, { _id: true });

const taskSchema = new mongoose.Schema({
  id: { type: Number, required: true, unique: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, default: "" },
  status: { type: String, enum: ["todo", "in progress", "completed"], default: "todo" },
  owner: { type: String, required: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  documents: [documentSchema],
  aiSummary: { type: String, default: "" },
  summaryUpdatedAt: { type: Date }
}, { timestamps: true });

const Task = mongoose.models.Task || mongoose.model("Task", taskSchema, "tasks");
export default Task;
