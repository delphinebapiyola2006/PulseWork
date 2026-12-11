
import { Router } from "express";

const router = Router();

// Initial user details
let users = [
  {
    id: 1,
    name: "Alex Morgan",
    email: "alex@gmail.com",
    username: "alexm"
  },
  {
    id: 2,
    name: "John Peter",
    email: "john@gmail.com",
    username: "johnp"
  },
  {
    id: 3,
    name: "Priya Kumar",
    email: "priya@gmail.com",
    username: "priyak"
  }
];

let nextId = 4;

// GET: Display all users
router.get("/", (req, res) => {
  res.json(users);
});

// GET: Search user by ID
router.get("/:id", (req, res) => {
  const id = Number(req.params.id);

  const user = users.find((item) => item.id === id);

  if (!user) {
    return res.status(404).json({
      message: "User Not Found"
    });
  }

  res.json(user);
});

// POST: Add a new user
router.post("/", (req, res) => {
  const { name, email, username } = req.body;

  if (!name || !email || !username) {
    return res.status(400).json({
      message: "Name, email and username are required"
    });
  }

  const newUser = {
    id: nextId++,
    name,
    email,
    username
  };

  users.push(newUser);

  res.status(201).json({
    message: "User created successfully",
    user: newUser
  });
});

// PUT: Update user
router.put("/:id", (req, res) => {
  const id = Number(req.params.id);
  const { name, email, username } = req.body;

  const user = users.find((item) => item.id === id);

  if (!user) {
    return res.status(404).json({
      message: "User Not Found"
    });
  }

  if (name) user.name = name;
  if (email) user.email = email;
  if (username) user.username = username;

  res.json({
    message: "User updated successfully",
    user
  });
});

// DELETE: Delete user
router.delete("/:id", (req, res) => {
  const id = Number(req.params.id);

  const user = users.find((item) => item.id === id);

  if (!user) {
    return res.status(404).json({
      message: "User Not Found"
    });
  }

  users = users.filter((item) => item.id !== id);

  res.json({
    message: "User deleted successfully",
    deletedUser: user,
    users
  });
});

export default router;
