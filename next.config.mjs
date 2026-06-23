/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // El visor de last-frame usa <img> crudo (no next/image) para evitar
  // configurar dominios. Si se migra a next/image, declarar el bucket S3 aquí.
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "*.amazonaws.com" },
      { protocol: "https", hostname: "*.s3.amazonaws.com" },
    ],
  },
};

export default nextConfig;
