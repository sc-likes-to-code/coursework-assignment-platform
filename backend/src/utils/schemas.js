const { z } = require('zod');

const uuid = z.string().uuid();
const httpsUrl = z
  .string()
  .trim()
  .max(2000)
  .url('Enter a full link, starting with https://')
  .refine((u) => /^https:\/\//i.test(u), 'Links must start with https://');

module.exports = {
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(255),
  httpsUrl,
  uuid,
  idParam: z.object({ id: uuid }),
};
