
 // ======================================================
// SAKHISHIELD - COMPLETE BACKEND SERVER
// Node.js + Express + MongoDB + JWT + Socket.IO
// ======================================================

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const dotenv = require("dotenv");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const path = require("path");
const http = require("http");
const { Server } = require("socket.io");

// ======================================================
// MODELS
// ======================================================

const User = require("./models/User");
const Contact = require("./models/Contact");
const Incident = require("./models/Incident");
const Location = require("./models/Location");

// ======================================================
// ENVIRONMENT
// ======================================================

dotenv.config();

const app = express();
const server = http.createServer(app);

const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  console.error("ERROR: JWT_SECRET missing in .env");
  process.exit(1);
}

// ======================================================
// SOCKET.IO
// ======================================================

const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST", "PUT", "DELETE"]
  }
});

// ======================================================
// MIDDLEWARE
// ======================================================

app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

app.use(express.static(path.join(__dirname, "public")));

// ======================================================
// DATABASE
// ======================================================

mongoose
  .connect(process.env.MONGO_URI || "")
  .then(() => {
    console.log("MongoDB connected successfully");
  })
  .catch((error) => {
    console.error("MongoDB connection error:", error.message);
  });

// ======================================================
// DATABASE CHECK
// ======================================================

function databaseReady(req, res, next) {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      success: false,
      message: "Database is not connected"
    });
  }

  next();
}

// ======================================================
// HOME
// ======================================================

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// ======================================================
// HEALTH CHECK
// ======================================================

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "SakhiShield server is running",
    server: "online",
    database:
      mongoose.connection.readyState === 1
        ? "connected"
        : "disconnected"
  });
});

app.get("/api/status", (req, res) => {
  res.json({
    success: true,
    message: "SakhiShield API is working",
    server: "Running",
    database:
      mongoose.connection.readyState === 1
        ? "Connected"
        : "Disconnected"
  });
});

// ======================================================
// AUTH MIDDLEWARE
// ======================================================

function auth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authorization token missing or invalid"
      });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, JWT_SECRET);

    if (!decoded.userId) {
      return res.status(401).json({
        success: false,
        message: "Invalid token"
      });
    }

    req.userId = decoded.userId;
    next();

  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token"
    });
  }
}

// ======================================================
// INPUT VALIDATION HELPERS
// ======================================================

function validCoordinates(latitude, longitude) {
  if (
    latitude === undefined ||
    longitude === undefined ||
    latitude === null ||
    longitude === null ||
    latitude === "" ||
    longitude === ""
  ) {
    return false;
  }

  const lat = Number(latitude);
  const lng = Number(longitude);

  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function validAccuracy(accuracy) {
  if (accuracy === undefined || accuracy === null) {
    return true;
  }

  const value = Number(accuracy);

  return (
    Number.isFinite(value) &&
    value >= 0
  );
}

function cleanAccuracy(accuracy) {
  if (accuracy === undefined || accuracy === null) {
    return null;
  }

  return Number(accuracy);
}

function validObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

// ======================================================
// REGISTER
// ======================================================

app.post(
  "/api/register",
  databaseReady,
  async (req, res) => {
    try {
      const { name, email, phone, password } = req.body || {};

      if (!name || !email || !phone || !password) {
        return res.status(400).json({
          success: false,
          message: "All fields are required"
        });
      }

      if (
        typeof name !== "string" ||
        typeof email !== "string" ||
        typeof phone !== "string" ||
        typeof password !== "string"
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid input format"
        });
      }

      const cleanName = name.trim();
      const cleanEmail = email.trim().toLowerCase();
      const cleanPhone = phone.trim();

      if (cleanName.length < 2) {
        return res.status(400).json({
          success: false,
          message: "Name must contain at least 2 characters"
        });
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return res.status(400).json({
          success: false,
          message: "Please enter a valid email address"
        });
      }

      if (cleanPhone.length < 10 || cleanPhone.length > 15) {
        return res.status(400).json({
          success: false,
          message: "Please enter a valid phone number"
        });
      }

      if (password.length < 6) {
        return res.status(400).json({
          success: false,
          message: "Password must contain at least 6 characters"
        });
      }

      const existingUser = await User.findOne({
        email: cleanEmail
      });

      if (existingUser) {
        return res.status(409).json({
          success: false,
          message: "Email already registered"
        });
      }

      const existingPhone = await User.findOne({
        phone: cleanPhone
      });

      if (existingPhone) {
        return res.status(409).json({
          success: false,
          message: "Phone number already registered"
        });
      }

      const hashedPassword = await bcrypt.hash(password, 12);

      const user = await User.create({
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        password: hashedPassword
      });

      return res.status(201).json({
        success: true,
        message: "Registration successful",
        userId: user._id.toString()
      });

    } catch (error) {
      console.error("Register error:", error.message);

      return res.status(500).json({
        success: false,
        message: "Server error during registration"
      });
    }
  }
);

