
import dotenv from "dotenv";
dotenv.config();

import express from "express";
import cors from "cors";
import connectDB from "./db/db";
import ngoRoutes from "./server/ngoRoutes";
import childrenRoutes from "./server/childrenRoutes";
import adopterRoutes from "./server/adopterRoutes";
import meetingRoutes from "./server/meetingRoutes";
import adminRoutes from "./server/adminRoutes";
import { cancelExpiredMeetings } from "./autoCancel";

const app = express();
const PORT = Number(process.env.PORT) || 5000;

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.send("Forever Found API is running");
});

// Health check (for UptimeRobot)
app.get("/health", (req, res) => {
  res.status(200).json({ status: "ok" });
});

const ADMIN_ONLY = process.env.ADMIN_ONLY === "true";
app.use("/api/admin", adminRoutes);

// Routes
if (!ADMIN_ONLY) {
  app.use("/api/ngos", ngoRoutes);
  app.use("/api/children", childrenRoutes);
  app.use("/api/adopter", adopterRoutes);
  app.use("/api/meetings", meetingRoutes);
}

// Start server only after database connection
const startServer = async () => {
  try {
    // 1. Connect to MongoDB first
    await connectDB();

    // 2. Run auto-cancellation once on startup
    try {
      const result = await cancelExpiredMeetings();

      if (result.cancelledCount > 0) {
        console.log(
          `[AutoCancel] Cancelled ${result.cancelledCount} expired meetings on startup.`
        );
      }
    } catch (err) {
      console.error("[AutoCancel] Error on startup:", err);
    }

    // 3. Schedule repeated check every 10 minutes
    setInterval(async () => {
      try {
        const result = await cancelExpiredMeetings();

        if (result.cancelledCount > 0) {
          console.log(
            `[AutoCancel] Cancelled ${result.cancelledCount} expired meetings.`
          );
        }
      } catch (err) {
        console.error("[AutoCancel] Error:", err);
      }
    }, 10 * 60 * 1000);

    // 4. Start accepting requests
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server running on 0.0.0.0:${PORT}`);
    });

  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
};

startServer();