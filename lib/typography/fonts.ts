import localFont from "next/font/local";

/**
 * Approved operational faces for Typography System V1.0.
 * Landing and Login apply `vibodeTypographyVariables` on their own roots.
 * The root layout and every other product route stay on their existing fonts.
 * Preload stays off for this first adoption.
 * Inter and Lato stay on the development-only lab route.
 */
export const vibodeQuicksand = localFont({
  src: [
    {
      path: "../../brand/fonts/quicksand/Quicksand-Medium.woff2",
      weight: "500",
      style: "normal",
    },
    {
      path: "../../brand/fonts/quicksand/Quicksand-SemiBold.woff2",
      weight: "600",
      style: "normal",
    },
  ],
  display: "swap",
  preload: false,
  variable: "--font-vibode-quicksand",
  fallback: ["Arial", "Helvetica", "sans-serif"],
  adjustFontFallback: false,
});

export const vibodeDmSans = localFont({
  src: "../../brand/fonts/dm-sans/DMSans[opsz,wght].woff2",
  weight: "100 1000",
  display: "swap",
  preload: false,
  variable: "--font-vibode-dm-sans",
  fallback: ["Arial", "Helvetica", "sans-serif"],
  adjustFontFallback: false,
});

export const vibodeTypographyVariables = `${vibodeQuicksand.variable} ${vibodeDmSans.variable}`;
