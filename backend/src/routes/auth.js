import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import rateLimit from "express-rate-limit";
import User from "../models/User.js";
import { requireAuth } from "../middleware/auth.js";
import { authCookieOptions } from "../utils/cookies.js";

const router = Router();
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: "draft-7", legacyHeaders: false, message: { message: "Too many login attempts. Try again later." } });
const safeUser = (user) => ({ id: user._id.toString(), name: user.name, email: user.email, username: user.username, role: user.role });
const makeToken = (user) => jwt.sign({ sub: user._id.toString(), role: user.role }, process.env.JWT_SECRET, { expiresIn: "12h" });

router.post("/signup", async (req, res) => {
  try {
    const { name, email, password, username } = req.body;
    if (!name?.trim() || !email?.trim() || !password) return res.status(400).json({ message: "Name, email and password are required" });
    if (password.length < 8) return res.status(400).json({ message: "Password must contain at least 8 characters" });
    const normalizedEmail = email.trim().toLowerCase();
    if (await User.findOne({ email: normalizedEmail })) return res.status(409).json({ message: "This email is already registered" });
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({ name: name.trim(), email: normalizedEmail, username: username || normalizedEmail.split("@")[0], passwordHash, role: "member" });
    const token = makeToken(user);
    res.cookie("pulseworksToken", token, authCookieOptions());
    res.status(201).json({ message: "Account created successfully", user: safeUser(user) });
  } catch (error) {
    res.status(500).json({ message: error.code === 11000 ? "Email already exists" : "Unable to create account" });
  }
});

router.post("/login", loginLimiter, async (req, res) => {
  try {
    const email = req.body.email?.trim().toLowerCase();
    const password = req.body.password || "";
    const user = await User.findOne({ email }).select("+passwordHash");
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) return res.status(401).json({ message: "Invalid email or password" });
    res.cookie("pulseworksToken", makeToken(user), authCookieOptions());
    res.json({ message: "Login successful", user: safeUser(user) });
  } catch {
    res.status(500).json({ message: "Unable to log in" });
  }
});

router.get("/me", requireAuth, (req, res) => res.json({ user: safeUser(req.user) }));
router.post("/logout", (_req, res) => { res.clearCookie("pulseworksToken", { ...authCookieOptions(), maxAge: undefined }); res.json({ message: "Logged out" }); });
export default router;
