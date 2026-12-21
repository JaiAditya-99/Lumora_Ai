import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Lumora AI — Voice Accessibility Assistant",
    short_name: "Lumora AI",
    description:
      "Voice-first AI accessibility platform for blind and visually impaired people: object detection, OCR reading, currency & medicine recognition, location, and emergency assistance.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FFFFFF",
    theme_color: "#056357",
    categories: ["accessibility", "utilities", "lifestyle"],
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Lumora Voice",
        short_name: "Voice",
        description: "Open the voice-first AI assistant",
        url: "/voice",
        icons: [{ src: "/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Object Detection",
        short_name: "Objects",
        description: "Identify objects in front of you",
        url: "/assist/object-recognition",
        icons: [{ src: "/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Read Text (OCR)",
        short_name: "Read Text",
        description: "Read printed documents and labels",
        url: "/assist/ocr",
        icons: [{ src: "/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Emergency SOS",
        short_name: "SOS",
        description: "Start emergency assistance confirmation",
        url: "/emergency",
        icons: [{ src: "/icon-192.png", sizes: "192x192" }],
      },
    ],
  };
}
