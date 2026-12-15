import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import NGO from "../db/ngoModel";
import Adopter from "../db/adopterModel";
import Child from "../db/childrenModel";
import AdoptionRequest from "../db/AdoptionRequestModel";
import crypto from "crypto";
import { sendVerificationEmail } from "../sendEmail";
import { AuthenticatedRequest } from "../securitymiddlewares/mainAuth";

export const registerNGO = async (req: Request, res: Response) => {
  try {
    const {
      name,
      location,
      city,
      state,
      yearOfEstablishment,
      website,
      contact,
      alternateContact,
      contactPersonName,
      contactPersonDesignation,
      email,
      registrationNumber,
      caraRegistrationNumber,
      about,
      pass,
      numberOfChildren,
      testimonials,
      socialId,
    } = req.body;

    const existing = await NGO.findOne({
      $or: [{ email }, { registrationNumber }, { caraRegistrationNumber }],
    });

    if (existing) {
      return res.status(400).json({
        message: "NGO already registered with provided details",
      });
    }

    const hashedPassword = await bcrypt.hash(pass, 10);

    const files = req.files as {
      [fieldname: string]: Express.Multer.File[];
    };

    const logo = files?.logo?.[0]?.path;
    const registrationCert = files?.registrationCert?.[0]?.path;
    const caraCert = files?.caraCert?.[0]?.path;

    if (!logo || !registrationCert || !caraCert) {
      return res.status(400).json({
        message:
          "Logo, Registration Certificate & CARA Certificate are required",
      });
    }

    const gallery = [
      { type: "registration", url: registrationCert },
      { type: "cara", url: caraCert },
    ];

    if (files?.gallery) {
      files.gallery.slice(0, 3).forEach((file) => {
        gallery.push({ type: "gallery", url: file.path });
      });
    }

    let parsedTestimonials = [];
    if (testimonials) {
      try {
        parsedTestimonials = JSON.parse(testimonials);
      } catch {
        return res.status(400).json({
          message: "Invalid testimonials format",
        });
      }
    }

    // Generate verification token
    const rawVerificationToken = crypto.randomBytes(32).toString("hex");

    const hashedVerificationToken = crypto
      .createHash("sha256")
      .update(rawVerificationToken)
      .digest("hex");

    const ngo = await NGO.create({
      name,
      location,
      city,
      state,
      yearOfEstablishment: yearOfEstablishment
        ? Number(yearOfEstablishment)
        : undefined,
      numberOfChildren: numberOfChildren
        ? Number(numberOfChildren)
        : 0,
      website,
      contact,
      alternateContact,
      contactPersonName,
      contactPersonDesignation,
      email,
      registrationNumber,
      caraRegistrationNumber,
      about,
      logo,
      gallery,
      testimonials: parsedTestimonials,
      socialId,
      password: hashedPassword,
      status: "pending",
      rejectionReason: null,
      canEdit: true,

      // Email verification fields
      emailVerified: false,
      emailVerificationToken: hashedVerificationToken,
      emailVerificationExpires: new Date(Date.now() + 2 * 60 * 60 * 1000),
      emailVerificationLastSentAt: null,
    });

    // Send verification email
    try {
      await sendVerificationEmail(
        email,
        rawVerificationToken,
        "ngos",
        ngo._id.toString()
      );

      ngo.emailVerificationLastSentAt = new Date();
      await ngo.save();
    } catch (emailError) {
      console.error("NGO VERIFICATION EMAIL ERROR:", emailError);

      ngo.emailVerificationToken = null;
      ngo.emailVerificationExpires = null;
      ngo.emailVerificationLastSentAt = null;

      await ngo.save();

      return res.status(503).json({
        message: "Registration saved, but verification email could not be sent. Please try again.",
        ngoId: ngo._id,
        emailSent: false,
      });
    }

    return res.status(201).json({
      message: "NGO registration successful. Await admin approval.",
      ngoId: ngo._id,
    });
  } catch (error) {
    console.error("REGISTER NGO ERROR:", error);
    return res.status(500).json({
      message: "NGO registration failed",
    });
  }
};

