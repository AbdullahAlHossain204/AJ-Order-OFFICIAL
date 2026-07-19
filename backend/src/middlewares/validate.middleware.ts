import { Request, Response, NextFunction } from "express";
import { AnyZodObject, ZodError } from "zod";

export const validate = (schema: AnyZodObject) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      // req.body, req.query, req.params সব একবারে ভ্যালিডেট করা
      const parsed = await schema.parseAsync({
        body: req.body,
        query: req.query,
        params: req.params,
      });
      
      // ভ্যালিডেটেড ডাটা রিকোয়েস্টে অ্যাসাইন করে দেওয়া
      req.body = parsed.body;
      req.query = parsed.query as any;
      req.params = parsed.params as any;
      
      return next();
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          success: false,
          error: "Validation failed",
          details: error.errors.map((err) => ({
            field: err.path.join("."),
            message: err.message,
          })),
        });
      }
      return next(error);
    }
  };
};