// ======================================================
// LOGIN
// ======================================================

app.post(
  "/api/login",
  databaseReady,
  async (req, res) => {
    try {
      const { email, password } = req.body || {};

      if (!email || !password) {
        return res.status(400).json({
          success: false,
          message: "Email and password are required"
        });
      }

      if (
        typeof email !== "string" ||
        typeof password !== "string"
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid input format"
        });
      }

      const cleanEmail = email.trim().toLowerCase();

      const user = await User.findOne({
        email: cleanEmail
      });

      if (!user) {
        return res.status(401).json({
          success: false,
          message: "Invalid email or password"
        });
      }

      const passwordMatch = await bcrypt.compare(
        password,
        user.password
      );

      if (!passwordMatch) {
        return res.status(401).json({
          success: false,
          message: "Invalid email or password"
        });
      }

      const token = jwt.sign(
        { userId: user._id.toString() },
        JWT_SECRET,
        { expiresIn: "7d" }
      );

      return res.json({
        success: true,
        message: "Login successful",
        token,
        user: {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          phone: user.phone
        }
      });

    } catch (error) {
      console.error("Login error:", error.message);

      return res.status(500).json({
        success: false,
        message: "Server error during login"
      });
    }
  }
);

// ======================================================
// PROFILE
// ======================================================

app.get(
  "/api/profile",
  auth,
  databaseReady,
  async (req, res) => {
    try {
      const user = await User.findById(req.userId)
        .select("-password");

      if (!user) {
        return res.status(404).json({
          success: false,
          message: "User not found"
        });
      }

      return res.json({
        success: true,
        user
      });

    } catch (error) {
      console.error("Profile error:", error.message);

      return res.status(500).json({
        success: false,
        message: "Unable to get profile"
      });
    }
  }
);

// ======================================================
// ADD TRUSTED CONTACT
// ======================================================

app.post(
  "/api/contacts",
  auth,
  databaseReady,
  async (req, res) => {
    try {
      const {
        name,
        phone,
        relation,
        relationship
      } = req.body || {};

      if (!name || !phone) {
        return res.status(400).json({
          success: false,
          message: "Name and phone are required"
        });
      }

      if (
        typeof name !== "string" ||
        typeof phone !== "string"
      ) {
        return res.status(400).json({
          success: false,
          message: "Name and phone must be text"
        });
      }

      const cleanName = name.trim();
      const cleanPhone = phone.trim();

      const cleanRelation =
        typeof relation === "string" && relation.trim()
          ? relation.trim()
          : typeof relationship === "string" && relationship.trim()
            ? relationship.trim()
            : "Trusted Contact";

      if (cleanName.length < 2) {
        return res.status(400).json({
          success: false,
          message: "Contact name must contain at least 2 characters"
        });
      }

      if (cleanPhone.length < 10 || cleanPhone.length > 15) {
        return res.status(400).json({
          success: false,
          message: "Please enter a valid contact phone number"
        });
      }

      const contact = await Contact.create({
        userId: req.userId,
        name: cleanName,
        phone: cleanPhone,
        relation: cleanRelation
      });

      return res.status(201).json({
        success: true,
        message: "Trusted contact added successfully",
        contact
      });

    } catch (error) {
      console.error("Add contact error:", error.message);

      return res.status(500).json({
        success: false,
        message: "Unable to add trusted contact"
      });
    }
  }
);