// verifying email
export const verifyNGOEmail = async (req: Request, res: Response) => {
  try {
    const hashedToken = crypto
      .createHash("sha256")
      .update(req.params.token)
      .digest("hex");

    const ngo = await NGO.findOne({
      emailVerificationToken: hashedToken,
    });

    if (!ngo) {
      return res.status(400).json({
        message: "Invalid or expired verification link",
      });
    }

    if (ngo.emailVerified) {
      return res.status(400).json({
        message: "Email already verified",
      });
    }

    if (ngo.status !== "pending") {
      return res.status(403).json({
        message: "This account is not eligible for email verification",
      });
    }

    if (
      !ngo.emailVerificationExpires ||
      ngo.emailVerificationExpires.getTime() <= Date.now()
    ) {
      return res.status(400).json({
        message: "Verification link expired. Please request a new link.",
      });
    }

    ngo.emailVerified = true;
    ngo.emailVerificationToken = null;
    ngo.emailVerificationExpires = null;

    await ngo.save();

    return res.status(200).json({
      message: "Email verified successfully",
    });
  } catch (err) {
    console.error("NGO EMAIL VERIFICATION ERROR:", err);

    return res.status(500).json({
      message: "Verification failed",
    });
  }
};

//Resend verification email
export const resendNGOVerification = async (
  req: Request,
  res: Response
) => {
  try {
    const email = req.body.email?.trim();

    if (!email) {
      return res.status(400).json({
        message: "Email is required",
      });
    }

    const ngo = await NGO.findOne({ email });

    // Generic response to avoid exposing account existence
    const genericMessage =
      "If your account is eligible, a verification email will be sent. Please check your inbox.";

    if (!ngo) {
      return res.status(200).json({ message: genericMessage });
    }

    if (ngo.emailVerified || ngo.status !== "pending") {
      return res.status(200).json({ message: genericMessage });
    }

    const now = Date.now();

    // Check whether the existing link is still active
    if (
      ngo.emailVerificationToken &&
      ngo.emailVerificationExpires &&
      ngo.emailVerificationExpires.getTime() > now
    ) {
      return res.status(200).json({
        message: "Your verification link is still active. Please check your inbox.",
      });
    }

    // Enforce 60-second cooldown after a successfully sent email
    if (ngo.emailVerificationLastSentAt) {
      const elapsed =
        now - ngo.emailVerificationLastSentAt.getTime();

      if (elapsed < 60 * 1000) {
        return res.status(429).json({
          message: "Please wait before requesting another verification email.",
        });
      }
    }

    // Generate a fresh token
    const rawToken = crypto.randomBytes(32).toString("hex");

    const hashedToken = crypto
      .createHash("sha256")
      .update(rawToken)
      .digest("hex");

    ngo.emailVerificationToken = hashedToken;
    ngo.emailVerificationExpires = new Date(
      now + 2 * 60 * 60 * 1000
    );

    // Save token before sending email
    await ngo.save();

    try {
      await sendVerificationEmail(
        ngo.email,
        rawToken,
        "ngos",
        ngo._id.toString()
      );

      ngo.emailVerificationLastSentAt = new Date();
      await ngo.save();

      return res.status(200).json({
        message: "Verification email sent successfully. Please check your inbox.",
      });
    } catch (emailError) {
      console.error("NGO RESEND EMAIL ERROR:", emailError);

      // Clear only the token generated by this request
      await NGO.updateOne(
        {
          _id: ngo._id,
          emailVerificationToken: hashedToken,
        },
        {
          $set: {
            emailVerificationToken: null,
            emailVerificationExpires: null,
          },
        }
      );

      return res.status(503).json({
        message: "Unable to send verification email. Please try again.",
      });
    }
  } catch (error) {
    console.error("NGO RESEND VERIFICATION ERROR:", error);

    return res.status(500).json({
      message: "Something went wrong. Please try again later.",
    });
  }
};

