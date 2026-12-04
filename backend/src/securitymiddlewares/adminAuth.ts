
import { Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import Admin from "../db/adminModel";

export const adminAuth = async (
  req: any,
  res: Response,
  next: NextFunction
) => {
  try {
    // 1. Check whether the token exists
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        error: "No token provided"
      });
    }

    // 2. Extract and verify the token
    const token = authHeader.split(" ")[1];

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET!
    );

    // 3. Validate token payload and Admin role
    if (
      typeof decoded === "string" ||
      !decoded.id ||
      decoded.role !== "ADMIN"
    ) {
      return res.status(403).json({
        error: "Unauthorized access"
      });
    }

    // 4. Check the Admin's current database status
    const admin = await Admin.findById(decoded.id)
      .select("_id role status");

    if (
      !admin ||
      admin.role !== "ADMIN" ||
      admin.status !== "ACTIVE"
    ) {
      return res.status(403).json({
        error: "Admin account is inactive or unauthorized"
      });
    }

    // 5. Attach verified Admin details to request
    req.admin = {
      id: admin._id.toString(),
      role: admin.role
    };

    next();

  } catch (error) {
    return res.status(401).json({
      error: "Invalid or expired token"
    });
  }
};