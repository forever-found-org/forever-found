import express from "express";
import cloudUpload from "../cloudUpload";

import {
  findChildrenMatches,
  getChildWithEffectiveStatus,
  createChild,
  getChildrenByNgo,
  updateChild,
  getChildById,
} from "./childrenController";

import {
  mainAuth,
  requireRole,
} from "../securitymiddlewares/mainAuth";

const router = express.Router();

// Match children - Adopter only
router.post(
  "/match",
  mainAuth,
  requireRole("ADOPTER"),
  findChildrenMatches
);

// View children by NGO - NGO only
router.get(
  "/ngo/:ngoId",
  mainAuth,
  requireRole("NGO"),
  getChildrenByNgo
);

// View single child with effective status
router.get(
  "/:id/details",
  mainAuth,
  requireRole("NGO", "ADOPTER"),
  getChildWithEffectiveStatus
);

// Create child - NGO only
router.post(
  "/create",
  mainAuth,
  requireRole("NGO"),
  cloudUpload.array("gallery"),
  createChild
);

// Update child - NGO only
router.put(
  "/update/:id",
  mainAuth,
  requireRole("NGO"),
  cloudUpload.array("gallery"),
  updateChild
);

// View single child (including adopted child details)
router.get(
  "/:id",
  mainAuth,
  requireRole("NGO", "ADOPTER"),
  getChildById
);

export default router;