// --- Login NGO ---
export const loginNGO = async (req: Request, res: Response) => {
  const { email, password } = req.body;

  try {
    if (!email || !password) {
      return res.status(400).json({
        message: "Email and password are required.",
      });
    }

    const ngo = await NGO.findOne({ email: email.trim() });

    // Generic response to prevent account enumeration
    if (!ngo) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    // Verify password before revealing account status
    const isPasswordValid = await bcrypt.compare(password, ngo.password);

    if (!isPasswordValid) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    // Email verification check
    if (!ngo.emailVerified) {
      return res.status(403).json({
        code: "EMAIL_NOT_VERIFIED",
        message: "Check your Email inbox and Please verify your email before logging in.",
        email: ngo.email,
      });
    }

    // Rejected account
    if (ngo.status === "rejected") {
      return res.status(403).json({
        code: "ACCOUNT_REJECTED",
        message: "Your NGO registration has been rejected. Please review the reason below and contact foreverfoundorg@gmail.com if you need clarification.",
        reason: ngo.rejectionReason || "No reason provided.",
      });
    }

    // Pending approval
    if (ngo.status === "pending") {
      return res.status(403).json({
        code: "PENDING_APPROVAL",
        message: "Your email is verified. Your NGO account is awaiting admin approval.",
      });
    }

    // Blocked account
    if (ngo.blockedAt != null) {
      return res.status(403).json({
        code: "ACCOUNT_BLOCKED",
        message: "Your NGO account has been blocked. Kindly see the reason and contact at foreverfoundorg@gmail.com to resolve your issue.",
        reason: ngo.blockReason || "No reason provided.",
      });
    }
    // Generate JWT
    const token = jwt.sign(
      {
        id: ngo._id.toString(),
        role: "NGO",
      },
      process.env.MAIN_JWT_SECRET!,
      {
        expiresIn: "1d",
        algorithm: "HS256",
      }
    );

    // Successful login (JWT will be added in our JWT implementation step)
    return res.status(200).json({
      message: "Login successful.",
      token,
      ngo: {
        id: ngo._id,
        name: ngo.name,
        email: ngo.email,
      },
    });

  } catch (err) {
    console.error("NGO login error:", err);

    return res.status(500).json({
      message: "Server error. Please try again later.",
    });
  }
};

// Fetch all approved NGOs (for cards page)
export const getAllNGOs = async (
  req: AuthenticatedRequest,
  res: Response
) => {
  try {
    const ngos = await NGO.find({
      status: "approved",
      emailVerified: true,
      blockedAt: null,
    }).select("name location logo city state");

    return res.json(ngos);

  } catch (error) {
    console.error("Error fetching NGOs:", error);

    return res.status(500).json({
      message: "Failed to fetch NGOs",
    });
  }
};

//single ngo details

export const getNGODetails = async (
  req: AuthenticatedRequest,
  res: Response
) => {
  try {
    const ngo = await NGO.findOne({
      _id: req.params.id,
      status: "approved",
      emailVerified: true,
      blockedAt: null,
    });

    if (!ngo) {
      return res.status(404).json({
        message: "NGO not found",
      });
    }

    return res.json({
      id: ngo._id,
      name: ngo.name,
      location: ngo.location,
      city: ngo.city,
      state: ngo.state,
      logo: ngo.logo,

      yearOfEstablishment: ngo.yearOfEstablishment,
      website: ngo.website,

      contact: ngo.contact,
      alternateContact: ngo.alternateContact,

      contactPersonName: ngo.contactPersonName,
      contactPersonDesignation: ngo.contactPersonDesignation,

      email: ngo.email,

      registrationNumber: ngo.registrationNumber,
      caraRegistrationNumber: ngo.caraRegistrationNumber,

      about: ngo.about,
      numberOfChildren: ngo.numberOfChildren,

      gallery: ngo.gallery?.map((item: any) =>
        typeof item === "string"
          ? { type: "gallery", url: item }
          : item
      ),

      testimonials: ngo.testimonials,
      emailVerified: ngo.emailVerified,
      status: ngo.status,
    });

  } catch (error) {
    console.error("Error fetching NGO details:", error);

    return res.status(500).json({
      message: "Failed to fetch NGO details",
    });
  }
};

// Validate NGO ID

export const validateNgoId = async (
  req: AuthenticatedRequest,
  res: Response
) => {
  try {
    const { ngoId } = req.body;

    if (!ngoId || !/^[0-9a-fA-F]{24}$/.test(ngoId)) {
      return res.status(400).json({
        error: "Invalid NGO ID format",
      });
    }

    // Ensure the submitted NGO ID belongs to the logged-in NGO.
    const user = req.user;

    if (!user) {
      return res.status(401).json({
        error: "Authentication required",
      });
    }

    if (ngoId !== user.id) {
      return res.status(404).json({
        error: "NGO ID does not exist",
      });
    }

    const ngo = await NGO.findById(user.id).select("_id");

    if (!ngo) {
      return res.status(404).json({
        error: "NGO ID does not exist",
      });
    }

    return res.status(200).json({
      message: "NGO ID is valid",
    });

  } catch (error) {
    console.error("Error validating NGO ID:", error);

    return res.status(500).json({
      error: "Server error while validating NGO ID",
    });
  }
};


