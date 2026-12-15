
import express from "express";

import {
  getMeetingsByAdopter,
  createMeeting,
  getPendingMeetingsForNGO,
  getMeetingById,
  acceptMeeting,
  rejectMeeting,
  cancelMeeting,
  fixMeeting,
  getNonPendingMeetingsForNGO,
  getMeetingsByStatusForNGO,
} from "./meetingController";

import {
  mainAuth,
  requireRole,
} from "../securitymiddlewares/mainAuth";

const router = express.Router();

// Adopter routes
router.get(
  "/adopter/:adopterId",
  mainAuth,
  requireRole("ADOPTER"),
  getMeetingsByAdopter
);

router.post(
  "/",
  mainAuth,
  requireRole("ADOPTER"),
  createMeeting
);

router.patch(
  "/:id/cancel",
  mainAuth,
  requireRole("ADOPTER"),
  cancelMeeting
);

router.patch(
  "/:id/fix",
  mainAuth,
  requireRole("ADOPTER"),
  fixMeeting
);

// NGO routes
router.get(
  "/ngo/:ngoId/pending",
  mainAuth,
  requireRole("NGO"),
  getPendingMeetingsForNGO
);

router.get(
  "/ngo/:ngoId/status",
  mainAuth,
  requireRole("NGO"),
  getNonPendingMeetingsForNGO
);

router.get(
  "/ngo/:ngoId/status/:status",
  mainAuth,
  requireRole("NGO"),
  getMeetingsByStatusForNGO
);

router.patch(
  "/:id/accept",
  mainAuth,
  requireRole("NGO"),
  acceptMeeting
);

router.patch(
  "/:id/reject",
  mainAuth,
  requireRole("NGO"),
  rejectMeeting
);

// Both authenticated roles can access meeting details
router.get(
  "/:id",
  mainAuth,
  requireRole("NGO", "ADOPTER"),
  getMeetingById
);

export default router;