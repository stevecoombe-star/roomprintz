/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingExcludes: {
    "*": ["./brand/fonts/**/*", "./brand/logos/**/*"],
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "rzfvskewfunswzipcfii.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
};

module.exports = nextConfig;
