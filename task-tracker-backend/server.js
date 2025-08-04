require('dotenv').config();
const express = require("express");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const passport = require("passport");
const GoogleStrategy = require("passport-google-oauth20").Strategy;
const mongoose = require("mongoose");

// Models
const User = require("./models/user");
const Task = require("./models/task");

const app = express();

// === Environment Check ===
console.log('=== Environment Check ===');
console.log('PORT:', process.env.PORT);
console.log('MONGO_URI:', process.env.MONGO_URI ? 'Set' : 'Using default');
console.log('JWT_SECRET:', process.env.JWT_SECRET ? `Set (length: ${process.env.JWT_SECRET.length})` : 'NOT SET!');
console.log('GOOGLE_CLIENT_ID:', process.env.GOOGLE_CLIENT_ID ? 'Set' : 'NOT SET!');
console.log('GOOGLE_CLIENT_SECRET:', process.env.GOOGLE_CLIENT_SECRET ? 'Set' : 'NOT SET!');
console.log('GOOGLE_CALLBACK_URL:', process.env.GOOGLE_CALLBACK_URL || 'http://localhost:5001/api/auth/google/callback');
console.log('=========================');

// Validate required environment variables
if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
  console.error('❌ Missing GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET in .env');
  process.exit(1);
}

if (!process.env.JWT_SECRET) {
  console.error('❌ Missing JWT_SECRET in .env. Please set a strong secret (min 32 characters).');
  process.exit(1);
}

const PORT = process.env.PORT || 5001;
const JWT_SECRET = process.env.JWT_SECRET;
const GOOGLE_CALLBACK_URL = process.env.GOOGLE_CALLBACK_URL || `http://localhost:${PORT}/api/auth/google/callback`;

// MongoDB Connection (Mongoose 7+)
mongoose.connect(process.env.MONGO_URI || "mongodb://localhost:27017/tasktracker")
  .then(() => console.log('✅ MongoDB Connected'))
  .catch(err => console.error('❌ MongoDB Connection Error:', err));

// Middleware
app.use(cors({
  origin: "http://localhost:3000",
  credentials: true,
}));

app.use(express.json());
app.use(passport.initialize());

// Request Logger
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// Helper: Send Error
const sendError = (res, status, message, error) => {
  console.error(`❌ [${status}] ${message}`, error?.message || '');
  return res.status(status).json({ message, error: error?.message || '' });
};

// JWT Auth Middleware
const authenticateJWT = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return sendError(res, 401, "Please log in");
  }
  const token = authHeader.split(" ")[1];
  try {
    const user = jwt.verify(token, JWT_SECRET);
    req.user = user;
    next();
  } catch (error) {
    return sendError(res, 403, "Invalid or expired token", error);
  }
};

// Google OAuth Strategy
passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: GOOGLE_CALLBACK_URL,
      // Removed `passReqToCallback: true` to avoid signature issues
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        console.log('📬 Google Profile received:', {
          id: profile.id,
          email: profile.emails?.[0]?.value,
          name: profile.displayName,
          photo: profile.photos?.[0]?.value,
        });

        const email = profile.emails?.[0]?.value;
        if (!email) {
          return done(new Error("Google profile doesn't include an email address."), null);
        }

        let user = await User.findOne({ email });

        if (!user) {
          console.log('🆕 Creating new user via Google OAuth...');
          user = new User({
            email,
            password: bcrypt.hashSync("google-auth-" + profile.id, 10),
            googleId: profile.id,
          });
          await user.save();
        } else if (!user.googleId) {
          console.log('🔄 Linking Google ID to existing user account');
          user.googleId = profile.id;
          await user.save();
        }

        return done(null, user);
      } catch (err) {
        console.error('❌ Error in Google OAuth callback:', err);
        return done(err, null);
      }
    }
  )
);

// Serialize and deserialize user
passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user);
  } catch (err) {
    done(err, null);
  }
});

