import dotenv from 'dotenv';
import path from 'path';

const readNonNegativeNumber = (value: string | undefined, fallback: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
};

// Development এ .env file থেকে আসে use for local development and production এ environment variable থেকে আসে
if (process.env.NODE_ENV !== 'production') {
  dotenv.config({ path: path.join(process.cwd(), '.env') });
} else {
  dotenv.config();
}

// we got everything from .env by config the file
export default {
  NODE_ENV: process.env.NODE_ENV,
  port: process.env.PORT || 5000,
  database_url: process.env.DATABASE_URL,
  bcrypt_salt_round: process.env.BCRYPT_SALT_ROUND,
  default_pass: process.env.DEFAULT_PASS,
  super_admin_pass: process.env.SUPER_ADMIN_PASS,
  default_user_pass: process.env.DEFAULT_USER_PASS,
  jwt_access_secret: process.env.JWT_ACCESS_SECRET,
  jwt_refresh_secret: process.env.JWT_REFRESH_SECRET,
  jwt_access_expires_in: process.env.JWT_ACCESS_EXPIRES_IN,
  jwt_refresh_expires_in: process.env.JWT_REFRESH_EXPIRES_IN,
  reset_pass_link: process.env.RESET_PASS_LINK,
  cloud_name: process.env.CLOUD_NAME,
  cloud_api_Key: process.env.CLOUD_API_KEY,
  cloud_api_secret: process.env.CLOUD_API_SECRET,
  plunk_secret_key: process.env.PLUNK_SECRET_KEY,
  plunk_api_url: (process.env.PLUNK_API_URL || 'https://next-api.useplunk.com').replace(/\/$/, ''),
  plunk_from_email: process.env.PLUNK_FROM_EMAIL,
  plunk_from_name: process.env.PLUNK_FROM_NAME || 'সুলতান বাজার',
  admin_email: process.env.ADMIN_EMAIL,
  client_url: (process.env.CLIENT_URL || 'https://sultanbaazar.com').replace(/\/$/, ''),
  fb_pixel_id: process.env.FB_PIXEL_ID,
  fb_capi_token: process.env.FB_CAPI_TOKEN,
  fb_test_event_code: process.env.FB_TEST_EVENT_CODE,
  shipping_charge: readNonNegativeNumber(process.env.SHIPPING_CHARGE, 60),
  free_shipping_threshold: readNonNegativeNumber(process.env.FREE_SHIPPING_THRESHOLD, 50000),
};
