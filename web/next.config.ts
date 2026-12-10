import type { NextConfig } from "next";

// 모든 화면이 로그인 상태에 따라 달라지므로 요청마다 렌더링한다 (Cache Components 미사용).
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
