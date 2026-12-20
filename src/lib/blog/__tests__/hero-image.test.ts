import { test } from "node:test";
import assert from "node:assert/strict";

import {
  HERO_IMAGE_HARD_CONSTRAINTS,
  SYSTEM_HERO_IMAGE_STYLE_PROMPT,
  activeHeroUrl,
  applyAiHeroToMetadata,
  articleTopicForHero,
  buildHeroImagePrompt,
  heroImageCapState,
  heroImageStatus,
  heroImageStoragePath,
  nextHeroGenerationNumber,
  removeHeroFromMetadata,
  revertAiHeroMetadata,
} from "../hero-image";

const GRADIENT_URL = "https://convoapp.com.au/hero-placeholders/gradient-orange.jpg";
const AI_URL = "https://cdn.example.com/tenant-1/blog/post-1-hero-1.jpg";

function metadataWithAiHero(): Record<string, unknown> {
  return applyAiHeroToMetadata({
    metadata: {
      title: "How pharmacists support ongoing care",
      hero: { url: GRADIENT_URL, alt: "A pharmacist at a counter" },
      seo: { metaTitle: "How pharmacists support ongoing care", ogImage: null },
    },
    url: AI_URL,
    path: "tenant-1/blog/post-1-hero-1.jpg",
    prompt: "prompt one",
    generationNumber: 1,
  });
}

test("buildHeroImagePrompt composes tenant style, hard constraints, and article subject", () => {
  const prompt = buildHeroImagePrompt({
    stylePrompt: "Warm editorial photography, clinic interior.",
    post: {
      title: "How pharmacists support ongoing care",
      intro:
        "Pharmacists help with medicine questions, side effects, and follow-up care.",
    },
  });

  assert.equal(
    prompt,
    [
      "Warm editorial photography, clinic interior.",
      HERO_IMAGE_HARD_CONSTRAINTS,
      "Depict a realistic scene whose subject clearly reflects this article:",
      "Article title: How pharmacists support ongoing care",
      "Summary: Pharmacists help with medicine questions, side effects, and follow-up care.",
    ].join("\n"),
  );
});

test("buildHeroImagePrompt falls back to the system default style", () => {
  const prompt = buildHeroImagePrompt({
    stylePrompt: "",
    post: {
      title: "Puppy preschool basics",
      intro: "A short guide to safe puppy socialisation.",
    },
  });

  assert.ok(prompt.startsWith(`${SYSTEM_HERO_IMAGE_STYLE_PROMPT}.`));
  assert.match(prompt, /Puppy preschool basics/);
});

test("default hero style is generic for any business", () => {
  const style = `${SYSTEM_HERO_IMAGE_STYLE_PROMPT} ${HERO_IMAGE_HARD_CONSTRAINTS}`;

  assert.match(style, /photorealistic editorial/i);
  assert.match(style, /natural light/i);
  assert.match(style, /not a staged stock-photo pose/i);
  assert.match(style, /no text/i);
  assert.match(style, /logos/i);
  assert.doesNotMatch(
    style,
    /agpages|agricultur|farm|rural|paddock|crop|livestock|contractor|australia|outback|clinic|pharmac/i,
  );

  // The same generic default serves unrelated businesses; only the article
  // subject differs.
  const dental = buildHeroImagePrompt({
    stylePrompt: null,
    post: { title: "What to expect at a dental check-up", intro: "A calm first visit." },
  });
  const legal = buildHeroImagePrompt({
    stylePrompt: undefined,
    post: { title: "How conveyancing works", intro: "Buying a home step by step." },
  });
  assert.equal(dental.split("\n")[0], legal.split("\n")[0]);
  assert.match(dental, /dental check-up/);
  assert.match(legal, /conveyancing/);
  assert.doesNotMatch(dental + legal, /agpages|agricultur|farm/i);
});

