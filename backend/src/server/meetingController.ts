import { Response } from "express";
import Meeting from "../db/meetingsModel";
import NGO from "../db/ngoModel";
import Child from "../db/childrenModel";
import { AuthenticatedRequest } from "../securitymiddlewares/mainAuth";

// GET all meetings for an adopter

export const getMeetingsByAdopter = async (
  req: AuthenticatedRequest,
  res: Response
) => {
  try {
    const user = req.user;

    if (!user) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    const { adopterId } = req.params;

    // Ensure the requested adopter is the logged-in adopter
    if (adopterId !== user.id) {
      return res.status(404).json({
        message: "Adopter not found",
      });
    }

    const meetings = await Meeting.find({
      adopterId: user.id,
    })
      .populate("ngoId", "name location email contact")
      .populate("childIds", "name age gender")
      .sort({ createdAt: -1 });

    if (!meetings || meetings.length === 0) {
      return res.status(404).json({
        message: "No meetings found",
      });
    }

    return res.status(200).json(meetings);

  } catch (error: any) {
    console.error("Error fetching meetings:", error.message);

    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};

//create meeting

export const createMeeting = async (
  req: AuthenticatedRequest,
  res: Response
) => {
  try {
    const user = req.user;

    if (!user) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    const { ngoId, childIds } = req.body;

    if (!ngoId || !Array.isArray(childIds) || childIds.length === 0) {
      return res.status(400).json({
        message: "NGO ID and child IDs are required",
      });
    }

    // Verify that the NGO exists and is eligible
    const ngo = await NGO.findOne({
      _id: ngoId,
      status: "approved",
      emailVerified: true,
      blockedAt: null,
    });

    if (!ngo) {
      return res.status(404).json({
        message: "NGO not found or unavailable",
      });
    }

    // Verify that all selected children belong to this NGO
    const children = await Child.find({
      _id: { $in: childIds },
      ngoId: ngoId,
      adoptionStatus: "Available",
    });

    if (children.length !== childIds.length) {
      return res.status(400).json({
        message: "One or more selected children are invalid or unavailable",
      });
    }

    const newMeeting = new Meeting({
      adopterId: user.id,
      ngoId: ngo._id,
      childIds,
      status: "pending",
      history: [
        {
          status: "pending",
          changedBy: "adopter",
          timestamp: new Date(),
          note: "Meeting requested by adopter",
        },
      ],
    });

    await newMeeting.save();

    return res.status(201).json(newMeeting);

  } catch (error: any) {
    console.error("Error creating meeting:", error.message);

    return res.status(500).json({
      error: "Failed to create meeting",
    });
  }
};

// Fetch pending meetings for a specific NGO

export const getPendingMeetingsForNGO = async (
  req: AuthenticatedRequest,
  res: Response
) => {
  try {
    const user = req.user;

    if (!user) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    const { ngoId } = req.params;

    // Ensure the requested NGO is the authenticated NGO
    if (ngoId !== user.id) {
      return res.status(404).json({
        message: "NGO not found",
      });
    }

    const meetings = await Meeting.find({
      ngoId: user.id,
      status: "pending",
    })
      .populate("adopterId", "fullName email address contact")
      .populate("childIds", "name age gender")
      .sort({ createdAt: -1 });

    if (!meetings || meetings.length === 0) {
      return res.status(200).json({
        message: "No pending meeting requests found",
        meetings: [],
      });
    }

    return res.status(200).json(meetings);

  } catch (error: any) {
    console.error("Error fetching pending meetings:", error.message);

    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};

// Fetch single meeting details including NGO, children, and time slots

export const getMeetingById = async (
  req: AuthenticatedRequest,
  res: Response
) => {
  try {
    const user = req.user;

    if (!user) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    const { id } = req.params;

    const meeting = await Meeting.findById(id)
      .populate(
        "adopterId",
        "fullName email contactNumber alternateContactNumber address gender dateOfBirth maritalStatus occupation salaryPerAnnum numberOfBiologicalChildren aadharNumber healthStatus"
      )
      .populate("childIds", "name age gender healthStatus")
      .populate("ngoId", "name location city state email contact");

    if (!meeting) {
      return res.status(404).json({
        message: "Meeting not found",
      });
    }

    const meetingNGOId = (meeting.ngoId as any)?._id?.toString();
    const meetingAdopterId = (meeting.adopterId as any)?._id?.toString();

    // Verify that the authenticated user is a participant
    const isAuthorized =
      (user.role === "NGO" && meetingNGOId === user.id) ||
      (user.role === "ADOPTER" && meetingAdopterId === user.id);

    if (!isAuthorized) {
      return res.status(404).json({
        message: "Meeting not found",
      });
    }

    return res.status(200).json({
      _id: meeting._id,
      status: meeting.status,
      childIds: meeting.childIds,
      ngoId: meeting.ngoId,
      adopter: meeting.adopterId,
      meetDateChoices: meeting.meetDateChoices || [],
      timeSlotChoices: meeting.timeSlotChoices || [],
      fixedMeetDate: meeting.fixedMeetDate || null,
      fixedTimeSlot: meeting.fixedTimeSlot || null,
      history: meeting.history || [],
    });

  } catch (error: any) {
    console.error("Error fetching meeting:", error.message);

    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};

//accept meeting

export const acceptMeeting = async (
  req: AuthenticatedRequest,
  res: Response
) => {
  try {
    const user = req.user;

    if (!user) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    const { id } = req.params;
    const { meetDateChoices, timeSlotChoices } = req.body;

    if (
      !Array.isArray(meetDateChoices) ||
      !Array.isArray(timeSlotChoices) ||
      meetDateChoices.length !== timeSlotChoices.length
    ) {
      return res.status(400).json({
        message: "Valid date and time slot arrays are required",
      });
    }

    if (meetDateChoices.length > 3) {
      return res.status(400).json({
        message: "Maximum 3 date and time choices are allowed",
      });
    }

    // Validate dates and keep corresponding time slots together
    const validChoices = meetDateChoices
      .map((date: unknown, index: number) => {
        const time: unknown = timeSlotChoices[index];

        if (
          typeof date !== "string" ||
          !date.trim() ||
          typeof time !== "string" ||
          !time.trim()
        ) {
          return null;
        }

        const parsedDate = new Date(date);

        if (isNaN(parsedDate.getTime())) {
          return null;
        }

        return {
          date: parsedDate,
          time: time.trim(),
        };
      })
      .filter(
        (
          choice
        ): choice is { date: Date; time: string } => choice !== null
      );

    if (validChoices.length === 0) {
      return res.status(400).json({
        message: "At least one valid date and time slot is required",
      });
    }

    // Find the meeting belonging to this NGO
    const meeting = await Meeting.findOne({
      _id: id,
      ngoId: user.id,
    });

    if (!meeting) {
      return res.status(404).json({
        message: "Meeting not found",
      });
    }

    if (meeting.status !== "pending") {
      return res.status(400).json({
        message: "Only pending meetings can be accepted",
      });
    }

    // Assign values matching the Mongoose schema
    meeting.meetDateChoices = validChoices.map(
      (choice) => choice.date
    );

    meeting.timeSlotChoices = validChoices.map(
      (choice) => choice.time
    );

    meeting.status = "accepted";

    meeting.history.push({
      status: "accepted",
      changedBy: "ngo",
      timestamp: new Date(),
      note: "Meeting slots proposed by NGO",
    });

    await meeting.save();

    const updatedMeeting = await Meeting.findById(meeting._id)
      .populate("adopterId")
      .populate("childIds");

    return res.status(200).json(updatedMeeting);

  } catch (err: any) {
    console.error("Error accepting meeting:", err.message);

    return res.status(500).json({
      message: "Server error",
      error: err.message,
    });
  }
};

// Reject meeting
export const rejectMeeting = async (
  req: AuthenticatedRequest,
  res: Response
) => {
  try {
    const user = req.user;

    if (!user) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    const { id } = req.params;

    // Find the meeting belonging to the authenticated NGO
    const meeting = await Meeting.findOne({
      _id: id,
      ngoId: user.id,
    });

    if (!meeting) {
      return res.status(404).json({
        message: "Meeting not found",
      });
    }

    // Only pending meetings can be rejected
    if (meeting.status !== "pending") {
      return res.status(400).json({
        message: "Only pending meetings can be rejected",
      });
    }

    meeting.status = "rejected";

    meeting.history.push({
      status: "rejected",
      changedBy: "ngo",
      timestamp: new Date(),
      note: "Meeting rejected by NGO",
    });

    await meeting.save();

    return res.status(200).json(meeting);

  } catch (err: any) {
    console.error("Error rejecting meeting:", err.message);

    return res.status(500).json({
      message: "Server error",
      error: err.message,
    });
  }
};

// GET all non-pending meetings for NGO

export const getNonPendingMeetingsForNGO = async (
  req: AuthenticatedRequest,
  res: Response
) => {
  try {
    const user = req.user;

    if (!user) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    const { ngoId } = req.params;

    // Ensure the requested NGO is the authenticated NGO
    if (ngoId !== user.id) {
      return res.status(404).json({
        message: "NGO not found",
      });
    }

    const meetings = await Meeting.find({
      ngoId: user.id,
      status: { $ne: "pending" },
    })
      .populate("adopterId", "fullName email address contact")
      .populate("childIds", "name age gender")
      .sort({ createdAt: -1 });

    return res.status(200).json(meetings);

  } catch (err: any) {
    console.error("Error fetching non-pending meetings:", err.message);

    return res.status(500).json({
      message: "Server error",
      error: err.message,
    });
  }
};

// Fetch meetings for NGO by status

export const getMeetingsByStatusForNGO = async (
  req: AuthenticatedRequest,
  res: Response
) => {
  try {
    const user = req.user;

    if (!user) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    const { ngoId, status } = req.params;

    // Ensure the requested NGO is the authenticated NGO
    if (ngoId !== user.id) {
      return res.status(404).json({
        message: "NGO not found",
      });
    }

    // Pending meetings are handled by the pending meetings endpoint
    const allowedStatuses = [
      "accepted",
      "rejected",
      "cancelled",
      "fixed",
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        message: "Invalid meeting status",
      });
    }

    const meetings = await Meeting.find({
      ngoId: user.id,
      status,
    })
      .populate(
        "adopterId",
        "fullName email contactNumber alternateContactNumber address gender dateOfBirth maritalStatus occupation salaryPerAnnum numberOfBiologicalChildren aadharNumber healthStatus"
      )
      .populate("childIds", "name");

    return res.status(200).json(meetings);

  } catch (error: any) {
    console.error("Error fetching meetings by status:", error.message);

    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};

//handles cancel meet

export const cancelMeeting = async (
  req: AuthenticatedRequest,
  res: Response
) => {
  try {
    const user = req.user;

    if (!user) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    const { id } = req.params;

    // Find the meeting belonging to the authenticated adopter
    const meeting = await Meeting.findOne({
      _id: id,
      adopterId: user.id,
    });

    if (!meeting) {
      return res.status(404).json({
        message: "Meeting not found",
      });
    }

    // Prevent cancelling an already rejected or cancelled meeting
    if (["rejected", "cancelled"].includes(meeting.status)) {
      return res.status(400).json({
        message: "This meeting cannot be cancelled",
      });
    }

    meeting.status = "cancelled";

    meeting.history.push({
      status: "cancelled",
      changedBy: "adopter",
      timestamp: new Date(),
      note: "Meeting cancelled by Adopter",
    });

    await meeting.save();

    return res.status(200).json(meeting);

  } catch (err: any) {
    console.error("Error cancelling meeting:", err.message);

    return res.status(500).json({
      message: "Server error",
      error: err.message,
    });
  }
};

//fix meeting

export const fixMeeting = async (
  req: AuthenticatedRequest,
  res: Response
) => {
  try {
    const user = req.user;

    if (!user) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    const { id } = req.params;
    const { fixedMeetDate, fixedTimeSlot } = req.body;

    if (
      typeof fixedMeetDate !== "string" ||
      !fixedMeetDate.trim() ||
      typeof fixedTimeSlot !== "string" ||
      !fixedTimeSlot.trim()
    ) {
      return res.status(400).json({
        error: "Valid fixedMeetDate and fixedTimeSlot are required",
      });
    }

    const selectedDate = new Date(fixedMeetDate);

    if (isNaN(selectedDate.getTime())) {
      return res.status(400).json({
        error: "Invalid meeting date",
      });
    }

    // Find the meeting belonging to the authenticated adopter
    const meeting = await Meeting.findOne({
      _id: id,
      adopterId: user.id,
    });

    if (!meeting) {
      return res.status(404).json({
        error: "Meeting not found",
      });
    }

    // Only accepted meetings can be finalized
    if (meeting.status !== "accepted") {
      return res.status(400).json({
        error: "Only accepted meetings can be fixed",
      });
    }

    // Ensure the selected date and time were proposed by the NGO
    const normalizedSelectedDate = selectedDate
      .toISOString()
      .slice(0, 10);

    const validChoice = (meeting.meetDateChoices || []).some(
      (date, index) => {
        const proposedDate = new Date(date)
          .toISOString()
          .slice(0, 10);

        const proposedTime = (
          meeting.timeSlotChoices[index] || ""
        ).trim();

        return (
          proposedDate === normalizedSelectedDate &&
          proposedTime === fixedTimeSlot.trim()
        );
      }
    );

    if (!validChoice) {
      return res.status(400).json({
        error: "Selected date and time were not proposed by the NGO",
      });
    }

    meeting.status = "fixed";
    meeting.fixedMeetDate = selectedDate;
    meeting.fixedTimeSlot = fixedTimeSlot.trim();

    meeting.history.push({
      status: "fixed",
      changedBy: "adopter",
      timestamp: new Date(),
      note: `Meeting fixed for ${selectedDate.toLocaleDateString()} at ${fixedTimeSlot}`,
    });

    await meeting.save();

    const updatedMeeting = await Meeting.findById(meeting._id)
      .populate("ngoId", "name location email contact")
      .populate("childIds", "name age gender")
      .populate("adopterId", "fullName email contact");

    return res.status(200).json(updatedMeeting);

  } catch (err: any) {
    console.error("Fix Meeting Error:", err);

    return res.status(500).json({
      error: "Server error",
    });
  }
};