// ======================================================
// GET TRUSTED CONTACTS
// ======================================================

app.get(
  "/api/contacts",
  auth,
  databaseReady,
  async (req, res) => {
    try {
      const contacts = await Contact.find({
        userId: req.userId
      }).sort({ createdAt: -1 });

      return res.json({
        success: true,
        count: contacts.length,
        contacts
      });

    } catch (error) {
      console.error("Get contacts error:", error.message);

      return res.status(500).json({
        success: false,
        message: "Unable to get trusted contacts"
      });
    }
  }
);

// ======================================================
// DELETE TRUSTED CONTACT
// ======================================================

app.delete(
  "/api/contacts/:id",
  auth,
  databaseReady,
  async (req, res) => {
    try {
      const contactId = req.params.id;

      if (!validObjectId(contactId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid contact ID"
        });
      }

      const contact = await Contact.findOneAndDelete({
        _id: contactId,
        userId: req.userId
      });

      if (!contact) {
        return res.status(404).json({
          success: false,
          message: "Contact not found"
        });
      }

      return res.json({
        success: true,
        message: "Trusted contact deleted successfully"
      });

    } catch (error) {
      console.error("Delete contact error:", error.message);

      return res.status(500).json({
        success: false,
        message: "Unable to delete contact"
      });
    }
  }
);

// ======================================================
// SAVE LOCATION
// ======================================================

app.post(
  "/api/location",
  auth,
  databaseReady,
  async (req, res) => {
    try {
      const {
        latitude,
        longitude,
        accuracy
      } = req.body || {};

      if (!validCoordinates(latitude, longitude)) {
        return res.status(400).json({
          success: false,
          message: "Valid latitude and longitude are required"
        });
      }

      if (!validAccuracy(accuracy)) {
        return res.status(400).json({
          success: false,
          message: "Invalid location accuracy"
        });
      }

      const location = await Location.create({
        userId: req.userId,
        latitude: Number(latitude),
        longitude: Number(longitude),
        accuracy: cleanAccuracy(accuracy)
      });

      const locationData = {
        userId: req.userId.toString(),
        latitude: location.latitude,
        longitude: location.longitude,
        accuracy: location.accuracy,
        timestamp: location.timestamp || location.createdAt
      };

      io.to(`location_${req.userId}`).emit(
        "locationUpdate",
        locationData
      );

      return res.status(201).json({
        success: true,
        message: "Location saved successfully",
        location
      });

    } catch (error) {
      console.error("Location save error:", error.message);

      return res.status(500).json({
        success: false,
        message: "Failed to save location"
      });
    }
  }
);

// ======================================================
// GET LATEST LOCATION
// ======================================================

app.get(
  "/api/location/latest",
  auth,
  databaseReady,
  async (req, res) => {
    try {
      const location = await Location.findOne({
        userId: req.userId
      }).sort({
        timestamp: -1,
        createdAt: -1
      });

      if (!location) {
        return res.status(404).json({
          success: false,
          message: "No location found"
        });
      }

      return res.json({
        success: true,
        location
      });

    } catch (error) {
      console.error("Latest location error:", error.message);

      return res.status(500).json({
        success: false,
        message:"Unable to get latest location"
      });
    }
  }
);

// ======================================================
// LOCATION HISTORY
// ======================================================

app.get(
  "/api/location/history",
  auth,
  databaseReady,
  async (req, res) => {
    try {
      const locations = await Location.find({
        userId: req.userId
      })
        .sort({
          timestamp: -1,
          createdAt: -1
        })
        .limit(100);

      return res.json({
        success: true,
        count: locations.length,
        locations
      });

    } catch (error) {
      console.error("Location history error:", error.message);

      return res.status(500).json({
        success: false,
        message: "Unable to get location history"
      });
    }
  }
);

