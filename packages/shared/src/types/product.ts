export const PRODUCT_TYPES = {
  SINGLE: "single",
  BUNDLE: "bundle",
} as const;

export type ProductType = (typeof PRODUCT_TYPES)[keyof typeof PRODUCT_TYPES];

export interface ProductFaqDTO {
  question: string;
  questionBn?: string;
  answer: string;
  answerBn?: string;
}

export interface ProductDTO {
  _id: string;
  title: string;
  titleBn?: string;
  slug: string;
  description: string;
  descriptionBn?: string;
  productType: ProductType;
  bundleProductIds?: string[];
  bundleProducts?: Partial<ProductDTO>[];
  crossSellProductIds?: string[];
  price: number;
  discountPrice?: number | null;
  category: string;
  tags: string[];
  version: string;
  demoUrl?: string | null;
  thumbnailUrl: string;
  thumbnailAlt?: string;
  thumbnailAltBn?: string;
  galleryUrls: string[];
  faqs: ProductFaqDTO[];
  metaTitle?: string;
  metaTitleBn?: string;
  metaDescription?: string;
  metaDescriptionBn?: string;
  ogImageUrl?: string;
  fileKey?: string;
  fileSize?: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}
