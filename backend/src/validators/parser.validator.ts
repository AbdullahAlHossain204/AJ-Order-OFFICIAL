import { z } from "zod";

export const regexParserSchema = z.object({
  body: z.object({
    // ১. টেক্সটের সাইজ লিমিট করে দেওয়া (সর্বোচ্চ ১০,০০০ অক্ষরের বেশি টেক্সট পার্স করা যাবে না)
    textToParse: z
      .string({ required_error: "Text to parse is required" })
      .min(1, "Text cannot be empty")
      .max(10000, "Text is too long! Maximum limit is 10,000 characters to prevent ReDoS."),

    // ২. প্যাটার্ন বা রেগুলার এক্সপ্রেশন ইনপুট ভ্যালিডেশন
    pattern: z
      .string({ required_error: "Regex pattern is required" })
      .min(1, "Pattern cannot be empty")
      .max(500, "Regex pattern cannot exceed 500 characters")
      // ম্যালিশিয়াস ব্যাকট্র্যাকিং বা ক্ষতিকর রেগুলার এক্সপ্রেশন এড়াতে কিছু বেসিক সিকিউরিটি চেক
      .refine(
        (val) => {
          // জটিল নেস্টেড কোয়ান্টিফায়ার (যেমন: (a+)+ ) যা ReDoS ঘটায়, তা ব্লক করা
          const dangerousPattern = /(\+.\+)|(\*.\*)/;
          return !dangerousPattern.test(val);
        },
        { message: "Potentially dangerous nested quantifier detected in regex pattern!" }
      ),
  }),
});

export type RegexParserInput = z.infer<typeof regexParserSchema>;