test("tenant style prompt still gets the no-text and no-logo constraints", () => {
  const prompt = buildHeroImagePrompt({
    stylePrompt: "Moody studio product photography",
    post: { title: "Choosing a coffee grinder", intro: "Burr or blade." },
  });

  assert.ok(prompt.startsWith("Moody studio product photography.\n"));
  assert.ok(prompt.includes(HERO_IMAGE_HARD_CONSTRAINTS));
  assert.ok(!prompt.includes(SYSTEM_HERO_IMAGE_STYLE_PROMPT));
});

test("articleTopicForHero grounds the subject in title, summary, and key headings", () => {
  assert.equal(
    articleTopicForHero({
      title: "Dog training at home",
      dek: "A practical <strong>starter</strong> plan.",
      intro: "First line\n\nwith       extra spacing.",
      sections: [
        { heading: "Set up a quiet space", blocks: [] },
        { heading: "Short daily sessions", blocks: [] },
      ],
    }),
    [
      "Article title: Dog training at home",
      "Summary: A practical starter plan. First line with extra spacing.",
      "Key points: Set up a quiet space; Short daily sessions",
    ].join("\n"),
  );
});

test("articleTopicForHero stays compact and tolerates legacy metadata shapes", () => {
  const topic = articleTopicForHero({
    title: "Long read",
    intro: "word ".repeat(400),
    sections: Array.from({ length: 12 }, (_value, index) => ({
      heading: `Heading ${index + 1}`,
      blocks: [],
    })),
  });
  const [, summary, keyPoints] = topic.split("\n");

  assert.ok(summary.length <= "Summary: ".length + 320);
  assert.equal(keyPoints, "Key points: Heading 1; Heading 2; Heading 3; Heading 4; Heading 5");
  assert.ok(topic.length < 900);

  assert.equal(
    articleTopicForHero({
      title: "Only a title",
      intro: undefined,
      sections: "not-an-array",
    } as unknown as Parameters<typeof articleTopicForHero>[0]),
    "Article title: Only a title",
  );
});

test("an automatically generated hero stays active until removed or regenerated", () => {
  const metadata = metadataWithAiHero();

  assert.equal(heroImageStatus(metadata), "ai");
  assert.equal((metadata.hero as Record<string, unknown>).url, AI_URL);
  assert.equal((metadata.seo as Record<string, unknown>).ogImage, AI_URL);
});

test("removeHeroFromMetadata stores a true no-image state, not a gradient", () => {
  const removed = removeHeroFromMetadata({ metadata: metadataWithAiHero() });
  const hero = removed.hero as Record<string, unknown>;
  const seo = removed.seo as Record<string, unknown>;
  const state = removed.aiHeroImage as Record<string, unknown>;

  assert.equal(heroImageStatus(removed), "removed");
  assert.equal(hero.url, "");
  assert.equal(hero.alt, "A pharmacist at a counter");
  assert.equal(seo.ogImage, null);
  assert.equal(seo.metaTitle, "How pharmacists support ongoing care");
  assert.equal(state.activeUrl, null);
  assert.equal(typeof state.removedAt, "string");
  // Generation history is kept so storage paths keep incrementing.
  assert.equal((state.images as unknown[]).length, 1);
  assert.equal(nextHeroGenerationNumber(removed), 2);
  assert.doesNotMatch(JSON.stringify([hero, seo]), /hero-placeholders|gradient/);
});

test("removal is distinct from legacy and revert gradient fallbacks", () => {
  const legacy = { hero: { url: GRADIENT_URL, alt: "" } };
  const reverted = revertAiHeroMetadata({
    metadata: metadataWithAiHero(),
    placeholderUrl: GRADIENT_URL,
  });
  const failedGeneration = {
    hero: { url: GRADIENT_URL, alt: "" },
    aiHeroImage: { lastError: "generation_failed", activeUrl: null },
  };

  assert.equal(heroImageStatus({}), "fallback");
  assert.equal(heroImageStatus(legacy), "fallback");
  assert.equal(heroImageStatus(failedGeneration), "fallback");
  assert.equal(heroImageStatus(reverted), "fallback");
  assert.equal((reverted.hero as Record<string, unknown>).url, GRADIENT_URL);

  // Reverting a removed hero to the gradient clears the removed marker.
  const revertedAfterRemoval = revertAiHeroMetadata({
    metadata: removeHeroFromMetadata({ metadata: metadataWithAiHero() }),
    placeholderUrl: GRADIENT_URL,
  });
  assert.equal(heroImageStatus(revertedAfterRemoval), "fallback");
});

