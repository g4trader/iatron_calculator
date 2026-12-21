// Canonical Founder Edition route; reuse the existing isolated LP4 implementation.
import FounderPage, { metadata as founderMetadata } from '../ped-expert-mentory-lp4/page';
import type { Metadata } from 'next';

export const metadata: Metadata = { ...founderMetadata };
export default FounderPage;
