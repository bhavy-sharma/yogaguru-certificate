/** @type {import('next').NextConfig} */
export default {
  serverExternalPackages: ['mongodb', 'sharp', 'nodemailer'],
  // Fonts and images are read from disk at runtime, so ship them with the server build.
  outputFileTracingIncludes: { '/**': ['./assets/**/*'] },
};