test("successful regeneration restores a removed hero; failure leaves it removed", () => {
  const removed = removeHeroFromMetadata({ metadata: metadataWithAiHero() });

  // Failure path: callers persist nothing, so the stored state is unchanged.
  assert.equal(heroImageStatus(removed), "removed");

  const nextUrl = "https://cdn.example.com/tenant-1/blog/post-1-hero-2.jpg";
  const restored = applyAiHeroToMetadata({
    metadata: removed,
    url: nextUrl,
    path: "tenant-1/blog/post-1-hero-2.jpg",
    prompt: "prompt two",
    generationNumber: nextHeroGenerationNumber(removed),
  });
  const state = restored.aiHeroImage as Record<string, unknown>;

  assert.equal(heroImageStatus(restored), "ai");
  assert.equal(state.removedAt, null);
  assert.equal(state.activeUrl, nextUrl);
  assert.equal((restored.hero as Record<string, unknown>).url, nextUrl);
  assert.equal((restored.hero as Record<string, unknown>).alt, "A pharmacist at a counter");
  assert.equal((restored.seo as Record<string, unknown>).ogImage, nextUrl);
  assert.equal((state.images as unknown[]).length, 2);
});

test("heroImageStoragePath uses tenant, post id, and incrementing number", () => {
  assert.equal(
    heroImageStoragePath({
      tenantId: "tenant-1",
      postId: "post-1",
      generationNumber: 3,
    }),
    "tenant-1/blog/post-1-hero-3.jpg",
  );
});

test("heroImageCapState blocks when the next image would exceed the cap", () => {
  assert.deepEqual(
    heroImageCapState({ spendCents: 998, capCents: 1000, nextImageCostCents: 4 }),
    { allowed: false, warning: true, percentage: 99 },
  );
  assert.deepEqual(
    heroImageCapState({ spendCents: 796, capCents: 1000, nextImageCostCents: 4 }),
    { allowed: true, warning: false, percentage: 79 },
  );
});

test("activeHeroUrl prefers AI image then generated image then placeholder", () => {
  assert.equal(
    activeHeroUrl({
      aiHeroUrl: "https://cdn.example.com/ai.jpg",
      generatedHeroUrl: "https://cdn.example.com/generated.jpg",
      placeholderUrl: "https://convoapp.com.au/hero-placeholders/gradient-orange.jpg",
    }),
    "https://cdn.example.com/ai.jpg",
  );
  assert.equal(
    activeHeroUrl({
      generatedHeroUrl: "https://cdn.example.com/generated.jpg",
      placeholderUrl: "https://convoapp.com.au/hero-placeholders/gradient-orange.jpg",
    }),
    "https://cdn.example.com/generated.jpg",
  );
  assert.equal(
    activeHeroUrl({
      aiHeroUrl: "https://cdn.example.com/ai.jpg",
      placeholderUrl: "https://convoapp.com.au/hero-placeholders/gradient-orange.jpg",
      enabled: false,
    }),
    "https://convoapp.com.au/hero-placeholders/gradient-orange.jpg",
  );
});

test("nextHeroGenerationNumber retains history and increments regenerate paths", () => {
  assert.equal(nextHeroGenerationNumber({}), 1);
  assert.equal(
    nextHeroGenerationNumber({
      aiHeroImage: {
        images: [{ url: "one" }, { url: "two" }],
      },
    }),
    3,
  );
});
