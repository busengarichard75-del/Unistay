// src/components/home/HomeFAQ.tsx
"use client";

interface FaqItem {
  question: string;
  answer: string;
}

const FAQS: FaqItem[] = [
  {
    question: "How do I find student accommodation in Zambia?",
    answer:
      "Browse verified rooms and hostels near UNZA, CBU, Mulungushi, and 30+ other Zambian campuses on pezazm.com. Every landlord is verified by our team before their listing goes live. Filter by campus, price, and amenities.",
  },
  {
    question: "Is the Peza library really free?",
    answer:
      "Yes. Peza ZM offers 200+ past papers, lecture notes, and study guides, free for all Zambian students. Materials are shared by students for students and reviewed by our team before they appear.",
  },
  {
    question: "Can I find a roommate or study partner on Peza?",
    answer:
      "Yes. Use Find a Partner at pezazm.com/campus-match to connect with students looking for a roommate, study partner, or someone to share their campus journey with.",
  },
  {
    question: "What is the Cost of Living calculator?",
    answer:
      "It estimates your real monthly cost for a specific Zambian campus, based on live rent from Peza listings, ZAMSTATS/FAO food prices, and current ZESCO tariffs. Adjust for budget vs. standard lifestyle and shared vs. private housing.",
  },
  {
    question: "How are landlords and service providers verified?",
    answer:
      "Every landlord and service provider submits their details at signup. Our admin team reviews and approves each account before their listings go live. Listings can be hidden or removed by admins if a user reports a problem.",
  },
  {
    question: "Who runs Peza ZM?",
    answer:
      "Peza ZM is operated by Busenga Technologies, a PACRA-registered Zambian company (registration no. 320261082152). Contact us on +260 771 319 817 or pezaaccommodation@gmail.com.",
  },
];

export function HomeFAQ() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQS.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: f.answer,
      },
    })),
  };

  return (
    <section className="container-wide pt-10 pb-6">
      <div className="rounded-2xl border border-blue-100 bg-white p-6 sm:p-8 shadow-sm">
        <h2 className="text-xl font-extrabold tracking-tight text-[var(--nexora-navy)] sm:text-2xl text-center">
          Frequently asked questions
        </h2>
        <p className="mt-2 text-sm text-gray-600 text-center max-w-xl mx-auto">
          Everything you need to know about Peza ZM.
        </p>

        <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-2">
          {FAQS.map((f) => (
            <details
              key={f.question}
              className="group rounded-xl border border-gray-100 bg-white p-4 shadow-sm"
            >
              <summary className="flex cursor-pointer items-center justify-between gap-3 text-sm font-semibold text-[var(--nexora-navy)] [&::-webkit-details-marker]:hidden">
                <span>{f.question}</span>
                <span
                  className="text-[var(--nexora-primary)] transition-transform group-open:rotate-45 text-lg leading-none shrink-0"
                  aria-hidden="true"
                >
                  +
                </span>
              </summary>
              <p className="mt-3 text-xs text-gray-600 leading-relaxed">
                {f.answer}
              </p>
            </details>
          ))}
        </div>

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </div>
    </section>
  );
}