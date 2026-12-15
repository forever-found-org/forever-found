import express from "express";
import { mainAuth,requireRole } from "../securitymiddlewares/mainAuth";
import cloudUpload from "../cloudUpload";
import { registerNGO,verifyNGOEmail, resendNGOVerification } from "./ngoController";
import { getAllNGOs, getNGODetails, validateNgoId, loginNGO,updateNGODetails } from "./ngoController";
import { submitAdoptionRequest, getNGOAdoptionRequests, getAdoptionRequestById } from "./ngoController";

const router = express.Router();
// PUBLIC ROUTES

// Signup
router.post(
  "/signup",
  cloudUpload.fields([
    { name: "logo", maxCount: 1 },
    { name: "registrationCert", maxCount: 1 },
    { name: "caraCert", maxCount: 1 },
    { name: "gallery", maxCount: 3 },
  ]),
  registerNGO
);

// Email verification
router.get("/verify-email/:token", verifyNGOEmail);

// Resend verification
router.post("/resend-verification", resendNGOVerification);

// Login
router.post("/login", loginNGO);


// PROTECTED ROUTES

// Fetch all NGOs
router.get(
  "/",
  mainAuth,
  getAllNGOs
);

// Fetch NGO details
router.get(
  "/:id",
  mainAuth,
  getNGODetails
);

// Validate NGO ID
router.post(
  "/validate-ngo",
  mainAuth,
  requireRole("NGO"),
  validateNgoId
);

// Fetch NGO adoption requests
router.get(
  "/adoption-request/:ngoId",
  mainAuth,
  requireRole("NGO"),
  getNGOAdoptionRequests
);

// Fetch individual adoption request
router.get(
  "/adoption-request-details/:requestId",
  mainAuth,
  requireRole("NGO"),
  getAdoptionRequestById
);

// Submit adoption request
router.post(
  "/adoption-request/create",
  mainAuth,
  requireRole("NGO"),
  cloudUpload.fields([
    { name: "adoptionCertificate", maxCount: 1 },
    { name: "updatedBirthCertificate", maxCount: 1 },
    { name: "followUpUndertaking", maxCount: 1 },
  ]),
  submitAdoptionRequest
);

// Update NGO profile
router.put(
  "/:id",
  mainAuth,
  requireRole("NGO"),
  cloudUpload.array("newGallery", 3),
  updateNGODetails
);

export default router;