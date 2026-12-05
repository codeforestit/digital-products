import { connectDB, disconnectDB } from "../config/db";
import { logger } from "../config/logger";
import { ProductModel } from "../modules/catalog/product.model";
import { LandingPageModel } from "../modules/catalog/landingPage.model";
import { CouponModel } from "../modules/coupons/coupon.model";

async function seedDemoCatalog(): Promise<void> {
  await connectDB();

  const singles = [
    {
      title: "Next.js SaaS Boilerplate Pro",
      titleBn: "নেক্সটজেএস সাস বয়লারপ্লেট প্রো",
      slug: "nextjs-saas-boilerplate-pro",
      description:
        "Production-ready Next.js 15 + TypeScript + Tailwind CSS SaaS starter with auth, billing, and admin dashboard.",
      descriptionBn:
        "অথেনটিকেশন, বিলিং এবং অ্যাডমিন ড্যাশবোর্ডসহ প্রোডাকশন-রেডি নেক্সটজেএস ১৫ সাস স্টার্টার।",
      productType: "single" as const,
      price: 2500,
      discountPrice: 1800,
      category: "templates",
      tags: ["nextjs", "saas", "typescript", "tailwind"],
      version: "2.1.0",
      demoUrl: "https://example.com/demo/saas-boilerplate",
      thumbnailUrl: "https://placehold.co/800x600/0f172a/10b981.png?text=Next.js+SaaS+Pro",
      thumbnailAlt: "Next.js SaaS Boilerplate Pro Preview",
      thumbnailAltBn: "নেক্সটজেএস সাস বয়লারপ্লেট প্রিভিউ",
      galleryUrls: [
        "https://placehold.co/1200x800/0f172a/10b981.png?text=Dashboard+View",
        "https://placehold.co/1200x800/1e293b/38bdf8.png?text=Billing+Module",
      ],
      faqs: [
        {
          question: "Does it include lifetime updates?",
          questionBn: "এতে কি আজীবন আপডেট পাওয়া যাবে?",
          answer: "Yes, all future minor and major updates are included.",
          answerBn: "হ্যাঁ, ভবিষ্যতের সকল আপডেট বিনামূল্যে পাওয়া যাবে।",
        },
      ],
      fileKey: "products/demo-nextjs-saas-pro.zip",
      fileSize: 15_400_000,
      isActive: true,
    },
    {
      title: "BD E-Commerce Figma UI Kit",
      titleBn: "বাংলাদেশ ই-কমার্স ফিগমা ইউআই কিট",
      slug: "bd-ecommerce-figma-ui-kit",
      description:
        "80+ responsive Figma screens tailored for Bangladeshi online stores with bKash/Nagad checkout flows.",
      descriptionBn:
        "বিকাশ/নগদ চেকআউট ফ্লোসহ বাংলাদেশের অনলাইন স্টোরের জন্য ৮০টিরও বেশি রেসপন্সিভ ফিগমা স্ক্রিন।",
      productType: "single" as const,
      price: 1200,
      discountPrice: null,
      category: "design-kits",
      tags: ["figma", "ui-kit", "ecommerce", "bd"],
      version: "1.4.0",
      demoUrl: "https://example.com/demo/figma-kit",
      thumbnailUrl: "https://placehold.co/800x600/1e1b4b/a78bfa.png?text=BD+Figma+UI+Kit",
      thumbnailAlt: "BD E-Commerce Figma UI Kit",
      thumbnailAltBn: "বাংলাদেশ ই-কমার্স ফিগমা ইউআই কিট",
      galleryUrls: [],
      faqs: [
        {
          question: "Is Auto Layout enabled?",
          questionBn: "অটো লেআউট কি ব্যবহার করা হয়েছে?",
          answer: "Yes, every component uses Figma Auto Layout and variables.",
          answerBn: "হ্যাঁ, প্রতিটি কম্পোনেন্টে অটো লেআউট ও ভেরিয়েবল ব্যবহার করা হয়েছে।",
        },
      ],
      fileKey: "products/demo-bd-figma-kit.zip",
      fileSize: 42_000_000,
      isActive: true,
    },
    {
      title: "Notion Business & Freelance OS",
      titleBn: "নোশন বিজনেস ও ফ্রিল্যান্স ওএস",
      slug: "notion-business-freelance-os",
      description:
        "All-in-one Notion workspace for Bangladeshi freelancers and agencies: CRM, invoicing in BDT, and project tracker.",
      descriptionBn:
        "ফ্রিল্যান্সার ও এজেন্সির জন্য সিআরএম, টাকায় ইনভয়েসিং এবং প্রজেক্ট ট্র্যাকারসহ সম্পূর্ণ নোশন ওয়ার্কস্পেস।",
      productType: "single" as const,
      price: 800,
      discountPrice: null,
      category: "productivity",
      tags: ["notion", "productivity", "freelance", "crm"],
      version: "1.2.0",
      demoUrl: null,
      thumbnailUrl: "https://placehold.co/800x600/064e3b/34d399.png?text=Notion+Business+OS",
      thumbnailAlt: "Notion Business & Freelance OS",
      thumbnailAltBn: "নোশন বিজনেস ও ফ্রিল্যান্স ওএস",
      galleryUrls: [],
      faqs: [],
      fileKey: "products/demo-notion-os.pdf",
      fileSize: 2_500_000,
      isActive: true,
    },
    {
      title: "AI Prompt Engineering Playbook (EN + BN)",
      titleBn: "এআই প্রম্পট ইঞ্জিনিয়ারিং প্লেবুক",
      slug: "ai-prompt-engineering-playbook",
      description:
        "300+ tested prompts for marketing, coding, and Facebook ad copywriting in both English and Bangla.",
      descriptionBn:
        "মার্কেটিং, কোডিং এবং ফেসবুক অ্যাড কপিরাইটিংয়ের জন্য ইংরেজি ও বাংলায় ৩০০টির বেশি পরীক্ষিত প্রম্পট।",
      productType: "single" as const,
      price: 500,
      discountPrice: 350,
      category: "ebooks",
      tags: ["ai", "prompts", "marketing", "ebook"],
      version: "1.0.0",
      demoUrl: null,
      thumbnailUrl: "https://placehold.co/800x600/31102f/f472b6.png?text=AI+Prompt+Playbook",
      thumbnailAlt: "AI Prompt Engineering Playbook",
      thumbnailAltBn: "এআই প্রম্পট ইঞ্জিনিয়ারিং প্লেবুক",
      galleryUrls: [],
      faqs: [],
      fileKey: "products/demo-ai-playbook.pdf",
      fileSize: 4_800_000,
      isActive: true,
    },
  ];

  const createdSingles: Array<{ _id: unknown; slug: string }> = [];

  for (const item of singles) {
    const doc = await ProductModel.findOneAndUpdate(
      { slug: item.slug },
      { $setOnInsert: item },
      { upsert: true, new: true }
    );
    createdSingles.push({ _id: doc._id, slug: doc.slug });
  }

  // Create a demo bundle combining the first two single products
  const bundleSlug = "ultimate-creator-mega-bundle";
  await ProductModel.findOneAndUpdate(
    { slug: bundleSlug },
    {
      $setOnInsert: {
        title: "Ultimate Creator Mega Bundle (SaaS + Figma)",
        titleBn: "আলটিমেট ক্রিয়েটর মেগা বান্ডেল",
        slug: bundleSlug,
        description:
          "Save big by grabbing both the Next.js SaaS Boilerplate Pro and the BD E-Commerce Figma UI Kit together.",
        descriptionBn:
          "একসাথে নেক্সটজেএস সাস বয়লারপ্লেট ও ফিগমা ইউআই কিট কিনুন বিশেষ বান্ডেল সাশ্রয়ে।",
        productType: "bundle",
        bundleProductIds: [createdSingles[0]!._id, createdSingles[1]!._id],
        crossSellProductIds: [createdSingles[2]!._id],
        price: 2900,
        discountPrice: 2200,
        category: "bundles",
        tags: ["bundle", "saas", "figma"],
        version: "1.0.0",
        thumbnailUrl: "https://placehold.co/800x600/022c22/fbbf24.png?text=Creator+Mega+Bundle",
        thumbnailAlt: "Ultimate Creator Mega Bundle",
        thumbnailAltBn: "আলটিমেট ক্রিয়েটর মেগা বান্ডেল",
        galleryUrls: [],
        faqs: [],
        fileKey: null,
        fileSize: null,
        isActive: true,
      },
    },
    { upsert: true, new: true }
  );

  // Create a demo non-stacking coupon
  await CouponModel.findOneAndUpdate(
    { code: "WELCOME20" },
    {
      $setOnInsert: {
        code: "WELCOME20",
        discountType: "percentage",
        discountValue: 20,
        maxDiscountAmount: 500,
        minOrderAmount: 500,
        applicableProductIds: [],
        applicableCategories: [],
        usageLimitTotal: 100,
        usageLimitPerUser: 2,
        usedCount: 0,
        startDate: new Date(Date.now() - 24 * 60 * 60 * 1000),
        expiresAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
        isActive: true,
      },
    },
    { upsert: true, new: true }
  );

  // Create a demo landing page
  await LandingPageModel.findOneAndUpdate(
    { slug: "saas-launch-offer" },
    {
      $setOnInsert: {
        title: "Launch Your SaaS in Days — Special BD Offer",
        titleBn: "কয়েক দিনেই আপনার সাস চালু করুন — বিশেষ অফার",
        slug: "saas-launch-offer",
        targetProductId: createdSingles[0]!._id,
        autoCouponCode: "WELCOME20",
        hideHeaderFooter: true,
        noIndex: false,
        isActive: true,
        sections: [
          {
            type: "hero",
            order: 0,
            isEnabled: true,
            content: {
              headline: "Build & Launch Your Next.js SaaS 10x Faster",
              headlineBn: "১০ গুণ দ্রুত আপনার নেক্সটজেএস সাস তৈরি ও লঞ্চ করুন",
              subheadline: "Includes auth, MongoDB models, bKash/Nagad checkout & admin panel.",
              ctaText: "Get Instant Access",
            },
          },
          {
            type: "benefits",
            order: 1,
            isEnabled: true,
            content: {
              items: [
                "Complete TypeScript monorepo",
                "bKash, Nagad & UddoktaPay ready",
                "Instant secure R2 downloads",
              ],
            },
          },
          {
            type: "express_checkout",
            order: 2,
            isEnabled: true,
            content: {
              heading: "Order Now with Instant Download",
              headingBn: "এখনই অর্ডার করুন ও ইনস্ট্যান্ট ডাউনলোড পান",
            },
          },
        ],
      },
    },
    { upsert: true, new: true }
  );

  logger.info("Demo catalog seeded successfully", {
    singles: singles.length,
    bundle: bundleSlug,
    coupon: "WELCOME20",
    landingPage: "saas-launch-offer",
  });

  await disconnectDB();
}

seedDemoCatalog()
  .then(() => process.exit(0))
  .catch((err) => {
    logger.error("Failed to seed demo catalog", {
      error: err instanceof Error ? err.message : String(err),
    });
    process.exit(1);
  });