// ======================================================
// COMPATIBILITY LOCATION ROUTE
// ======================================================

app.get(
  "/api/location/:userId",
  auth,
  databaseReady,
  async (req, res) => {
    try {
      if (req.params.userId !== req.userId.toString()) {
        return res.status(403).json({
          success: false,
          message: "Access denied"
        });
      }

      const location = await Location.findOne({
        userId: req.userId
      }).sort({
        timestamp: -1,
        createdAt: -1
      });

      if (!location) {
        return res.status(404).json({
          success: false,
          message: "No location found"
        });
      }

      return res.json({
        success: true,
        location
      });

    } catch (error) {
      console.error("Compatibility location error:", error.message);

      return res.status(500).json({
        success: false,
        message: "Unable to get location"
      });
    }
  }
);

// ======================================================
// CREATE SOS - HTTP
// ======================================================

async function createSOS(req, res) {
  try {
    const {
      latitude,
      longitude,
      accuracy
    } = req.body || {};

    let cleanLatitude = null;
    let cleanLongitude = null;

    // Coordinates are optional for SOS.
    if (
      latitude !== undefined ||
      longitude !== undefined
    ) {
      if (!validCoordinates(latitude, longitude)) {
        return res.status(400).json({
          success: false,
          message: "Valid latitude and longitude are required"
        });
      }

      cleanLatitude = Number(latitude);
      cleanLongitude = Number(longitude);
    }

    if (!validAccuracy(accuracy)) {
      return res.status(400).json({
        success: false,
        message: "Invalid location accuracy"
      });
    }

    const contacts = await Contact.find({
      userId: req.userId
    })
      .select("name phone relation")
      .lean();

    const incident = await Incident.create({
      userId: req.userId,
      type: "SOS",
      latitude: cleanLatitude,
      longitude: cleanLongitude,
      accuracy: cleanAccuracy(accuracy),
      location: "",
      status: "Active"
    });

    const sosData = {
      incidentId: incident._id.toString(),
      userId: req.userId.toString(),
      latitude: incident.latitude,
      longitude: incident.longitude,
      accuracy: incident.accuracy,
      timestamp: incident.createdAt,
      status: incident.status
    };

    io.to(`location_${req.userId}`).emit(
      "sosActivated",
      sosData
    );

    console.log("SOS activated for user:", req.userId);

    return res.status(201).json({
      success: true,
      message: "SOS activated successfully",
      incident,
      trustedContacts: contacts,
      trustedContactsCount: contacts.length,
      notificationStatus: {
        smsSent: false,
        whatsappSent: false,
        message:
          "SOS saved. SMS and WhatsApp notifications require a configured messaging service."
      }
    });

  } catch (error) {
    console.error("SOS error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to activate SOS"
    });
  }
}

// ======================================================
// SOS ROUTES
// ======================================================

app.post(
  "/api/sos",
  auth,
  databaseReady,
  createSOS
);

app.post(
  "/api/incidents",
  auth,
  databaseReady,
  createSOS
);

// ======================================================
// GET INCIDENTS
// ======================================================

app.get(
  "/api/incidents",
  auth,
  databaseReady,
  async (req, res) => {
    try {
      const incidents = await Incident.find({
        userId: req.userId
      }).sort({ createdAt: -1 });

      return res.json({
        success: true,
        count: incidents.length,
        incidents
      });

    } catch (error) {
      console.error("Get incidents error:", error.message);

      return res.status(500).json({
        success: false,
        message: "Unable to get incidents"
      });
    }
  }
);

// ======================================================
// ACTIVE INCIDENTS
// ======================================================

