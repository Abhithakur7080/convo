/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ["@grpc/grpc-js", "@grpc/proto-loader", "mongodb"],
};

export default nextConfig;
