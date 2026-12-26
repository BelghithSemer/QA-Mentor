import { z } from 'zod';

export const addressSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name').max(80, 'Name is too long'),
  street: z.string().trim().min(1, 'Enter your street'),
  city: z.string().trim().min(1, 'Enter your city'),
  postcode: z.string().trim().min(3, 'Enter a valid postcode').max(10, 'Enter a valid postcode'),
});

export const orderSchema = z.object({
  address: addressSchema,
  code: z.string().optional(),
  items: z.array(z.object({
    productId: z.string(),
    quantity: z.number().int().min(1, 'Quantity must be at least 1').max(10, 'You can order up to 10 of each product'),
  })).min(1, 'Your cart is empty'),
});

const rating = 'Choose a rating from 1 to 5';
export const reviewSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name'),
  rating: z.coerce.number(rating).int(rating).min(1, rating),
  text: z.string().trim().min(1, 'Write a few words').max(299, 'A review can have up to 300 characters'),
});

export const sessionSchema = z.object({ email: z.string('Enter a valid email').trim().toLowerCase().pipe(z.email('Enter a valid email')) });

const amount = 'Enter a whole number from 1 to 1000';
export const stockSchema = z.object({ amount: z.coerce.number(amount).int(amount).min(1, amount).max(1000, amount) });