// Update profile of NGO
export const updateNGODetails = async (
  req: AuthenticatedRequest,
  res: Response
) => {
  try {
    const { id } = req.params;

    // Ensure authenticated user exists
    const user = req.user;

    if (!user) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    // Ensure the NGO can only update its own profile
    if (id !== user.id) {
      return res.status(404).json({
        message: "NGO not found",
      });
    }

    const ngo = await NGO.findById(user.id);

    if (!ngo) {
      return res.status(404).json({
        message: "NGO not found",
      });
    }

    const {
      about,
      website,
      contact,
      alternateContact,
      testimonials,
      city,
      state,
      location,
      numberOfChildren,
      contactPersonName,
      contactPersonDesignation,
      existingGallery,
    } = req.body;

    // ---------- TEXT ----------
    ngo.about = about ?? ngo.about;
    ngo.website = website ?? ngo.website;
    ngo.contact = contact ?? ngo.contact;
    ngo.alternateContact = alternateContact ?? ngo.alternateContact;
    ngo.city = city ?? ngo.city;
    ngo.state = state ?? ngo.state;
    ngo.location = location ?? ngo.location;
    ngo.numberOfChildren = numberOfChildren ?? ngo.numberOfChildren;
    ngo.contactPersonName = contactPersonName ?? ngo.contactPersonName;
    ngo.contactPersonDesignation =
      contactPersonDesignation ?? ngo.contactPersonDesignation;

    if (testimonials) {
      ngo.testimonials = JSON.parse(testimonials);
    }

    // ---------- GALLERY ----------

    // Preserve non-gallery images (registration + CARA)
    const nonGalleryImages = ngo.gallery.filter(
      (img: any) => img.type !== "gallery"
    );

    // Parse existing gallery URLs
    let parsedExistingGallery: string[] = [];

    if (existingGallery) {
      parsedExistingGallery = JSON.parse(existingGallery);
    }

    // Convert string URLs into gallery objects
    const existingGalleryObjects = parsedExistingGallery.map(
      (url: string) => ({
        type: "gallery" as const,
        url,
      })
    );

    // Add newly uploaded images
    const newGalleryObjects =
      req.files && Array.isArray(req.files)
        ? (req.files as Express.Multer.File[]).map((file) => ({
            type: "gallery" as const,
            url: file.path,
          }))
        : [];

    // Enforce maximum of 3 gallery images
    const finalGalleryImages = [
      ...existingGalleryObjects,
      ...newGalleryObjects,
    ].slice(0, 3);

    // Preserve documents and update gallery
    ngo.set("gallery", [
      ...nonGalleryImages,
      ...finalGalleryImages,
    ]);

    // ---------- EDIT REQUEST FLAG ----------
    if (ngo.status === "approved") {
      ngo.hasEditRequest = true;
      ngo.editRequestedAt = new Date();
    }

    await ngo.save();

    return res.json(ngo);

  } catch (error) {
    console.error("Error updating NGO:", error);

    return res.status(500).json({
      message: "Failed to update NGO",
    });
  }
};

