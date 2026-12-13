// src/components/hero/HeroHeadline.tsx
"use client";

import { useState, useEffect } from "react";

const messages = [
  "Find your next verified room near campus.",
  "Meet your next roommate or study partner.",
  "Book a barber. Print notes. Fix your phone.",
  "Buy and sell with students around you.",
  "Ace your exams with free study materials.",
  "Everything a student needs, in one place.",
  "Your entire campus life, simplified.",
  "Stop searching. Start settling in.",
  "Find your dream room without the scams. 100% verified.",
  "Your campus plug for rooms, food, and side hustles.",
  "Split the rent. Share the vibes. Find your perfect roommate.",
  "Past papers, textbooks, and notes — straight to your phone.",
  "From hostels to haircuts, we've got your campus sorted.",
  "Don't just survive campus life. Thrive with Peza.",
  "The easiest way to buy, sell, and trade on campus.",
  "Your ultimate cheat code for Zambian campus life."
];

export function HeroHeadline() {
  const [index, setIndex] = useState(0);
  const [fade, setFade] = useState(false);

  useEffect(() => {
    let swapTimeout: ReturnType<typeof setTimeout>;

    const interval = setInterval(() => {
      setFade(true); // Start fade out

      swapTimeout = setTimeout(() => {
        setIndex((prev) => (prev + 1) % messages.length);
        setFade(false); // Fade back in
      }, 400);
    }, 4500); // Change every 4.5 seconds

    return () => {
      clearInterval(interval);
      clearTimeout(swapTimeout);
    };
  }, []);

  return (
    <span
      className={`block min-h-[2.4em] transition-all duration-500 ease-in-out sm:min-h-[2em] ${
        fade ? "opacity-0 -translate-y-2" : "opacity-100 translate-y-0"
      }`}
    >
      {messages[index]}
    </span>
  );
}