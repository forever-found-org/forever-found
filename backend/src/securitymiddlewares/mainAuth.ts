import { Request, Response, NextFunction } from "express";
import jwt, { JwtPayload } from "jsonwebtoken";
import mongoose from "mongoose";

import NGO from "../db/ngoModel";
import Adopter from "../db/adopterModel";

type MainRole = "NGO" | "ADOPTER";

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    role: MainRole;
  };
}

export const mainAuth = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        message: "Authentication required.",
      });
    }

    const token = authHeader.split(" ")[1];

    if (!token) {
      return res.status(401).json({
        message: "Authentication required.",
      });
    }

    const secret = process.env.MAIN_JWT_SECRET;

    if (!secret) {
      console.error("MAIN_JWT_SECRET is not configured.");

      return res.status(500).json({
        message: "Server configuration error.",
      });
    }

    let decoded: string | JwtPayload;

    try {
      decoded = jwt.verify(token, secret, {
        algorithms: ["HS256"],
      });
    } catch (error) {
      return res.status(401).json({
        message: "Invalid or expired token.",
      });
    }

    if (
      typeof decoded === "string" ||
      !decoded.id ||
      !mongoose.isValidObjectId(decoded.id) ||
      !["NGO", "ADOPTER"].includes(decoded.role as string)
    ) {
      return res.status(401).json({
        message: "Invalid authentication token.",
      });
    }

    const userId = decoded.id;
    const role = decoded.role as MainRole;

    if (role === "NGO") {
      const ngo = await NGO.findById(userId).select(
        "_id status emailVerified blockedAt"
      );

      if (
        !ngo ||
        ngo.status !== "approved" ||
        !ngo.emailVerified ||
        ngo.blockedAt != null
      ) {
        return res.status(403).json({
          message: "NGO account is not authorized.",
        });
      }
    }

    if (role === "ADOPTER") {
      const adopter = await Adopter.findById(userId).select(
        "_id status emailVerified isBlocked"
      );

      if (
        !adopter ||
        adopter.status !== "approved" ||
        !adopter.emailVerified ||
        adopter.isBlocked
      ) {
        return res.status(403).json({
          message: "Adopter account is not authorized.",
        });
      }
    }

    req.user = {
      id: userId,
      role,
    };

    return next();

  } catch (error) {
    console.error("Main authentication error:", error);

    return res.status(500).json({
      message: "Authentication service error.",
    });
  }
};

export const requireRole = (...allowedRoles: MainRole[]) => {
  return (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ) => {
    if (!req.user) {
      return res.status(401).json({
        message: "Authentication required.",
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: "You are not authorized to access this resource.",
      });
    }

    return next();
  };
};