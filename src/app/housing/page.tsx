// src/app/housing/page.tsx
import { getAllProperties } from "@/services/propertyService";
import { Property } from "@/types/property";
import { HousingHubClient } from "./HousingHubClient";

export const revalidate = 60;

export default async function HousingHubPage() {
  let initialProperties: Property[] = [];
  try {
    // We fetch on the server, but if the client SDK throws, we fall back to [] and the client fetches.
    const all = await getAllProperties();
    initialProperties = all;
  } catch (error) {
    console.error("Housing hub prefetch failed:", error);
  }

  return <HousingHubClient initialProperties={initialProperties} />;
}