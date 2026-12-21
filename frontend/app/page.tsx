import type { Metadata } from "next";
import FounderPage, { metadata as founderMetadata } from "./ped-expert-mentory-lp4/page";

// The approved LP4 is the single public marketing home. Keep its implementation isolated.
export const metadata: Metadata = {
  ...founderMetadata,
  alternates: { canonical: "https://www.pediatron.com.br/" },
  robots: { index: true, follow: true }
};
export default FounderPage;
