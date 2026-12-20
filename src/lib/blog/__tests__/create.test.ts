import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";

import { __testing } from "../create";
import type { DecisionResult } from "../decision";
import { wordCountGateStats, type BlogPostJson } from "../writing-rules";
import brandFixture from "../schemas/brand.example.chemist2u.json";
import postFixture from "../schemas/post.example.chemist2u.json";
import agpagesGroundingFixture from "./fixtures/agpages-grounding.json";

const require = createRequire(import.meta.url);
const { render, renderSemantic } = require("../template-pack/renderer.js") as {
  render: (params: {
    brand: Record<string, unknown>;
    post: BlogPostJson;
    stylesPath: string;
    templatePath: string;
  }) => string;
  renderSemantic: (params: {
    brand: Record<string, unknown>;
    post: BlogPostJson;
  }) => string;
};
const { validate } = require("../template-pack/validate.js") as {
  validate: (params: {
    brand: Record<string, unknown>;
    post: BlogPostJson;
  }) => Array<{
    file: string;
    errors: Array<{ instancePath?: string; message?: string; params?: unknown }>;
  }>;
};

const TENANT_ID = "11111111-1111-4111-8111-111111111111";
const CONVERSATION_ID = "22222222-2222-4222-8222-222222222222";
const KEYWORD = "pharmacists";
const CTA = {
  heading: "Book a pharmacy consult",
  body: "Talk to a registered pharmacist about medicine questions.",
  linkUrl: "https://chemist2u.com.au/consult/",
  linkLabel: "Book a consult",
};

type InsertedPost = {
  tenantId: string;
  threadId: string;
  title: string;
  slug: string;
  content: string;
  contentSemantic?: string | null;
  metadata: Record<string, unknown>;
  status: "draft" | "in_review" | "generation_failed" | "update_pending";
  persona: string | null;
  topic: string | null;
};

type SeoValidationLog = {
  action: "create" | "update";
  reason: string;
  metadata: Record<string, unknown>;
};

type MakeServiceOptions = {
  brandJson?: Record<string, unknown>;
  settings?: Record<string, unknown>;
  tenant?: {
    name?: string;
    slug?: string;
    domain?: string;
  };
  messages?: Array<{ role: string; content: string; createdAt: Date }>;
  heroImages?: Parameters<typeof __testing.buildCreateService>[0]["heroImages"];
};

function decision(): DecisionResult {
  return {
    action: "create",
    reason: "Low similarity.",
    similar_posts: [],
    primary_keyword: KEYWORD,
    intent: "educational",
  };
}

function proseWords(count: number, prefix: string): string {
  const words = [
    "pharmacists",
    "explain",
    "medicine",
    "timing",
    "safety",
    "questions",
    "patient",
    "notes",
    "review",
    "routine",
    "dose",
    "side",
    "effects",
    "clear",
    "records",
    "family",
    "support",
    "practical",
    "advice",
    "follow",
    "up",
  ];

  return Array.from(
    { length: count },
    (_value, index) => `${prefix}${index}-${words[index % words.length]}`
  ).join(" ");
}

function richParagraphs(sectionIndex: number) {
  return [0, 1, 2].map((paragraphIndex) => ({
    type: "p" as const,
    text: proseWords(45, `s${sectionIndex}p${paragraphIndex}`),
  }));
}

function paragraphBlocks(counts: number[], prefix: string) {
  return counts.map((count, index) => ({
    type: "p" as const,
    text: proseWords(count, `${prefix}p${index}`),
  }));
}

function fourSectionPostWithTotalWordCount(totalWordCount: number): BlogPostJson {
  const post = validPost();
  const introWordCount = wordCountGateStats(post).introWordCount;
  const paragraphWords = totalWordCount - introWordCount;
  const sectionCount = 4;
  const baseSectionWords = Math.floor(paragraphWords / sectionCount);
  let sectionRemainder = paragraphWords % sectionCount;

  post.sections = post.sections.slice(0, sectionCount).map((section, sectionIndex) => {
    const sectionWords = baseSectionWords + (sectionRemainder-- > 0 ? 1 : 0);
    const baseParagraphWords = Math.floor(sectionWords / 3);
    let paragraphRemainder = sectionWords % 3;

    return {
      ...section,
      blocks: paragraphBlocks(
        Array.from(
          { length: 3 },
          () => baseParagraphWords + (paragraphRemainder-- > 0 ? 1 : 0)
        ),
        `target${sectionIndex}`
      ),
    };
  });

  return post;
}

