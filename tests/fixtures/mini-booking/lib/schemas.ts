import { z } from 'zod';

export const bookingSchema = z.object({
  eventId: z.string(),
  name: z.string().trim().min(1, 'Enter your name').max(60, 'Name is too long'),
  email: z.email('Enter a valid email'),
  places: z.coerce.number().int().min(1, 'Book at least 1 place').max(4, 'You can book up to 4 places'),
});

export const eventSchema = z.object({
  title: z.string().trim().min(1, 'Enter a title').max(80, 'Title is too long'),
  date: z.iso.date('Enter a date').refine((d) => new Date(d) > new Date(), 'The date must be in the future'),
  capacity: z.coerce.number().int().min(1, 'Capacity must be at least 1').max(500, 'Capacity cannot be more than 500'),
});
