"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { BadgeCheck, Home, KeyRound } from "lucide-react";
import Container from "@/components/shared/container/Container";

const ease = [0.22, 1, 0.36, 1] as const;

const fadeUp = (delay = 0) => ({
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.3 },
  transition: { duration: 0.6, delay, ease },
});

const plans = [
  {
    icon: Home,
    audience: "Listing",
    price: "100% Free",
    description:
      "There are no listing fees, membership fees, or transaction fees charged to users who list properties or investment opportunities. From creating a listing to completing a sale, listing on BetterOffMarket is completely free.",
    points: ["No listing fees", "No membership fees", "No transaction fees"],
    highlighted: false,
  },
  {
    icon: KeyRound,
    audience: "Purchasing",
    price: "2% Buyer Platform Fee",
    description:
      "A 2% Buyer Platform Fee applies to qualifying purchases resulting from an introduction through BetterOffMarket. The fee is calculated on the total purchase price and paid at closing, only when the transaction successfully closes. It is included as a separate line item on the settlement statement and disbursed to BetterOffMarket by the title company at closing.",
    points: [
      "Paid only when the transaction successfully closes",
      "Included as a separate line item on the settlement statement",
      "Disbursed to BetterOffMarket by the title company at closing",
    ],
    highlighted: true,
  },
];

export default function FeesSection() {
  return (
    // Negative bottom margin cancels the footer's top margin, so this last
    // section sits flush on the footer.
    <section className="w-full bg-[#F7F9FB] py-12 sm:py-16 lg:py-20 -mb-16 lg:-mb-20 xl:-mb-24">
      <Container>
        {/* Header */}
        <motion.div {...fadeUp()} className="mx-auto max-w-3xl text-center">
          <h2 className="text-[28px] font-bold tracking-tight text-primary-black sm:text-4xl lg:text-[40px]">
            Understanding Our Fees
          </h2>
          <p className="mt-3 text-lg font-semibold text-primary-color sm:text-xl">
            A straightforward platform. No upfront costs. No surprises.
          </p>
          <p className="mt-4 text-base leading-relaxed text-primary-gray sm:text-lg">
            BetterOffMarket is free to join and use. Users can browse
            properties, create listings, connect with others, and submit offers
            without membership fees or upfront costs.
          </p>
        </motion.div>

        {/* Listing / purchasing cards */}
        <div className="mt-10 grid grid-cols-1 gap-6 sm:mt-12 md:grid-cols-2 lg:gap-8">
          {plans.map((plan, index) => {
            const Icon = plan.icon;
            return (
              <motion.div
                key={plan.audience}
                {...fadeUp(0.15 + index * 0.15)}
                className={
                  plan.highlighted
                    ? "flex flex-col rounded-2xl bg-primary-color p-6 text-white shadow-lg sm:p-8"
                    : "flex flex-col rounded-2xl border border-[#E0E3E5] bg-white p-6 shadow-sm sm:p-8"
                }
              >
                <div className="flex items-center gap-3">
                  <span
                    className={
                      plan.highlighted
                        ? "flex size-11 items-center justify-center rounded-full bg-white/10 text-cyan-400"
                        : "flex size-11 items-center justify-center rounded-full bg-primary-color/10 text-primary-color"
                    }
                  >
                    <Icon className="size-5" />
                  </span>
                  <p
                    className={
                      plan.highlighted
                        ? "text-sm font-semibold uppercase tracking-wider text-slate-300"
                        : "text-sm font-semibold uppercase tracking-wider text-primary-gray"
                    }
                  >
                    {plan.audience}
                  </p>
                </div>

                <h3
                  className={
                    plan.highlighted
                      ? "mt-5 text-2xl font-bold sm:text-[28px]"
                      : "mt-5 text-2xl font-bold text-primary-black sm:text-[28px]"
                  }
                >
                  {plan.price}
                </h3>

                <p
                  className={
                    plan.highlighted
                      ? "mt-3 leading-relaxed text-slate-300"
                      : "mt-3 leading-relaxed text-primary-gray"
                  }
                >
                  {plan.description}
                </p>

                <ul className="mt-6 space-y-3">
                  {plan.points.map((point) => (
                    <li key={point} className="flex items-start gap-3">
                      <BadgeCheck
                        className={
                          plan.highlighted
                            ? "mt-0.5 size-5 shrink-0 text-cyan-400"
                            : "mt-0.5 size-5 shrink-0 text-primary-color"
                        }
                      />
                      <span
                        className={
                          plan.highlighted
                            ? "text-sm font-medium text-white sm:text-base"
                            : "text-sm font-medium text-primary-black sm:text-base"
                        }
                      >
                        {point}
                      </span>
                    </li>
                  ))}
                </ul>
              </motion.div>
            );
          })}
        </div>

        {/* Closing line */}
        <motion.div
          {...fadeUp(0.2)}
          className="mx-auto mt-10 max-w-3xl text-center sm:mt-12"
        >
          <p className="text-base leading-relaxed text-primary-gray sm:text-lg">
            <span className="font-semibold text-primary-black">
              No listing fees. No membership fees. No upfront costs.
            </span>{" "}
            A streamlined marketplace to discover opportunities, build
            connections, and negotiate terms.
          </p>
          <p className="mt-4 text-sm text-primary-gray sm:text-base">
            For additional details, please review our{" "}
            <Link
              href="/terms-conditions"
              className="font-semibold text-[#1F4E8B] hover:underline"
            >
              Terms &amp; Conditions
            </Link>
            .
          </p>
        </motion.div>
      </Container>
    </section>
  );
}
