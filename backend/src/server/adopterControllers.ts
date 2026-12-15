import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { AuthenticatedRequest } from "../securitymiddlewares/mainAuth";
import Adopter from "../db/adopterModel";
import Child from "../db/childrenModel";
import { sendVerificationEmail } from "../sendEmail";

export const registerAdopter = async (req: Request, res: Response) => {
  try {
    const {
      name,
      religion,
      gender,
      dob,
      maritalStatus,
      email,
      contact,
      address,
      altcontact,
      bioChildren,
      occupation,
      salary,
      aadhar,
      socialId,
      pass,
      healthStatus,
    } = req.body;

    // Check duplicate
    const existing = await Adopter.findOne({
      $or: [{ email }, { aadharNumber: aadhar }],
    });

    if (existing) {
      return res.status(400).json({
        message: "Email or Aadhar already registered",
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(pass, 10);

    // Extract uploaded files (Cloudinary URLs)
    const files = req.files as {
      [fieldname: string]: Express.Multer.File[];
    };

    const aadharImage = files?.aadharimg?.[0]?.path;

    const medicalCertificates = files?.medicalCertificates
      ? files.medicalCertificates.map((file) => file.path)
      : [];

    if (!aadharImage) {
      return res.status(400).json({
        message: "Aadhar image is required",
      });
    }

    // Convert healthStatus string → array
    const healthArray =
      typeof healthStatus === "string"
        ? healthStatus.split(",").map((h: string) => h.trim())
        : [];

    
    // Generate verification token
    const rawVerificationToken = crypto.randomBytes(32).toString("hex");

    // Store only the SHA-256 hash in MongoDB
    const hashedVerificationToken = crypto
      .createHash("sha256")
      .update(rawVerificationToken)
      .digest("hex");

    // Create adopter
    const adopter = await Adopter.create({
      fullName: name,
      religion,
      gender: gender
        ? gender.charAt(0).toUpperCase() + gender.slice(1)
        : undefined,
      dateOfBirth: dob,
      maritalStatus,
      email,
      contactNumber: contact,
      address,
      alternateContactNumber: altcontact,
      numberOfBiologicalChildren: Number(bioChildren),
      occupation,
      salaryPerAnnum: Number(salary),
      aadharNumber: aadhar,
      aadharImage,
      socialId,
      password: hashedPassword,
      healthStatus: healthArray,
      medicalCertificates,
      status: "pending",
      isBlocked: false,
      emailVerified: false,
      emailVerificationToken: hashedVerificationToken,
      emailVerificationExpires: new Date(Date.now() + 2 * 60 * 60 * 1000),
      emailVerificationLastSentAt: null,
      phoneVerified: false,
    });

    // Send verification email using the RAW token
    try {
      await sendVerificationEmail(
        email,
        rawVerificationToken,
        "adopter",
        adopter._id.toString()
      );

      adopter.emailVerificationLastSentAt = new Date();
      await adopter.save();

    } catch (emailError) {
      console.error("ADOPTER VERIFICATION EMAIL ERROR:", emailError);

      // Clear verification data if email delivery fails
      adopter.emailVerificationToken = null;
      adopter.emailVerificationExpires = null;
      adopter.emailVerificationLastSentAt = null;
      await adopter.save();

      return res.status(503).json({
        message: "Registration saved, but verification email could not be sent. Please try again.",
        adopterId: adopter._id,
        emailSent: false,
      });
    }

    return res.status(201).json({
      message: "Adopter registration successful. Please verify your email.",
      adopterId: adopter._id,
      emailSent: true,
    });
    } catch (error) {
    console.error("REGISTER ADOPTER ERROR:", error);

    return res.status(500).json({
      message: "Registration failed",
    });
  }
};


// Verify adopter email
export const verifyAdopterEmail = async (req: Request, res: Response) => {
  try {
    // Hash the raw token received from the email link
    const hashedToken = crypto
      .createHash("sha256")
      .update(req.params.token)
      .digest("hex");

    // Find adopter using hashed token
    const adopter = await Adopter.findOne({
      emailVerificationToken: hashedToken,
    });

    if (!adopter) {
      return res.status(400).json({
        message: "Invalid or expired verification link",
      });
    }

    // Check whether already verified
    if (adopter.emailVerified) {
      return res.status(400).json({
        message: "Email already verified",
      });
    }

    // Only pending accounts can be verified
    if (adopter.status !== "pending") {
      return res.status(400).json({
        message: "Email verification is not available for this account",
      });
    }

    // Check token expiry
    if (
      !adopter.emailVerificationExpires ||
      adopter.emailVerificationExpires.getTime() < Date.now()
    ) {
      return res.status(400).json({
        message: "Verification link has expired. Please request a new one.",
      });
    }

    // Verify email and clear token
    adopter.emailVerified = true;
    adopter.emailVerificationToken = null;
    adopter.emailVerificationExpires = null;

    await adopter.save();

    return res.status(200).json({
      message: "Email verified successfully",
    });

  } catch (error) {
    console.error("ADOPTER EMAIL VERIFICATION ERROR:", error);

    return res.status(500).json({
      message: "Verification failed",
    });
  }
};


// Resend adopter verification email
export const resendAdopterVerification = async (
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

    const adopter = await Adopter.findOne({ email });

    // Generic response to avoid exposing account existence
    const genericMessage =
      "If your account is eligible, a verification email will be sent. Please check your inbox.";

    if (!adopter) {
      return res.status(200).json({ message: genericMessage });
    }

    if (adopter.emailVerified || adopter.status !== "pending") {
      return res.status(200).json({ message: genericMessage });
    }

    const now = Date.now();

    // Check whether the existing link is still active
    if (
      adopter.emailVerificationToken &&
      adopter.emailVerificationExpires &&
      adopter.emailVerificationExpires.getTime() > now
    ) {
      return res.status(200).json({
        message: "Your verification link is still active. Please check your inbox.",
      });
    }

    // Enforce 60-second cooldown
    if (adopter.emailVerificationLastSentAt) {
      const elapsed =
        now - adopter.emailVerificationLastSentAt.getTime();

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

    adopter.emailVerificationToken = hashedToken;
    adopter.emailVerificationExpires = new Date(
      now + 2 * 60 * 60 * 1000
    );

    // Save token before sending email
    await adopter.save();

    try {
      await sendVerificationEmail(
        adopter.email,
        rawToken,
        "adopter",
        adopter._id.toString()
      );

      adopter.emailVerificationLastSentAt = new Date();
      await adopter.save();

      return res.status(200).json({
        message: "Verification email sent successfully. Please check your inbox.",
      });

    } catch (emailError) {
      console.error("ADOPTER RESEND EMAIL ERROR:", emailError);

      // Clear only the token generated by this request
      await Adopter.updateOne(
        {
          _id: adopter._id,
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
    console.error("ADOPTER RESEND VERIFICATION ERROR:", error);

    return res.status(500).json({
      message: "Something went wrong. Please try again later.",
    });
  }
};

/*verify phone
export const verifyAdopterPhone = async (req: Request, res: Response) => {
  const { adopterId, otp } = req.body;

  try {
    const adopter = await Adopter.findById(adopterId);

    if (!adopter) {
      return res.status(404).json({ message: "Adopter not found" });
    }

    if (adopter.phoneOTP !== otp) {
      return res.status(400).json({ message: "Invalid OTP" });
    }

    if (!adopter.phoneOTPExpires || adopter.phoneOTPExpires.getTime() < Date.now()) {
      return res.status(400).json({ message: "OTP expired" });
    }

    adopter.phoneVerified = true;
    adopter.phoneOTP = null;
    adopter.phoneOTPExpires = null;

    await adopter.save();

    res.json({ message: "Phone verified successfully" });
  } catch (err) {
    res.status(500).json({ message: "Phone verification failed" });
  }
};*/


export const loginAdopter = async (req: Request, res: Response) => {
  const { email, password } = req.body;

  try {
    // Check required fields
    if (!email || !password) {
      return res.status(400).json({
        message: "Email and password are required.",
      });
    }

    // Find adopter
    const adopter = await Adopter.findOne({
      email: email.trim(),
    });

    // Generic response to prevent account enumeration
    if (!adopter) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(
      password,
      adopter.password
    );

    if (!isPasswordValid) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    // Email verification check
    if (!adopter.emailVerified) {
      return res.status(403).json({
        code: "EMAIL_NOT_VERIFIED",
        message: "Please verify your email before logging in.",
        email: adopter.email,
      });
    }

    // Rejected account
    if (adopter.status === "rejected") {
      return res.status(403).json({
        code: "ACCOUNT_REJECTED",
        message: "Your adopter registration has been rejected. Please review the reason below and contact foreverfoundorg@gmail.com if you need clarification.",
        reason: adopter.rejectionReason || "No reason provided by admin.",
      });
    }

    // Pending approval
    if (adopter.status === "pending") {
      return res.status(403).json({
        code: "PENDING_APPROVAL",
        message: "Your email is verified. Your adopter account is awaiting admin approval.",
      });
    }

    // Blocked account
    if (adopter.isBlocked) {
      return res.status(403).json({
        code: "ACCOUNT_BLOCKED",
        message: "Your adopter account has been blocked. Please review the reason below and contact foreverfoundorg@gmail.com.",
        reason: adopter.blockReason || "No reason provided by admin.",
      });
    }

    // Successful login
    // Generate JWT
    const token = jwt.sign(
      {
        id: adopter._id.toString(),
        role: "ADOPTER",
      },
      process.env.MAIN_JWT_SECRET!,
      {
        expiresIn: "1d",
        algorithm: "HS256",
      }
    );
    return res.status(200).json({
      message: "Login successful.",
      token,
      id: adopter._id,
      email: adopter.email,
      name: adopter.fullName,
    });

  } catch (err) {
    console.error("Adopter login error:", err);

    return res.status(500).json({
      message: "Server error. Please try again later.",
    });
  }
};


//single adopter
export const getAdopterById = async (
  req: AuthenticatedRequest,
  res: Response
) => {
  const { id } = req.params;

  try {
    // Ensure authenticated user exists
    if (!req.user) {
      return res.status(401).json({
        error: "Authentication required",
      });
    }

    // Verify ownership
    if (id !== req.user.id) {
      return res.status(404).json({
        error: "Adopter not found",
      });
    }

    const adopter = await Adopter.findById(id).select("-password");

    if (!adopter) {
      return res.status(404).json({
        error: "Adopter not found",
      });
    }

    return res.json(adopter);

  } catch (err) {
    console.error("Get adopter error:", err);

    return res.status(500).json({
      error: "Server error",
    });
  }
};


//update adopter 

export const updateAdopter = async (
  req: AuthenticatedRequest,
  res: Response
) => {
  try {
    const { id } = req.params;

    // Verify ownership
    if (!req.user) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    if (id !== req.user.id) {
      return res.status(404).json({
        message: "Adopter not found",
      });
    }

    // Extract fields from req.body
    const {
      occupation,
      salaryPerAnnum,
      contactNumber,
      alternateContactNumber,
      address,
      religion,
      gender,
      maritalStatus,
      numberOfBiologicalChildren,
      healthStatus,
    } = req.body;

    // Load existing adopter
    const existingAdopter = await Adopter.findById(id);

    if (!existingAdopter) {
      return res.status(404).json({
        message: "Adopter not found",
      });
    }

    // Update only fields that are sent
    if (occupation !== undefined) existingAdopter.occupation = occupation;
    if (salaryPerAnnum !== undefined) existingAdopter.salaryPerAnnum = salaryPerAnnum;
    if (contactNumber !== undefined) existingAdopter.contactNumber = contactNumber;
    if (alternateContactNumber !== undefined)
      existingAdopter.alternateContactNumber = alternateContactNumber;
    if (address !== undefined) existingAdopter.address = address;
    if (religion !== undefined) existingAdopter.religion = religion;
    if (gender !== undefined) existingAdopter.gender = gender;
    if (maritalStatus !== undefined) existingAdopter.maritalStatus = maritalStatus;
    if (numberOfBiologicalChildren !== undefined)
      existingAdopter.numberOfBiologicalChildren = numberOfBiologicalChildren;

    // Health status
    if (healthStatus !== undefined) {
      existingAdopter.healthStatus = healthStatus
        .split(",")
        .map((h: string) => h.trim());
    }

    // Append new medical certificates
    if (req.files && Array.isArray(req.files)) {
      const newCertificates = req.files.map(
        (file: Express.Multer.File) => file.path
      );

      existingAdopter.medicalCertificates = [
        ...(existingAdopter.medicalCertificates || []),
        ...newCertificates,
      ];
    }

    // Preserve admin edit-review notification
    if (existingAdopter.status === "approved") {
      existingAdopter.hasEditRequest = true;
      existingAdopter.editRequestedAt = new Date();
    }

    // Save updated adopter
    await existingAdopter.save();

    return res.json(existingAdopter);

  } catch (err: any) {
    console.error("Error updating adopter:", err);

    return res.status(500).json({
      message: "Server error",
      error: err.message,
    });
  }
};

//get adopter adoption history

export const getAdoptionHistoryByAdopter = async (
  req: AuthenticatedRequest,
  res: Response
) => {
  try {
    const { adopterId } = req.params;

    if (!req.user) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    // Verify ownership
    if (adopterId !== req.user.id) {
      return res.status(404).json({
        message: "Adoption history not found",
      });
    }

    const adoptedChildren = await Child.find({
      adopterId: req.user.id,
      adoptionStatus: "Adopted",
    })
      .populate("ngoId", "name email location")
      .sort({ updatedAt: -1 });

    return res.status(200).json(adoptedChildren);

  } catch (error) {
    console.error("Adoption history error:", error);

    return res.status(500).json({
      message: "Failed to fetch adoption history",
    });
  }
};

//single child adoption details

export const getSingleAdoptedChild = async (
  req: AuthenticatedRequest,
  res: Response
) => {
  try {
    const { adopterId, childId } = req.params;

    if (!req.user) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    // Verify adopter ownership
    if (adopterId !== req.user.id) {
      return res.status(404).json({
        message: "Adoption record not found",
      });
    }

    const child = await Child.findOne({
      _id: childId,
      adopterId: req.user.id,
      adoptionStatus: "Adopted",
    }).populate("ngoId");

    if (!child) {
      return res.status(404).json({
        message: "Adoption record not found",
      });
    }

    return res.status(200).json(child);

  } catch (error) {
    console.error("Single adopted child error:", error);

    return res.status(500).json({
      message: "Failed to fetch adoption details",
    });
  }
};