import { Router } from "express";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
const serialize = (user) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  username: user.username,
  role: user.role,
  createdAt: user.createdAt
});

router.use(requireAuth);

const emit = (req, event, user) => {
  req.app.get("io")?.emit(event, {
    event,
    user: user ? serialize(user) : undefined,
    actor: req.user.name,
    at: new Date().toISOString()
  });
};

// Every signed-in workspace user can view all workspace accounts.
router.get("/", async (_req, res) => {
  try {
    const users = await User.find().sort({ createdAt: -1 });
    res.json(users.map(serialize));
  } catch {
    res.status(500).json({ message: "Unable to load users" });
  }
});

// Every signed-in workspace user can add a member.
router.post("/", async (req, res) => {
  try {
    const { name, email, username, password } = req.body;

    if (!name?.trim() || !email?.trim() || !password) {
      return res.status(400).json({
        message: "Name, email and temporary password are required"
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: "Password must contain at least 8 characters"
      });
    }

    const user = await User.create({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      username: username?.trim() || email.trim().split("@")[0],
      passwordHash: await bcrypt.hash(password, 12),
      role: "member"
    });

    emit(req, "user:created", user);
    res.status(201).json({ message: "User created", user: serialize(user) });
  } catch (error) {
    res.status(error.code === 11000 ? 409 : 400).json({
      message: error.code === 11000 ? "Email already exists" : "Unable to create user"
    });
  }
});

// Every signed-in workspace user can edit a member's details.
router.put("/:id", async (req, res) => {
  try {
    const updates = {};
    for (const key of ["name", "email", "username"]) {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    }

    if (updates.name !== undefined) updates.name = updates.name.trim();
    if (updates.email !== undefined) updates.email = updates.email.trim().toLowerCase();
    if (updates.username !== undefined) updates.username = updates.username.trim();

    if (req.body.password) {
      if (req.body.password.length < 8) {
        return res.status(400).json({ message: "Password must contain at least 8 characters" });
      }
      updates.passwordHash = await bcrypt.hash(req.body.password, 12);
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!user) return res.status(404).json({ message: "User not found" });

    emit(req, "user:updated", user);
    res.json({ message: "User updated", user: serialize(user) });
  } catch (error) {
    res.status(error.code === 11000 ? 409 : 400).json({
      message: error.code === 11000 ? "Email already exists" : "Unable to update user"
    });
  }
});

// A user can delete another workspace account, but cannot delete their
// own currently signed-in account and accidentally lock themselves out.
router.delete("/:id", async (req, res) => {
  if (req.params.id === req.user._id.toString()) {
    return res.status(400).json({ message: "You cannot delete your own signed-in account" });
  }

  try {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) return res.status(404).json({ message: "User not found" });

    emit(req, "user:deleted", user);
    res.json({ message: "User deleted", deletedUser: serialize(user) });
  } catch {
    res.status(400).json({ message: "Invalid user ID" });
  }
});

export default router;
