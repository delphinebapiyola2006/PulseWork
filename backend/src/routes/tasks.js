
import { Router } from "express";
import Task from "../models/Task.js";

const router = Router();

// GET - Get all tasks
router.get("/", async (req, res) => {
  try {
    const tasks = await Task.find().sort({ id: 1 });
    res.json(tasks);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET - Get one task by ID
router.get("/:id", async (req, res) => {
  try {
    const task = await Task.findOne({ id: Number(req.params.id) });

    if (!task) {
      return res.status(404).json({ message: "Task Not Found" });
    }

    res.json(task);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// POST - Create a task
router.post("/", async (req, res) => {
  try {
    const { title, description = "", status = "todo", owner } = req.body;

    if (!title || !owner) {
      return res.status(400).json({
        message: "Title and owner are required"
      });
    }

    const lastTask = await Task.findOne().sort({ id: -1 });
    const nextId = lastTask ? lastTask.id + 1 : 1;

    const newTask = await Task.create({
      id: nextId,
      title,
      description,
      status,
      owner
    });

    res.status(201).json({
      message: "Task created successfully",
      task: newTask
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// PUT - Update a task
router.put("/:id", async (req, res) => {
  try {
    const { title, description, status, owner } = req.body;

    const updatedTask = await Task.findOneAndUpdate(
      { id: Number(req.params.id) },
      {
        $set: {
          ...(title !== undefined && { title }),
          ...(description !== undefined && { description }),
          ...(status !== undefined && { status }),
          ...(owner !== undefined && { owner })
        }
      },
      { new: true, runValidators: true }
    );

    if (!updatedTask) {
      return res.status(404).json({ message: "Task Not Found" });
    }

    res.json({
      message: "Task updated successfully",
      task: updatedTask
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// DELETE - Delete a task
router.delete("/:id", async (req, res) => {
  try {
    const deletedTask = await Task.findOneAndDelete({
      id: Number(req.params.id)
    });

    if (!deletedTask) {
      return res.status(404).json({ message: "Task Not Found" });
    }

    res.json({
      message: "Task deleted successfully",
      deletedTask
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