app.get(
  "/api/incidents/active",
  auth,
  databaseReady,
  async (req, res) => {
    try {
      const incidents = await Incident.find({
        userId: req.userId,
        status: "Active"
      }).sort({ createdAt: -1 });

      return res.json({
        success: true,
        count: incidents.length,
        incidents
      });

    } catch (error) {
      console.error("Active incidents error:", error.message);

      return res.status(500).json({
        success: false,
        message: "Unable to get active incidents"
      });
    }
  }
);

// ======================================================
// CLOSE INCIDENT
// ======================================================

app.put(
  "/api/incidents/:id/close",
  auth,
  databaseReady,
  async (req, res) => {
    try {
      const incidentId = req.params.id;

      if (!validObjectId(incidentId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid incident ID"
        });
      }

      const incident = await Incident.findOneAndUpdate(
        {
          _id: incidentId,
          userId: req.userId
        },
        {
          status: "Resolved"
        },
        {
          new: true,
          runValidators: true
        }
      );

      if (!incident) {
        return res.status(404).json({
          success: false,
          message: "Incident not found"
        });
      }

      const resolvedData = {
        incidentId: incident._id.toString(),
        userId: req.userId.toString(),
        status: "Resolved"
      };

      io.to(`location_${req.userId}`).emit(
        "incident-resolved",
        resolvedData
      );

      return res.json({
        success: true,
        message: "Incident resolved successfully",
        incident
      });

    } catch (error) {
      console.error("Close incident error:", error.message);

      return res.status(500).json({
        success: false,
        message: "Unable to resolve incident"
      });
    }
  }
);

// ======================================================
// SOCKET.IO AUTHENTICATION
// ======================================================

io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;

    if (!token) {
      return next(new Error("Authentication token required"));
    }

    const decoded = jwt.verify(token, JWT_SECRET);

    if (!decoded.userId) {
      return next(new Error("Invalid authentication token"));
    }

    socket.userId = decoded.userId;
    next();

  } catch (error) {
    next(new Error("Invalid or expired socket token"));
  }
});

// ======================================================
// SOCKET.IO CONNECTION
// ======================================================

