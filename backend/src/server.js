
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import tasksRouter from "./routes/tasks.js";
import usersRouter from "./routes/users.js";

const app = express();

app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({
    application: "PulseWorks AI",
    status: "running"
  });
});

app.use("/api/tasks", tasksRouter);
app.use("/api/users", usersRouter);

// MongoDB connection
mongoose.connect("mongodb://127.0.0.1:27017/PulseWork")
  .then(() => {
    console.log("MongoDB connected successfully!");

    app.listen(3000, () => {
      console.log("PulseWorks AI API running at http://localhost:3000");
    });
  })
  .catch((error) => {
    console.log("MongoDB connection failed:", error.message);
  });