//adoption request for a child
export const submitAdoptionRequest = async (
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

    const { childId, adopterType, adopterId, externalAdopter } = req.body;

    if (!childId || !adopterType) {
      return res.status(400).json({
        message: "Missing required fields",
      });
    }

    if (!["Platform", "External"].includes(adopterType)) {
      return res.status(400).json({
        message: "Invalid adopter type",
      });
    }

    // Find the child
    const child = await Child.findById(childId);

    if (!child) {
      return res.status(404).json({
        message: "Child not found",
      });
    }

    // Ensure this child belongs to the authenticated NGO
    if (child.ngoId.toString() !== user.id) {
      return res.status(404).json({
        message: "Child not found",
      });
    }

    // Only available children can have adoption requests
    if (child.adoptionStatus !== "Available") {
      return res.status(400).json({
        message: "This child is not available for an adoption request",
      });
    }

    // Prevent duplicate pending requests
    const existingRequest = await AdoptionRequest.findOne({
      childId,
      status: "Pending",
    });

    if (existingRequest) {
      return res.status(400).json({
        message: "Adoption request already exists",
      });
    }

    let parsedExternalAdopter;

    if (adopterType === "Platform") {
      if (!adopterId) {
        return res.status(400).json({
          message: "Platform adopter required",
        });
      }

      // Verify that the selected adopter is eligible
      const adopter = await Adopter.findOne({
        _id: adopterId,
        status: "approved",
        emailVerified: true,
        isBlocked: false,
      }).select("_id");

      if (!adopter) {
        return res.status(404).json({
          message: "Eligible platform adopter not found",
        });
      }
    }

    if (adopterType === "External") {
      try {
        parsedExternalAdopter = JSON.parse(externalAdopter);
      } catch {
        return res.status(400).json({
          message: "Invalid external adopter data",
        });
      }

      if (
        !parsedExternalAdopter ||
        typeof parsedExternalAdopter !== "object" ||
        Array.isArray(parsedExternalAdopter)
      ) {
        return res.status(400).json({
          message: "Invalid external adopter data",
        });
      }
    }

    // Uploaded legal documents
    const files = req.files as {
      [fieldname: string]: Express.Multer.File[];
    };

    const adoptionCertificate =
      files?.adoptionCertificate?.[0]?.path;

    const updatedBirthCertificate =
      files?.updatedBirthCertificate?.[0]?.path;

    const followUpUndertaking =
      files?.followUpUndertaking?.[0]?.path;

    if (
      !adoptionCertificate ||
      !updatedBirthCertificate ||
      !followUpUndertaking
    ) {
      return res.status(400).json({
        message: "All legal documents required",
      });
    }

    // Create adoption request using authenticated NGO ID
    const request = await AdoptionRequest.create({
      childId,
      ngoId: user.id,
      adopterType,
      adopterId:
        adopterType === "Platform" ? adopterId : null,
      externalAdopter:
        adopterType === "External"
          ? parsedExternalAdopter
          : undefined,
      proofDocuments: {
        adoptionCertificate,
        updatedBirthCertificate,
        followUpUndertaking,
      },
      status: "Pending",
    });

    child.adoptionStatus = "Adoption Requested";
    await child.save();

    return res.status(201).json({
      message: "Adoption request submitted",
      request,
    });

  } catch (error) {
    console.error("Submit adoption request error:", error);

    return res.status(500).json({
      message: "Failed to submit adoption request",
    });
  }
};

// GET NGO adoption requests

export const getNGOAdoptionRequests = async (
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

    // Ensure the requested NGO belongs to the logged-in NGO
    if (ngoId !== user.id) {
      return res.status(404).json({
        message: "NGO not found",
      });
    }

    const requests = await AdoptionRequest.find({
      ngoId: user.id,
    })
      // Child info needed for display card
      .populate("childId", "name age gender")

      // Platform adopter info
      .populate("adopterId", "fullName email contact")

      // Newest first
      .sort({ createdAt: -1 });

    return res.status(200).json(requests);

  } catch (error) {
    console.error("Fetch adoption requests error:", error);

    return res.status(500).json({
      message: "Failed to fetch requests",
    });
  }
};

//each adoption details

export const getAdoptionRequestById = async (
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

    const { requestId } = req.params;

    // Fetch only requests belonging to the authenticated NGO
    const request = await AdoptionRequest.findOne({
      _id: requestId,
      ngoId: user.id,
    })
      .populate("childId", "name age gender")
      .populate("adopterId", "fullName email contactNumber");

    if (!request) {
      return res.status(404).json({
        message: "Request not found",
      });
    }

    return res.status(200).json({
      _id: request._id,
      status: request.status,
      adopterType: request.adopterType,
      createdAt: request.createdAt,

      childId: request.childId,
      adopterId: request.adopterId,
      externalAdopter: request.externalAdopter,

      proofDocuments: request.proofDocuments,

      adminRemarks: request.adminRemarks,
      verifiedAt: request.verifiedAt,
    });

  } catch (error) {
    console.error("Fetch adoption request error:", error);

    return res.status(500).json({
      message: "Failed to fetch request",
    });
  }
};