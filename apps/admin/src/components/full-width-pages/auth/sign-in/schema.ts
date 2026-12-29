import { z } from "zod";

export const signInSchema = z.object({
  loginName: z.string().min(1),
  password: z.string().min(1),
});

export type SignInValues = z.infer<typeof signInSchema>;
