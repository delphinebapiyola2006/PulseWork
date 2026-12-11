
import mongoose from "mongoose";

const taskSchema = new mongoose.Schema({
  id: {
    type: Number,
    required: true,
    unique: true
  },
  title: {
    type: String,
    required: true
  },
  description: {
    type: String,
    default: ""
  },
  status: {
    type: String,
    default: "todo"
  },
  owner: {
    type: String,
    required: true
  }
});

const Task = mongoose.model("Task", taskSchema, "tasks");

export default Task;