function validPost(overrides: Partial<BlogPostJson> = {}): BlogPostJson {
  const post = structuredClone(postFixture) as BlogPostJson;
  const postRecord = post as unknown as Record<string, unknown>;

  post.meta.reviewer = null as unknown as string | undefined;
  post.seo = {
    metaTitle: "How pharmacists support ongoing care across Australia",
    metaDescription:
      "Learn how pharmacists support ongoing care, medicine reviews, side effect checks and practical health questions, with clear advice on when to contact a GP.",
    canonicalUrl: null as unknown as string,
    ogImage: null as unknown as string,
    authoredAt: null as unknown as string,
    modifiedAt: null as unknown as string,
    authorName: null as unknown as string,
    keywords: [KEYWORD, "medicine reviews"],
  };
  post.related = post.related?.map((related) => ({
    ...related,
    thumbUrl: related.thumbUrl ?? (null as unknown as string),
    category: related.category ?? (null as unknown as string),
  }));
  post.title = "How pharmacists support ongoing care";
  post.intro =
    "Pharmacists help with ongoing care by answering medicine questions, checking interactions, explaining side effects, and helping people understand when a GP should be involved.";
  post.sections = post.sections.map((section, index) => ({
    ...section,
    blocks: richParagraphs(index),
  }));
  post.sections[0].heading = "How pharmacists support ongoing care";
  post.sections[post.sections.length - 1].blocks.push({
    type: "cta",
    heading: "Wrong heading",
    body: "Wrong body",
    linkUrl: "https://wrong.example/path",
    linkLabel: "Wrong label",
  });

  postRecord.stats ??= null;
  postRecord.related ??= null;

  return {
    ...post,
    ...overrides,
  };
}

function ratesDecision(): DecisionResult {
  return {
    action: "create",
    reason: "Rates topic.",
    similar_posts: [],
    primary_keyword: "AgPages contractor rates",
    intent: "commercial",
  };
}

function validRatesPost(overrides: Partial<BlogPostJson> = {}): BlogPostJson {
  const post = validPost({
    title: "AgPages contractor rates guide",
    dek: "Understand AgPages contractor rates, quote drivers, job brief details, and how to request a quote when verified rate data is not available.",
    intro:
      "AgPages contractor rates can vary by service type, machinery, location, timing, job complexity, and the details supplied in the initial brief.",
    seo: {
      metaTitle: "AgPages contractor rates guide for Australian jobs",
      metaDescription:
        "Understand AgPages contractor rates, quote drivers, job brief details, and how to request a quote when verified rate data is not available.",
      canonicalUrl: null as unknown as string,
      ogImage: null as unknown as string,
      authoredAt: null as unknown as string,
      modifiedAt: null as unknown as string,
      authorName: null as unknown as string,
      keywords: ["AgPages contractor rates", "contractor quotes"],
    },
  });

  post.sections[0].heading = "AgPages contractor rates at a glance";
  post.sections[0].blocks.unshift({
    type: "quickAnswer",
    heading: "Quick answer",
    body:
      "Use AgPages contractor rates as a starting point for scoping. Verified ranges are not available in this source, so request a quote against the job details.",
  });
  post.sections[1].heading = "Quote drivers for AgPages contractor rates";
  post.sections[1].blocks.push({
    type: "ul",
    items: [
      "Service type and machinery required.",
      "Location, travel time, and site access.",
      "Timing, urgency, and weather constraints.",
    ],
  });
  post.sections[2].blocks.push({
    type: "noRateDataFallback",
    text:
      "We do not yet have verified rate data for this service. Use the CTA to request a quote for the exact job scope.",
  });
  post.sections[3].blocks.push({
    type: "checklist",
    items: [
      "Describe the job, location, timing, and access constraints.",
      "Share area, equipment needs, and safety requirements.",
      "Ask what is included, excluded, and charged separately.",
    ],
  });
  post.faqs = [
    {
      q: "Do AgPages contractor rates include verified ranges?",
      a: "This source does not include verified rate ranges, so the safest next step is to request a quote against the actual job scope.",
    },
    {
      q: "What changes a contractor quote?",
      a: "Quotes can change with service type, machinery, travel, timing, site access, and whether extra preparation is required.",
    },
    {
      q: "What should I include in a job brief?",
      a: "Include the location, area, timing, work type, machinery needs, site constraints, and any safety or access details.",
    },
  ];

  return {
    ...post,
    ...overrides,
  };
}

function validBrand(): Record<string, unknown> {
  const brand = structuredClone(brandFixture) as Record<string, unknown>;
  const fonts = brand.fonts as Record<string, unknown>;
  const logo = brand.logo as Record<string, unknown>;
  const site = brand.site as Record<string, unknown>;
  const cta = brand.cta as Record<string, unknown> | undefined;
  const footer = brand.footer as Record<string, unknown> | undefined;

  fonts.headings ??= null;
  fonts.googleUrl ??= null;
  logo.height ??= null;
  site.hubLabel ??= null;
  site.loginUrl ??= null;
  site.orderUrl ??= null;
  site.orderLabel ??= null;

  if (cta) {
    cta.heading ??= null;
    cta.body ??= null;
    cta.linkUrl ??= null;
    cta.linkLabel ??= null;
  } else {
    brand.cta = null;
  }

  if (footer) {
    footer.wordmark ??= null;
    footer.tagline ??= null;
    footer.columns ??= null;
    footer.copyright ??= null;
    footer.legalLinks ??= null;
  } else {
    brand.footer = null;
  }

  return brand;
}

