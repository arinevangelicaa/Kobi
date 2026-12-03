import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kobi — Asisten Gizi Mahasiswa",
    short_name: "Kobi",
    description:
      "Aplikasi berbasis AI yang membantu mahasiswa melacak kebutuhan gizi dan menemukan makanan terjangkau dari warung, kaki lima, dan pasar terdekat.",
    start_url: "/beranda",
    display: "standalone",
    background_color: "#FFFCF6",
    theme_color: "#14502E",
    icons: [
      {
        src: "/assets/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/assets/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/assets/icon-512-maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