io.on("connection", (socket) => {
  const userId = socket.userId;

  console.log("Authenticated user connected:", userId);

  socket.join(`location_${userId}`);

  socket.on("joinLocationRoom", () => {
    socket.join(`location_${userId}`);
  });

  socket.on("join-user", () => {
    socket.join(`location_${userId}`);
  });

  // ====================================================
  // LIVE LOCATION
  // ====================================================

  socket.on("sendLocation", async (data) => {
    try {
      if (!data) return;

      const {
        latitude,
        longitude,
        accuracy
      } = data;

      if (!validCoordinates(latitude, longitude)) {
        socket.emit("locationError", {
          success: false,
          message: "Invalid latitude or longitude"
        });
        return;
      }

      if (!validAccuracy(accuracy)) {
        socket.emit("locationError", {
          success: false,
          message: "Invalid location accuracy"
        });
        return;
      }

      const location = await Location.create({
        userId,
        latitude: Number(latitude),
        longitude: Number(longitude),
        accuracy: cleanAccuracy(accuracy)
      });

      const locationData = {
        userId: userId.toString(),
        latitude: location.latitude,
        longitude: location.longitude,
        accuracy: location.accuracy,
        timestamp: location.timestamp || location.createdAt
      };

      io.to(`location_${userId}`).emit(
        "locationUpdate",
        locationData
      );

    } catch (error) {
      console.error("Socket location error:", error.message);

      socket.emit("locationError", {
        success: false,
        message: "Unable to save location"
      });
    }
  });

  // ====================================================
  // COMPATIBILITY: send-location
  // ====================================================

  socket.on("send-location", async (data) => {
    try {
      if (!data) return;

      const {
        latitude,
        longitude,
        accuracy
      } = data;

      if (!validCoordinates(latitude, longitude)) {
        return;
      }

      const safeAccuracy = validAccuracy(accuracy)
        ? cleanAccuracy(accuracy)
        : null;

      const location = await Location.create({
        userId,
        latitude: Number(latitude),
        longitude: Number(longitude),
        accuracy: safeAccuracy
      });

      const locationData = {
        userId: userId.toString(),
        latitude: location.latitude,
        longitude: location.longitude,
        accuracy: location.accuracy,
        timestamp: location.timestamp || location.createdAt
      };

      io.to(`location_${userId}`).emit(
        "locationUpdate",
        locationData
      );

    } catch (error) {
      console.error(
        "Compatibility socket location error:",
        error.message
      );
    }
  });

  // ====================================================
  // SOCKET SOS
  // ====================================================

  socket.on("send-sos", async (data) => {
    try {
      const latitude = data?.latitude;
      const longitude = data?.longitude;
      const accuracy = data?.accuracy;

      let cleanLatitude = null;
      let cleanLongitude = null;

      if (
        latitude !== undefined ||
        longitude !== undefined
      ) {
        if (!validCoordinates(latitude, longitude)) {
          socket.emit("sosError", {
            success: false,
            message: "Invalid latitude or longitude"
          });
          return;
        }

        cleanLatitude = Number(latitude);
        cleanLongitude = Number(longitude);
      }

      if (!validAccuracy(accuracy)) {
        socket.emit("sosError", {
          success: false,
          message: "Invalid location accuracy"
        });
        return;
      }

      const incident = await Incident.create({
        userId,
        type: "SOS",
        latitude: cleanLatitude,
        longitude: cleanLongitude,
        accuracy: cleanAccuracy(accuracy),
        location: "",
        status: "Active"
      });

      const sosData = {
        incidentId: incident._id.toString(),
        userId: userId.toString(),
        latitude: incident.latitude,
        longitude: incident.longitude,
        accuracy: incident.accuracy,
        timestamp: incident.createdAt,
        status: incident.status
      };

      io.to(`location_${userId}`).emit(
        "sosActivated",
        sosData
      );

      socket.emit("sosSaved", {
        success: true,
        message: "SOS activated successfully",
        incidentId: incident._id.toString(),
        incident: sosData
      });

    } catch (error) {
      console.error("Socket SOS error:", error.message);

      socket.emit("sosError", {
        success: false,
        message: "Unable to activate SOS"
      });
    }
  });

  // ====================================================
  // STOP LOCATION
  // ====================================================

  socket.on("stop-location", () => {
    socket.to(`location_${userId}`).emit(
      "location-stopped",
      {
        userId: userId.toString(),
        time: new Date().toISOString()
      }
    );
  });

  // ====================================================
  // DISCONNECT
  // ====================================================

  socket.on("disconnect", () => {
    console.log("User disconnected:", userId);
  });
});

// ======================================================
// 404 API
// ======================================================

app.use("/api", (req, res) => {
  res.status(404).json({
    success: false,
    message: "API endpoint not found"
  });
});

// ======================================================
// GLOBAL ERROR HANDLER
// ======================================================

app.use((error, req, res, next) => {
  console.error("Global server error:", error.message);

  if (res.headersSent) {
    return next(error);
  }

  res.status(500).json({
    success: false,
    message: "Internal server error"
  });
});

// ======================================================
// START SERVER
// ======================================================

server.listen(PORT, () => {
  console.log("==========================================");
  console.log("       SAKHISHIELD SERVER STARTED");
  console.log("==========================================");

  console.log(`Server: http://localhost:${PORT}`);
  console.log(`Dashboard: http://localhost:${PORT}/dashboard.html`);
  console.log(`Health: http://localhost:${PORT}/api/health`);

  console.log("==========================================");
});

// ======================================================
// GRACEFUL SHUTDOWN
// ======================================================

async function gracefulShutdown() {
  console.log("Shutting down SakhiShield server...");

  server.close(async () => {
    try {
      await mongoose.connection.close();
      console.log("Server and MongoDB connection closed");
      process.exit(0);
    } catch (error) {
      console.error("Shutdown error:", error.message);
      process.exit(1);
    }
  });
}

process.on("SIGINT", gracefulShutdown);
process.on("SIGTERM", gracefulShutdown);                