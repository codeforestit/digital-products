import type { Request, Response, NextFunction } from "express";
import type { ZodTypeAny } from "zod";

interface ValidateTargets {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
}

export function validate(targets: ValidateTargets) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      if (targets.params) {
        req.params = targets.params.parse(req.params);
      }
      if (targets.query) {
        req.query = targets.query.parse(req.query);
      }
      if (targets.body) {
        req.body = targets.body.parse(req.body);
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}
