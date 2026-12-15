import { Response } from "express";
import Child from "../db/childrenModel";
import Meeting from "../db/meetingsModel";
import NGO from "../db/ngoModel";
import { AuthenticatedRequest } from "../securitymiddlewares/mainAuth";

// ---------------- MATCH CHILDREN ----------------
const ageGroups: Record<string, [number, number]> = {
  "2-4": [2, 4],
  "5-8": [5, 8],
  "9-11": [9, 11],
  "12-18": [12, 18],
};


export const findChildrenMatches = async (
  req: AuthenticatedRequest,
  res: Response
) => {
  try {
    const { ngoId, gender, ageGroup } = req.body;

    if (!ngoId) {
      return res.status(400).json({
        message: "NGO ID is required",
      });
    }

    // Verify that the selected NGO is eligible
    const ngo = await NGO.findOne({
      _id: ngoId,
      status: "approved",
      emailVerified: true,
      blockedAt: null,
    }).select("_id");

    if (!ngo) {
      return res.status(404).json({
        message: "NGO not found",
      });
    }

    const query: any = {
      ngoId: ngo._id,
      adoptionStatus: "Available",
      canEdit: true,
    };

    if (gender && gender !== "Any") {
      query.gender = gender;
    }

    if (ageGroup && ageGroup !== "Any") {
      const range = ageGroups[ageGroup];

      if (!range) {
        return res.status(400).json({
          message: "Invalid age group",
        });
      }

      const [minAge, maxAge] = range;

      query.age = {
        $gte: minAge,
        $lte: maxAge,
      };
    }

    const children = await Child.find(query);

    return res.json(children);

  } catch (err) {
    console.error("Error matching children:", err);

    return res.status(500).json({
      message: "Server error",
    });
  }
};

// ---------------- CHILD DETAILS ----------------

export const getChildWithEffectiveStatus = async (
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

    const child = await Child.findById(id);

    if (!child) {
      return res.status(404).json({
        message: "Child not found",
      });
    }

    // NGO can access only its own children
    if (
      user.role === "NGO" &&
      child.ngoId.toString() !== user.id
    ) {
      return res.status(404).json({
        message: "Child not found",
      });
    }

    // Adopter access verification
    if (user.role === "ADOPTER") {
      const isAvailable = child.adoptionStatus === "Available";

      const hasMeeting = await Meeting.exists({
        childIds: child._id,
        adopterId: user.id,
      });

      if (!isAvailable && !hasMeeting) {
        return res.status(404).json({
          message: "Child not found",
        });
      }
    }

    // Existing effective-status calculation
    const meetings = await Meeting.find({
      childIds: child._id,
      status: {
        $in: ["pending", "accepted", "fixed"],
      },
    });

    let effectiveStatus: string | null = null;

    if (meetings.some(m => m.status === "fixed")) {
      effectiveStatus = "fixed";
    } else if (meetings.some(m => m.status === "accepted")) {
      effectiveStatus = "accepted";
    } else if (meetings.some(m => m.status === "pending")) {
      effectiveStatus = "pending";
    } else if (child.adoptionStatus === "Available") {
      effectiveStatus = "available";
    }

    return res.json({
      child,
      effectiveStatus,
    });

  } catch (err) {
    console.error("Error fetching child details:", err);

    return res.status(500).json({
      message: "Server error",
    });
  }
};

// ---------------- CREATE CHILD ----------------

export const createChild = async (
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

    const {
      ngoId,
      name,
      age,
      gender,
      dateOfBirth,
      healthStatus,
      educationLevel,
    } = req.body;

    if (!name || !age || !gender) {
      return res.status(400).json({
        message: "Name, age, and gender are required",
      });
    }

    // If frontend sends an NGO ID, it must match the authenticated NGO.
    if (ngoId && ngoId !== user.id) {
      return res.status(403).json({
        message: "You cannot create a child under another NGO",
      });
    }

    // Cloudinary URLs
    const gallery =
      req.files && Array.isArray(req.files)
        ? (req.files as Express.Multer.File[]).map(
            (file) => file.path
          )
        : [];

    const newChild = new Child({
      ngoId: user.id,
      name,
      age: Number(age),
      gender,
      dateOfBirth: dateOfBirth
        ? new Date(dateOfBirth)
        : undefined,
      healthStatus,
      educationLevel,
      gallery,
      adoptionStatus: "Available",
      adopterId: null,
    });

    await newChild.save();

    return res.status(201).json({
      message: "Child created successfully",
      child: newChild,
    });

  } catch (error) {
    console.error("Error creating child:", error);

    return res.status(500).json({
      message: "Server error",
    });
  }
};

// ---------------- VIEW CHILDREN BY NGO ----------------

export const getChildrenByNgo = async (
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

    if (!ngoId) {
      return res.status(400).json({
        message: "NGO ID is required",
      });
    }

    // Ensure the requested NGO belongs to the authenticated user
    if (ngoId !== user.id) {
      return res.status(404).json({
        message: "NGO not found",
      });
    }

    const children = await Child.find({
      ngoId: user.id,
    }).select("-adopterId");

    return res.json(children);

  } catch (error) {
    console.error("Error fetching NGO children:", error);

    return res.status(500).json({
      message: "Server error",
    });
  }
};

//get single child details who are adopted

export const getChildById = async (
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

    const child = await Child.findById(id)
      .populate("adopterId");

    if (!child) {
      return res.status(404).json({
        message: "Child not found",
      });
    }

    // NGO can access only children registered under its account
    if (
      user.role === "NGO" &&
      child.ngoId.toString() !== user.id
    ) {
      return res.status(404).json({
        message: "Child not found",
      });
    }

    // Adopter can access only children adopted by them
    if (user.role === "ADOPTER") {
      const childAdopterId = child.adopterId
        ? (child.adopterId as any)._id.toString()
        : null;

      if (childAdopterId !== user.id) {
        return res.status(404).json({
          message: "Child not found",
        });
      }
    }

    return res.json(child);

  } catch (error) {
    console.error("Error fetching child details:", error);

    return res.status(500).json({
      message: "Server error",
    });
  }
};

// ---------------- UPDATE CHILD ----------------

export const updateChild = async (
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

    const child = await Child.findById(id);

    if (!child) {
      return res.status(404).json({
        message: "Child not found",
      });
    }

    // Verify that this child belongs to the authenticated NGO
    if (child.ngoId.toString() !== user.id) {
      return res.status(404).json({
        message: "Child not found",
      });
    }

    // Adopted children cannot be edited
    if (child.adoptionStatus === "Adopted") {
      return res.status(403).json({
        message: "Adopted child details cannot be modified.",
      });
    }

    const { age, healthStatus, educationLevel } = req.body;

    if (age !== undefined) {
      child.age = Number(age);
    }

    if (healthStatus !== undefined) {
      child.healthStatus = healthStatus;
    }

    if (educationLevel !== undefined) {
      child.educationLevel = educationLevel;
    }

    child.hasEditRequest = true;
    child.editRequestedAt = new Date();

    if (req.files && Array.isArray(req.files)) {
      const newImages = (
        req.files as Express.Multer.File[]
      ).map((file) => file.path);

      child.gallery.push(...newImages);
    }

    await child.save();

    return res.json({
      message: "Child updated successfully",
      child,
    });

  } catch (error) {
    console.error("Error updating child:", error);

    return res.status(500).json({
      message: "Server error",
    });
  }
};