// Health Check
app.get("/health", (req, res) => {
  res.json({ message: "Backend is up!" });
});

// Task Routes
app.get("/api/tasks", authenticateJWT, async (req, res) => {
  try {
    const tasks = await Task.find({ user: req.user.id });
    res.json(tasks);
  } catch (err) {
    sendError(res, 500, "Error fetching tasks", err);
  }
});

app.post("/api/tasks", authenticateJWT, async (req, res) => {
  try {
    const { text } = req.body;
    if (!text || !text.trim()) {
      return sendError(res, 400, "Task text is required");
    }
    const newTask = new Task({
      text: text.trim(),
      user: req.user.id,
    });
    const saved = await newTask.save();
    res.status(201).json(saved);
  } catch (err) {
    sendError(res, 500, "Error creating task", err);
  }
});

app.put("/api/tasks/:id", authenticateJWT, async (req, res) => {
  try {
    const { id } = req.params;
    const update = {};
    if (req.body.text) update.text = req.body.text.trim();
    if (req.body.completed !== undefined) update.completed = req.body.completed;

    const task = await Task.findOneAndUpdate(
      { _id: id, user: req.user.id },
      update,
      { new: true }
    );

    if (!task) return sendError(res, 404, "Task not found or unauthorized");
    res.json(task);
  } catch (err) {
    sendError(res, 500, "Error updating task", err);
  }
});

app.delete("/api/tasks/:id", authenticateJWT, async (req, res) => {
  try {
    const { id } = req.params;
    const task = await Task.findOneAndDelete({ _id: id, user: req.user.id });
    if (!task) return sendError(res, 404, "Task not found or unauthorized");
    res.json({ message: "Deleted", taskId: id });
  } catch (err) {
    sendError(res, 500, "Error deleting task", err);
  }
});

// Auth Routes
app.post("/api/auth/register", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return sendError(res, 400, "Email and password required");
  if (password.length < 6) return sendError(res, 400, "Password too short");

  const existing = await User.findOne({ email });
  if (existing) return sendError(res, 409, "User already exists");

  const user = new User({
    email,
    password: bcrypt.hashSync(password, 10),
  });
  await user.save();
  res.status(201).json({ message: "User created" });
});

app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email });
  if (!user || !bcrypt.compareSync(password, user.password)) {
    return sendError(res, 401, "Invalid credentials");
  }
  const token = jwt.sign(
    { id: user._id, role: user.role },
    JWT_SECRET,
    { expiresIn: "24h" }
  );
  res.json({ token });
});

// Google OAuth Routes
app.get(
  "/api/auth/google",
  (req, res, next) => {
    console.log("🚀 Initiating Google OAuth flow...");
    console.log("👉 Callback URL:", GOOGLE_CALLBACK_URL);
    next();
  },
  passport.authenticate("google", {
    scope: ["profile", "email"],
    prompt: "select_account"
  })
);

app.get(
  "/api/auth/google/callback",
  (req, res, next) => {
    console.log("📥 Google callback received:", req.url);
    console.log("🔍 Query params:", req.query);

    if (!req.query.code) {
      console.error("❌ No authorization code from Google");
      return res.status(400).send("Authorization failed: No code");
    }

    next();
  },
  passport.authenticate("google", {
    failureRedirect: "http://localhost:3000/login?error=google_auth_failed",
    session: false,
  }),
  (req, res) => {
    console.log("✅ Google login successful for:", req.user.email);
    const token = jwt.sign(
      { id: req.user._id, role: req.user.role },
      JWT_SECRET,
      { expiresIn: "24h" }
    );
    res.redirect(`http://localhost:3000/?token=${token}`);
  }
);

// Start Server
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`📌 Ensure your Google OAuth consent screen is configured`);
  console.log(`📌 Authorized redirect URI in Google Cloud Console:`);
  console.log(`   ${GOOGLE_CALLBACK_URL}`);
  console.log(`📌 Frontend origin: http://localhost:3000`);
});