function makeService(responses: unknown[], options: MakeServiceOptions = {}) {
  const inserts: InsertedPost[] = [];
  const seoValidationLogs: SeoValidationLog[] = [];
  const prompts: string[] = [];
  const existingSlugs = new Set<string>();
  const brandJson = options.brandJson ?? validBrand();
  const settings = options.settings ?? {
    brandJson,
    blog: { cta: CTA, bannedTerms: ["journey", "robust"] },
  };
  const tenant = {
    name: options.tenant?.name ?? "Chemist2U",
    slug: options.tenant?.slug ?? "chemist2u",
    domain: options.tenant?.domain ?? "chemist2u.com.au",
  };
  const messages = options.messages ?? [
    {
      role: "user",
      content:
        "Can pharmacists help with medicine side effects and ongoing medication questions?",
      createdAt: new Date("2026-07-31T00:00:00.000Z"),
    },
    {
      role: "assistant",
      content:
        "Yes. We discussed medicine reviews, interactions, side effects, and when to see a GP.",
      createdAt: new Date("2026-07-31T00:01:00.000Z"),
    },
  ];

  const service = __testing.buildCreateService({
    store: {
      async loadConversation(conversationId) {
        assert.equal(conversationId, CONVERSATION_ID);
        return {
          conversation: { id: CONVERSATION_ID, tenantId: TENANT_ID },
          tenant: {
            id: TENANT_ID,
            name: tenant.name,
            slug: tenant.slug,
            domain: tenant.domain,
            settings,
          },
          messages,
        };
      },
      async slugExists(_tenantId, slug) {
        return existingSlugs.has(slug);
      },
      async insertBlogPost(values) {
        inserts.push(values);
        existingSlugs.add(values.slug);
        return { id: `post-${inserts.length}` };
      },
      async insertSeoValidationLog(input) {
        seoValidationLogs.push(input);
        return { id: `seo-log-${seoValidationLogs.length}` };
      },
    },
    ai: {
      async generatePost(params) {
        prompts.push(params.userPrompt);
        const next = responses.shift();
        if (!next) throw new Error("mock response queue exhausted");
        return JSON.stringify(next);
      },
    },
    validate: (params) => validate(params).filter((result) => result.file !== "brand"),
    render: ({ brand, post }) =>
      render({
        brand,
        post,
        stylesPath: path.join(process.cwd(), "src/lib/blog/template-pack/_tokenised.css"),
        templatePath: path.join(process.cwd(), "src/lib/blog/template-pack/template.html"),
      }),
    renderSemantic,
    sleep: async () => {},
    heroImages: options.heroImages,
  });

  return { service, inserts, prompts, seoValidationLogs };
}

