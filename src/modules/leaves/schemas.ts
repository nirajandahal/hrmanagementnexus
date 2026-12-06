import { z } from "zod";
import { HalfDaySession } from "@prisma/client";

export const submitLeaveRequestSchema = z.object({
  leaveTypeId: z.string().min(1, "Please select a leave type."),
  startDate: z.string().min(1, "Start date is required."),
  endDate: z.string().min(1, "End date is required."),
  isHalfDay: z.boolean().default(false),
  halfDaySession: z.nativeEnum(HalfDaySession).optional(),
  isEmergency: z.boolean().default(false),
  reason: z.string().trim().min(5, "Please provide a brief reason (min 5 characters).").max(500),
});

export const reviewLeaveRequestSchema = z.object({
  leaveRequestId: z.string().min(1),
  decision: z.enum(["APPROVED", "REJECTED"]),
  reviewComment: z.string().trim().max(400).optional().or(z.literal("")),
});

export const leaveEncashmentSchema = z.object({
  leaveTypeId: z.string().min(1),
  daysEncashed: z.coerce.number().min(0.5).max(90),
});

export type SubmitLeaveRequestInput = z.infer<typeof submitLeaveRequestSchema>;
export type ReviewLeaveRequestInput = z.infer<typeof reviewLeaveRequestSchema>;
