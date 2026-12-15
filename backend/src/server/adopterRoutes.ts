
import express from "express";
import cloudUpload from "../cloudUpload";

import {
  registerAdopter,
  verifyAdopterEmail,
  resendAdopterVerification,
  loginAdopter,
  getAdopterById,
  updateAdopter,
  getAdoptionHistoryByAdopter,
  getSingleAdoptedChild,
} from "./adopterControllers";

import { mainAuth, requireRole } from "../securitymiddlewares/mainAuth";

const router = express.Router();

// PUBLIC ROUTES

// Signup
router.post(
  "/signup",
  cloudUpload.fields([
    { name: "aadharimg", maxCount: 1 },
    { name: "medicalCertificates", maxCount: 5 },
  ]),
  registerAdopter
);

// Email verification
router.get("/verify-email/:token", verifyAdopterEmail);

// Resend verification
router.post("/resend-verification", resendAdopterVerification);

// Login
router.post("/login", loginAdopter);


// PROTECTED ROUTES — ADOPTER ONLY

// Get adopter profile
router.get(
  "/:id",
  mainAuth,
  requireRole("ADOPTER"),
  getAdopterById
);

// Update adopter profile
router.put(
  "/:id",
  mainAuth,
  requireRole("ADOPTER"),
  cloudUpload.array("medicalCertificates"),
  updateAdopter
);

// Adoption history
router.get(
  "/:adopterId/adoption-history",
  mainAuth,
  requireRole("ADOPTER"),
  getAdoptionHistoryByAdopter
);

// Single adopted child details
router.get(
  "/:adopterId/adoption-history/:childId",
  mainAuth,
  requireRole("ADOPTER"),
  getSingleAdoptedChild
);

export default router;