test("buildSystemPrompt injects keyword, banned terms, and section contract", async () => {
  const brief = __testing.buildBrief(CONVERSATION_ID, decision(), {
    tenant: {
      id: TENANT_ID,
      name: "Chemist2U",
      slug: "chemist2u",
      domain: "chemist2u.com.au",
      settings: {
        brandJson: validBrand(),
        blog: { cta: CTA, bannedTerms: ["journey", "robust"] },
      },
    },
    messages: [],
  });

  const prompt = __testing.buildSystemPrompt(brief);

  assert.match(
    prompt,
    /`post\.sections` array MUST contain between 4 and 10 items \(inclusive\)/
  );
  assert.match(prompt, /Fewer than 4 or more than 10 will be REJECTED/);
  assert.match(prompt, /Aim for 5-7 sections/);
  assert.match(prompt, /Each section MUST contain at least 3 paragraph blocks/);
  assert.match(prompt, /Each paragraph block should be 80-150 words/);
  assert.match(prompt, /total article body MUST land between 800 and 1,500 words/);
  assert.match(prompt, /across all sections plus the intro paragraph/);
  assert.doesNotMatch(prompt, /Aim high/);
  assert.match(prompt, /Support long-form content with concrete examples/);
  assert.match(prompt, /primary keyword "pharmacists" MUST appear/);
  assert.match(prompt, /`post\.title`/);
  assert.match(prompt, /At least ONE H2 section heading/);
  assert.match(prompt, /first 100 words of `post\.intro`/);
  assert.match(prompt, /`post\.seo\.metaTitle`/);
  assert.match(prompt, /`post\.seo\.metaDescription`/);
  assert.match(prompt, /50-60 character search title/);
  assert.match(prompt, /140-160 character search description/);
  assert.match(prompt, /BANNED TERMS: \[/);
  assert.match(prompt, /\bjourney\b/);
  assert.match(prompt, /\brobust\b/);
  assert.match(prompt, /`heading` string and a `blocks` array/);
  assert.match(prompt, /NEVER use the tenant logo URL as the hero image/);
  assert.match(prompt, /omit `hero\.url` entirely/);
  assert.match(prompt, /gradient placeholder/);
});

test("buildSystemPrompt includes rates content module instructions", async () => {
  const brief = __testing.buildBrief(CONVERSATION_ID, ratesDecision(), {
    tenant: {
      id: TENANT_ID,
      name: "AgPages",
      slug: "agpages",
      domain: "agpages.com.au",
      settings: {
        brandJson: validBrand(),
        blog: { cta: CTA, bannedTerms: ["journey", "robust"] },
      },
    },
    messages: [],
  });

  const prompt = __testing.buildSystemPrompt(brief);

  assert.equal(brief.editorial.topicType, "rates");
  assert.deepEqual(brief.editorial.requiredModuleContract, {
    quickAnswer: true,
    rateTableOrFallback: true,
    quoteDrivers: true,
    checklist: true,
    cta: true,
    faq: true,
    internalLinks: true,
  });
  assert.match(prompt, /Required content modules/);
  assert.match(prompt, /type": "quickAnswer"/);
  assert.match(prompt, /noRateDataFallback/);
  assert.match(prompt, /do not invent ranges/i);
});

test("createArticle renders HTML and persists full post metadata", async () => {
  const { service, inserts, seoValidationLogs } = makeService([validPost()]);

  const id = await service.createArticle(CONVERSATION_ID, decision());

  assert.equal(id, "post-1");
  assert.equal(inserts.length, 1);
  assert.equal(inserts[0].status, "draft");
  assert.equal(inserts[0].title, "How pharmacists support ongoing care");
  assert.equal(inserts[0].slug, "how-pharmacists-support-ongoing-care");
  assert.match(inserts[0].content, /<html/);
  assert.match(
    inserts[0].content,
    /<title>How pharmacists support ongoing care across Australia/
  );
  assert.match(inserts[0].content, /<meta name="description"/);
  assert.match(inserts[0].contentSemantic ?? "", /<script type="application\/ld\+json">/);
  assert.doesNotMatch(inserts[0].contentSemantic ?? "", /class=|gh-blog-|<style\b/i);
  assert.equal((inserts[0].metadata as BlogPostJson).title, inserts[0].title);
  assert.equal(
    (inserts[0].metadata.stats as Record<string, unknown>).wordCount,
    969,
  );
  assert.equal(inserts[0].persona, KEYWORD);
  assert.equal(inserts[0].topic, "educational");
  assert.equal(seoValidationLogs.length, 1);
  assert.equal(seoValidationLogs[0].metadata.phase, "seo_validation");
  assert.equal(seoValidationLogs[0].metadata.ok, true);
});

test("AgPages rates fixture repairs thin prose into required modules with no-data fallback", async () => {
  const genericRatesPost = validRatesPost({
    sections: validRatesPost().sections.map((section) => ({
      ...section,
      blocks: section.blocks.filter(
        (block) =>
          block.type === "p" ||
          block.type === "cta"
      ),
    })),
  });
  const repairedRatesPost = validRatesPost();
  const { service, inserts, prompts, seoValidationLogs } = makeService([
    genericRatesPost,
    repairedRatesPost,
  ]);

  await service.createArticle(CONVERSATION_ID, ratesDecision());

  assert.equal(inserts[0].status, "draft");
  assert.equal(prompts.length, 2);
  assert.match(prompts[1], /missing required content module/i);
  assert.equal(seoValidationLogs[0].metadata.phase, "repair_loop");
  assert.equal(
    (
      (seoValidationLogs[0].metadata.operations as Array<Record<string, unknown>>)[0]
    ).action,
    "repair_required_content_modules",
  );

  const metadata = inserts[0].metadata as BlogPostJson & {
    topicType?: string;
    requiredModuleContract?: Record<string, boolean>;
  };
  assert.equal(metadata.topicType, "rates");
  assert.equal(metadata.requiredModuleContract?.rateTableOrFallback, true);
  assert.ok(
    metadata.sections
      .flatMap((section) => section.blocks)
      .some((block) => block.type === "noRateDataFallback")
  );
  assert.match(inserts[0].contentSemantic ?? "", /data-fallback="no-rate-data"/);
  assert.match(inserts[0].contentSemantic ?? "", /<aside class="quick-answer">/);
  assert.match(inserts[0].contentSemantic ?? "", /<ul class="checklist">/);
  assert.match(inserts[0].contentSemantic ?? "", /Book a consult/);
  assert.match(inserts[0].contentSemantic ?? "", /<h2>FAQ<\/h2>/);
  assert.doesNotMatch(inserts[0].contentSemantic ?? "", /\$[0-9]/);
});

test("AgPages contractor rates hallucinations are repaired before save", async () => {
  const hallucinatedRatesPost = validRatesPost();
  hallucinatedRatesPost.sections[0].blocks.unshift(
    ...agpagesGroundingFixture.unsupportedSentences.map((text) => ({
      type: "p" as const,
      text,
    })),
  );
  const repairedRatesPost = validRatesPost({
    intro: agpagesGroundingFixture.repairedSentences.join(" "),
  });
  const { service, inserts, prompts, seoValidationLogs } = makeService(
    [hallucinatedRatesPost, repairedRatesPost],
    {
      tenant: {
        name: "AgPages",
        slug: "agpages",
        domain: "agpages.com.au",
      },
      settings: {
        brandJson: validBrand(),
        blog: { cta: CTA, bannedTerms: ["journey", "robust"] },
      },
      messages: agpagesGroundingFixture.sourceMessages.map((message, index) => ({
        role: message.role ?? "user",
        content: message.content ?? "",
        createdAt: new Date(`2026-07-31T00:0${index}:00.000Z`),
      })),
    },
  );

  await service.createArticle(CONVERSATION_ID, ratesDecision());

  assert.equal(inserts[0].status, "draft");
  assert.equal(prompts.length, 2);
  assert.match(prompts[1], /Unsupported tenant product claim/i);
  assert.equal(seoValidationLogs[0].metadata.phase, "repair_loop");
  assert.equal(
    (
      (seoValidationLogs[0].metadata.operations as Array<Record<string, unknown>>)[0]
    ).action,
    "repair_unsupported_grounding_claims",
  );
  assert.equal((inserts[0].metadata.grounding as Record<string, unknown>).ok, true);
  assert.doesNotMatch(
    [
      inserts[0].contentSemantic,
      (inserts[0].metadata as BlogPostJson).title,
      (inserts[0].metadata as BlogPostJson).dek,
      (inserts[0].metadata as BlogPostJson).intro,
      JSON.stringify((inserts[0].metadata as BlogPostJson).sections),
      JSON.stringify((inserts[0].metadata as BlogPostJson).faqs),
    ].join("\n"),
    /verified customer reviews|star ratings|forums|discussion boards|webinars|training sessions|Secure payments|escrow|digital contracts/i,
  );
});

test("createArticle preserves a valid HTTPS hero URL from the generated post", async () => {
  const heroUrl = "https://cdn.example.com/generated-hero.jpg";
  const { service, inserts } = makeService([
    validPost({ hero: { url: heroUrl, alt: "A pharmacist reviewing medicine notes" } }),
  ]);

  await service.createArticle(CONVERSATION_ID, decision());

  assert.equal((inserts[0].metadata as BlogPostJson).hero.url, heroUrl);
  assert.match(inserts[0].content, new RegExp(heroUrl));
});

test("createArticle generates and persists an AI hero after first save", async () => {
  const persisted: Array<Record<string, unknown>> = [];
  const { service } = makeService([validPost()], {
    heroImages: {
      async generate({ postId, metadata }) {
        assert.equal(postId, "post-1");
        assert.equal(typeof (metadata as BlogPostJson).hero.url, "string");
        return {
          ok: true,
          url: "https://cdn.example.com/tenant/blog/post-1-hero-1.jpg",
          path: `${TENANT_ID}/blog/post-1-hero-1.jpg`,
          prompt: "editorial hero prompt",
          generationNumber: 1,
          usage: {
            month: "2026-09",
            spendCents: 4,
            imageCount: 1,
            capCents: 1000,
          },
        };
      },
      async persist({ metadata, content }) {
        persisted.push({ metadata, content });
      },
    },
  });

  await service.createArticle(CONVERSATION_ID, decision());

  assert.equal(persisted.length, 1);
  assert.equal(
    ((persisted[0].metadata as Record<string, unknown>).hero as Record<string, unknown>).url,
    "https://cdn.example.com/tenant/blog/post-1-hero-1.jpg",
  );
  assert.match(
    persisted[0].content as string,
    /https:\/\/cdn\.example\.com\/tenant\/blog\/post-1-hero-1\.jpg/,
  );
});

test("normalisePostHero rejects exact brand logo hero URL and logs the reason", () => {
  const brandJson = validBrand();
  const logo = brandJson.logo as Record<string, unknown>;
  logo.url = "https://assets.example.com/logo.png";
  const brief = __testing.buildBrief(CONVERSATION_ID, decision(), {
    tenant: {
      id: TENANT_ID,
      name: "Chemist2U",
      slug: "chemist2u",
      domain: "chemist2u.com.au",
      settings: {
        brandJson,
        blog: { cta: CTA, bannedTerms: ["journey", "robust"] },
      },
    },
    messages: [],
  });
  const warnings: unknown[][] = [];
  const originalWarn = console.warn;
  console.warn = (...args: unknown[]) => {
    warnings.push(args);
  };

  try {
    const post = __testing.normalisePostHero(
      validPost({ hero: { url: "https://assets.example.com/logo.png", alt: "Logo" } }),
      brief
    );

    assert.equal(
      post.hero.url,
      "https://convoapp.com.au/hero-placeholders/gradient-orange.jpg"
    );
    assert.equal(
      (warnings[0]?.[1] as Record<string, unknown>)?.reason,
      "matched_brand_logo_url"
    );
  } finally {
    console.warn = originalWarn;
  }
});

test("normalisePostHero rejects brand logo hero URL with trailing slash", () => {
  const brandJson = validBrand();
  const logo = brandJson.logo as Record<string, unknown>;
  logo.url = "https://assets.example.com/logo.png";
  const brief = __testing.buildBrief(CONVERSATION_ID, decision(), {
    tenant: {
      id: TENANT_ID,
      name: "Chemist2U",
      slug: "chemist2u",
      domain: "chemist2u.com.au",
      settings: {
        brandJson,
        blog: { cta: CTA, bannedTerms: ["journey", "robust"] },
      },
    },
    messages: [],
  });

  const post = __testing.normalisePostHero(
    validPost({ hero: { url: "https://assets.example.com/logo.png/", alt: "Logo" } }),
    brief
  );

  assert.equal(
    post.hero.url,
    "https://convoapp.com.au/hero-placeholders/gradient-orange.jpg"
  );
});

test("normalisePostHero rejects brand logo hero URL with different host casing", () => {
  const brandJson = validBrand();
  const logo = brandJson.logo as Record<string, unknown>;
  logo.url = "https://assets.example.com/logo.png";
  const brief = __testing.buildBrief(CONVERSATION_ID, decision(), {
    tenant: {
      id: TENANT_ID,
      name: "Chemist2U",
      slug: "chemist2u",
      domain: "chemist2u.com.au",
      settings: {
        brandJson,
        blog: { cta: CTA, bannedTerms: ["journey", "robust"] },
      },
    },
    messages: [],
  });

  const post = __testing.normalisePostHero(
    validPost({ hero: { url: "https://ASSETS.EXAMPLE.COM/logo.png", alt: "Logo" } }),
    brief
  );

  assert.equal(
    post.hero.url,
    "https://convoapp.com.au/hero-placeholders/gradient-orange.jpg"
  );
});

test("normalisePostHero rejects brand logo hero URL with query string and fragment", () => {
  const brandJson = validBrand();
  const logo = brandJson.logo as Record<string, unknown>;
  logo.url = "https://assets.example.com/logo.png?width=400#brand";
  const brief = __testing.buildBrief(CONVERSATION_ID, decision(), {
    tenant: {
      id: TENANT_ID,
      name: "Chemist2U",
      slug: "chemist2u",
      domain: "chemist2u.com.au",
      settings: {
        brandJson,
        blog: { cta: CTA, bannedTerms: ["journey", "robust"] },
      },
    },
    messages: [],
  });

  const post = __testing.normalisePostHero(
    validPost({ hero: { url: "https://assets.example.com/logo.png", alt: "Logo" } }),
    brief
  );

  assert.equal(
    post.hero.url,
    "https://convoapp.com.au/hero-placeholders/gradient-orange.jpg"
  );
});

test("normalisePostHero preserves a distinct HTTPS hero URL", () => {
  const brandJson = validBrand();
  const logo = brandJson.logo as Record<string, unknown>;
  logo.url = "https://assets.example.com/logo.png";
  const brief = __testing.buildBrief(CONVERSATION_ID, decision(), {
    tenant: {
      id: TENANT_ID,
      name: "Chemist2U",
      slug: "chemist2u",
      domain: "chemist2u.com.au",
      settings: {
        brandJson,
        blog: { cta: CTA, bannedTerms: ["journey", "robust"] },
      },
    },
    messages: [],
  });
  const heroUrl = "https://assets.example.com/articles/pharmacy-care.jpg";

  const post = __testing.normalisePostHero(
    validPost({ hero: { url: heroUrl, alt: "Pharmacy care" } }),
    brief
  );

  assert.equal(post.hero.url, heroUrl);
});

test("createArticle uses configured hero placeholder when generated hero URL is missing", async () => {
  const configuredHeroUrl = "https://cdn.example.com/tenant-placeholder.jpg";
  const brandJson = validBrand();
  const logo = brandJson.logo as Record<string, unknown>;
  logo.url = "https://chemist2u.com.au/assets/og-image.jpg";

  const { service, inserts } = makeService(
    [validPost({ hero: { url: "", alt: "A pharmacy counter" } })],
    {
      brandJson,
      settings: {
        brandJson: {
          ...brandJson,
          heroPlaceholder: { url: configuredHeroUrl },
        },
        blog: { cta: CTA, bannedTerms: ["journey", "robust"] },
      },
    }
  );

  await service.createArticle(CONVERSATION_ID, decision());

  const metadata = inserts[0].metadata as BlogPostJson;
  assert.equal(metadata.hero.url, configuredHeroUrl);
  assert.notEqual(metadata.hero.url, logo.url);
  assert.match(inserts[0].content, new RegExp(configuredHeroUrl));
});

test("createArticle uses brand-colour gradient placeholder instead of logo fallback", async () => {
  const brandJson = validBrand();
  const colors = brandJson.colors as Record<string, unknown>;
  const logo = brandJson.logo as Record<string, unknown>;
  colors.primary = "#2e7d32";
  logo.url = "https://chemist2u.com.au/assets/og-image.jpg";

  const { service, inserts } = makeService([
    validPost({ hero: { url: "http://example.com/not-https.jpg", alt: "" } }),
  ], { brandJson });

  await service.createArticle(CONVERSATION_ID, decision());

  const metadata = inserts[0].metadata as BlogPostJson;
  assert.equal(
    metadata.hero.url,
    "https://convoapp.com.au/hero-placeholders/gradient-green.jpg"
  );
  assert.equal(metadata.hero.alt, "How pharmacists support ongoing care");
  assert.notEqual(metadata.hero.url, logo.url);
  assert.match(inserts[0].content, /hero-placeholders\/gradient-green\.jpg/);
});

test("schema validation applies safe deterministic defaults", async () => {
  const invalid = validPost({ toc: ["Only one item"] });
  const { service, inserts, prompts, seoValidationLogs } = makeService([invalid]);

  await service.createArticle(CONVERSATION_ID, decision());

  assert.equal(inserts[0].status, "draft");
  assert.equal(prompts.length, 1);
  assert.deepEqual((inserts[0].metadata as BlogPostJson).toc.length, 3);
  assert.equal(seoValidationLogs[0].metadata.phase, "repair_loop");
});

test("banned words are cleaned up deterministically before final save", async () => {
  const bad = validPost({
    intro:
      "Pharmacists delve into ongoing care by answering medicine questions and helping people understand side effects.",
  });
  const { service, inserts, prompts, seoValidationLogs } = makeService([bad]);

  await service.createArticle(CONVERSATION_ID, decision());

  assert.equal(inserts[0].status, "draft");
  assert.equal(prompts.length, 1);
  assert.doesNotMatch((inserts[0].metadata as BlogPostJson).intro, /\bdelve\b/i);
  assert.equal(seoValidationLogs[0].metadata.phase, "repair_loop");
  assert.deepEqual(
    (
      (seoValidationLogs[0].metadata.operations as Array<Record<string, unknown>>)[0]
    ).action,
    "replace_banned_terms"
  );
});

test("repeated H2 keyword miss is repaired instead of failing", async () => {
  const bad = validPost({
    sections: validPost().sections.map((section, index) => ({
      ...section,
      heading: `Ongoing medicine support ${index + 1}`,
    })),
  });
  const { service, inserts, prompts } = makeService([bad]);

  await service.createArticle(CONVERSATION_ID, decision());

  assert.equal(inserts[0].status, "draft");
  assert.equal(prompts.length, 1);
  assert.match((inserts[0].metadata as BlogPostJson).sections[0].heading, /pharmacists/i);
});

test("mungbeans-shaped keyword miss is repaired and passes the full contract", async () => {
  const mungbeansDecision: DecisionResult = {
    ...decision(),
    primary_keyword: "grow mungbeans",
    intent: "how to grow mungbeans",
  };
  const bad = validPost({
    title: "How to plan a small crop",
    intro:
      "Practical crop planning starts with a clear site, clean notes, and a sensible schedule for each stage.",
    seo: {
      ...validPost().seo,
      metaTitle: "How to plan a small crop in Australia",
      metaDescription:
        "Use practical crop planning steps to prepare a site, check timing, and keep notes clear before each growing stage.",
      keywords: ["crop planning"],
    },
    sections: validPost().sections.map((section, index) => ({
      ...section,
      heading: index === 0 ? "Plan the growing area" : section.heading,
    })),
  });
  const { service, inserts, prompts } = makeService([bad]);

  await service.createArticle(CONVERSATION_ID, mungbeansDecision);

  assert.equal(inserts[0].status, "draft");
  assert.equal(prompts.length, 1);
  const metadata = inserts[0].metadata as BlogPostJson;
  const postForValidation = {
    slug: metadata.slug,
    category: metadata.category,
    title: metadata.title,
    dek: metadata.dek,
    meta: metadata.meta,
    seo: metadata.seo,
    hero: metadata.hero,
    stats: null as unknown as BlogPostJson["stats"],
    toc: metadata.toc,
    intro: metadata.intro,
    sections: metadata.sections,
    faqs: metadata.faqs,
    related: metadata.related,
  } satisfies BlogPostJson;
  assert.equal(
    __testing.validateCandidate(postForValidation, __testing.buildBrief(CONVERSATION_ID, mungbeansDecision, {
      tenant: {
        id: TENANT_ID,
        name: "Chemist2U",
        slug: "chemist2u",
        domain: "chemist2u.com.au",
        settings: {
          brandJson: validBrand(),
          blog: { cta: CTA, bannedTerms: ["journey", "robust"] },
        },
      },
      messages: [],
    }), validate).post.slug,
    "how-plan-small-crop-grow-mungbeans"
  );
});

test("em dashes are stripped from rendered content and metadata", async () => {
  const withDash = validPost({
    dek: "A guide to pharmacists — and the care they support.",
  });
  const { service, inserts } = makeService([withDash]);

  await service.createArticle(CONVERSATION_ID, decision());

  assert.doesNotMatch(inserts[0].content, /[—–]/);
  assert.doesNotMatch((inserts[0].metadata as BlogPostJson).dek, /[—–]/);
});

test("primary keyword placement failure is repaired in-place", async () => {
  const bad = validPost({ title: "Ongoing medicine support in Australia" });
  const { service, inserts, prompts } = makeService([bad]);

  await service.createArticle(CONVERSATION_ID, decision());

  assert.equal(inserts[0].status, "draft");
  assert.equal(prompts.length, 1);
  assert.match(inserts[0].title, /pharmacists/i);
});

test("700-word candidate repairs to target minimum before acceptance", async () => {
  const bad = fourSectionPostWithTotalWordCount(700);
  const repairedSection = {
    ...bad.sections[0],
    blocks: paragraphBlocks([90, 90, 90], "expanded-total"),
  };
  const { service, inserts, prompts, seoValidationLogs } = makeService([bad, repairedSection]);

  await service.createArticle(CONVERSATION_ID, decision());

  assert.equal(inserts[0].status, "draft");
  assert.equal(prompts.length, 2);
  assert.match(prompts[1], /Repair only this section/);
  const metadata = inserts[0].metadata as BlogPostJson & {
    stats?: { wordCount?: number };
  };
  assert.ok((metadata.stats?.wordCount ?? 0) >= 800);
  assert.equal(seoValidationLogs[0].metadata.phase, "quality_gate_word_count");
  assert.equal(seoValidationLogs[1].metadata.phase, "repair_loop");
  assert.equal(seoValidationLogs.at(-1)?.metadata.phase, "seo_validation");
});

test("short section word count repairs only the affected section", async () => {
  const bad = validPost({
    sections: validPost().sections.map((section, index) =>
      index === 0
        ? {
            ...section,
            blocks: paragraphBlocks([25, 25, 25], "short-section"),
          }
        : section
    ),
  });
  const repairedSection = {
    heading: bad.sections[0].heading,
    blocks: richParagraphs(99),
  };
  const { service, inserts, prompts, seoValidationLogs } = makeService([bad, repairedSection]);

  await service.createArticle(CONVERSATION_ID, decision());

  assert.equal(inserts[0].status, "draft");
  assert.equal(prompts.length, 2);
  assert.match(prompts[1], /Repair only this section/);
  assert.match(prompts[1], /"targetSectionParagraphWords": 100/);
  assert.doesNotMatch(prompts[1], /Rewrite the full post\.json/);
  assert.equal(seoValidationLogs[0].metadata.phase, "quality_gate_word_count");
  assert.equal(seoValidationLogs.at(-1)?.metadata.phase, "seo_validation");
});

test("CTA blocks are overridden from tenant config", async () => {
  const { service, inserts } = makeService([validPost()]);

  await service.createArticle(CONVERSATION_ID, decision());

  const metadata = inserts[0].metadata as BlogPostJson;
  const ctaBlock = metadata.sections
    .flatMap((section) => section.blocks)
    .find((block) => block.type === "cta");

  assert.ok(ctaBlock);
  assert.equal(ctaBlock.linkUrl, CTA.linkUrl);
  assert.equal(ctaBlock.linkLabel, CTA.linkLabel);
  assert.match(inserts[0].content, /https:\/\/chemist2u\.com\.au\/consult\//);
  assert.match(inserts[0].content, /Book a consult/);
});

test("Australian English violations are normalised before final save", async () => {
  const bad = validPost({
    intro:
      "Pharmacists help with ongoing care by answering medicine questions, checking color labels, and explaining side effects.",
  });
  const { service, inserts, prompts } = makeService([bad]);

  await service.createArticle(CONVERSATION_ID, decision());

  assert.equal(inserts[0].status, "draft");
  assert.equal(prompts.length, 1);
  assert.match((inserts[0].metadata as BlogPostJson).intro, /colour labels/);
});

test("removed hero renders no image in HTML, semantic HTML, or structured data", () => {
  const brand = validBrand();
  const withHero: BlogPostJson = {
    ...validPost(),
    hero: { url: "https://cdn.example.com/hero.jpg", alt: "A pharmacist at a counter" },
  };
  const removed: BlogPostJson = {
    ...withHero,
    hero: { url: "", alt: withHero.hero.alt },
    seo: { ...withHero.seo, ogImage: null as unknown as string },
  };
  const postErrors = (post: BlogPostJson) =>
    validate({ brand, post }).filter((result) => result.file !== "brand");
  const renderFull = (post: BlogPostJson) =>
    render({
      brand,
      post,
      stylesPath: path.join(process.cwd(), "src/lib/blog/template-pack/_tokenised.css"),
      templatePath: path.join(process.cwd(), "src/lib/blog/template-pack/template.html"),
    });
  const articleJsonLd = (html: string) =>
    JSON.parse(
      html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1] ?? "null",
    ) as Record<string, unknown>;

  // The removed state stays schema-valid (empty hero.url, null ogImage).
  assert.deepEqual(postErrors(removed), postErrors(withHero));

  const heroHtml = renderFull(withHero);
  assert.match(heroHtml, /<figure class="gh-blog-article-hero__image">/);
  assert.match(heroHtml, /property="og:image" content="https:\/\/cdn\.example\.com\/hero\.jpg"/);
  assert.deepEqual(articleJsonLd(heroHtml).image, ["https://cdn.example.com/hero.jpg"]);

  const html = renderFull(removed);
  assert.doesNotMatch(html, /<figure class="gh-blog-article-hero__image">/);
  assert.doesNotMatch(html, /property="og:image"|name="twitter:image"/);
  assert.match(html, /name="twitter:card" content="summary"/);
  assert.doesNotMatch(html, /hero-placeholders|<img src=""/);
  assert.equal(articleJsonLd(html)["@type"], "Article");
  assert.equal("image" in articleJsonLd(html), false);
  assert.match(html, /<h1 class="gh-blog-article-title">/);

  const semantic = renderSemantic({ brand, post: removed });
  assert.doesNotMatch(semantic, /<figure>|<img\b|hero-placeholders/);
  assert.equal("image" in articleJsonLd(semantic), false);
  assert.match(renderSemantic({ brand, post: withHero }), /<figure>/);
});
