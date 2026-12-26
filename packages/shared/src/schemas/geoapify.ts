import { z } from 'zod';

const text = z.string().optional();

/** The used part of an answer of Geoapify's address search (`format=json`). */
export const GeoapifyAnswerSchema = z.object({
  results: z.array(
    z.object({
      street: text,
      housenumber: text,
      city: text,
      lon: z.number(),
      lat: z.number(),
    }),
  ),
});
export type GeoapifyResult = z.infer<typeof GeoapifyAnswerSchema>['results'][number];
