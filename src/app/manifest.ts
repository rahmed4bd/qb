import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "qb",
    short_name: "qb",
    description: "ব্যাখ্যাসহ বাংলা প্রশ্নব্যাংক ও সময় ধরে পরীক্ষা",
    lang: "bn",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ad1a5a",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      { name: "পরীক্ষা দিন", url: "/exams" },
      { name: "প্রশ্নব্যাংক", url: "/banks" },
    ],
  };
}
