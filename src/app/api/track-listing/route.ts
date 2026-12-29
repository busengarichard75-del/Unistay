// src/app/api/track-listing/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getFirestoreDb, getAuthAdmin } from "@/lib/firebase-admin";
import { FieldValue } from "firebase-admin/firestore";

export const runtime = "nodejs";

const ALLOWED_KINDS = ["service", "product"] as const;
const ALLOWED_FIELDS = ["views", "whatsappClicks"] as const;

const ADMIN_EMAIL = "busengarichard75@gmail.com";
let cachedAdminUid: string | null = null;

async function resolveAdminUid(): Promise<string | null> {
  if (cachedAdminUid) return cachedAdminUid;
  try {
    const rec = await getAuthAdmin().getUserByEmail(ADMIN_EMAIL);
    cachedAdminUid = rec.uid;
    return cachedAdminUid;
  } catch (err) {
    console.warn("[track-listing] Could not resolve admin uid:", err);
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const adminDb = getFirestoreDb();

    const body = await req.json();
    const { kind, id, field, userId, visitorId } = body as {
      kind?: string;
      id?: string;
      field?: string;
      userId?: string;
      visitorId?: string;
    };

    if (!id || typeof id !== "string" || id.length > 100) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }
    if (!kind || !ALLOWED_KINDS.includes(kind as any)) {
      return NextResponse.json({ error: "Invalid kind" }, { status: 400 });
    }
    if (!field || !ALLOWED_FIELDS.includes(field as any)) {
      return NextResponse.json({ error: "Invalid field" }, { status: 400 });
    }

    const collectionName = kind === "service" ? "services" : "products";
    const ref = adminDb.collection(collectionName).doc(id);

    const snap = await ref.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    // ─── 1. Views (unique per visitor) ───
    if (field === "views") {
      const viewId = `${kind}_${id}_${visitorId || "anon"}`;
      const viewRef = adminDb.collection("listingViews").doc(viewId);
      try {
        await adminDb.runTransaction(async (transaction) => {
          const viewDoc = await transaction.get(viewRef);
          if (viewDoc.exists) return;
          transaction.set(viewRef, {
            kind, listingId: id, visitorId: visitorId || "anon",
            createdAt: FieldValue.serverTimestamp(),
          });
          transaction.update(ref, { views: FieldValue.increment(1) });
        });
      } catch (err) {
        console.warn("View tracking transaction failed:", err);
      }
    }

    // ─── 2. WhatsApp clicks ───
    else if (field === "whatsappClicks") {
      await ref.update({ [field]: FieldValue.increment(1) });

      const listingData = snap.data() as any;

      // ⭐ NEW: append a click log entry (powers /admin/whatsapp-stats)
      try {
        const listingTitle =
          kind === "product"
            ? listingData?.name || "(unnamed product)"
            : listingData?.title || "(unnamed service)";

        await adminDb.collection("whatsappClickLogs").add({
          kind,
          listingId: id,
          listingTitle,
          listingPrice:
            typeof listingData?.price === "number" ? listingData.price : null,
          listingCategory: listingData?.category || null,
          ownerId: listingData?.ownerId || null,
          ownerName:
            listingData?.sellerBusinessName ||
            listingData?.sellerName ||
            null,
          universityId: listingData?.universityId || null,
          visitorId: visitorId || "anon",
          userId: userId || null,
          clickedAt: Date.now(),
        });
      } catch (logErr) {
        console.warn("WhatsApp click log write failed (non-fatal):", logErr);
      }

      // Existing per-user gate (unchanged)
      if (userId && typeof userId === "string" && userId.length <= 100) {
        const clickId = `${userId}_${id}`;
        try {
          await adminDb.collection("whatsappClicks").doc(clickId).set(
            {
              userId, listingId: id, kind,
              clickedAt: FieldValue.serverTimestamp(),
            },
            { merge: true }
          );
        } catch (clickErr) {
          console.error("whatsappClicks gate write failed:", clickErr);
        }
      }

      // Existing admin notify for products (unchanged)
      if (kind === "product") {
        try {
          const adminUid = await resolveAdminUid();
          if (adminUid) {
            const productName = listingData?.name || "a product";
            const price = listingData?.price;
            const ownerId = listingData?.ownerId || null;
            const ownerName =
              listingData?.sellerBusinessName ||
              listingData?.sellerName ||
              null;

            let studentName = "Someone";
            if (userId && typeof userId === "string" && userId.length <= 100) {
              try {
                const userSnap = await adminDb
                  .collection("users")
                  .doc(userId)
                  .get();
                if (userSnap.exists) {
                  const u = userSnap.data();
                  studentName =
                    u?.fullName ||
                    u?.name ||
                    u?.email?.split("@")[0] ||
                    "Someone";
                }
              } catch {
                // silent
              }
            }

            const pricePart =
              typeof price === "number" && price > 0
                ? ` — K${price.toLocaleString()}`
                : "";

            await adminDb.collection("notifications").add({
              userId: adminUid,
              type: "admin_product_tap",
              title: "Product interest (WhatsApp tap)",
              body: `${studentName} tapped WhatsApp on "${productName}"${pricePart}`.slice(0, 500),
              read: false,
              createdAt: Date.now(),
              link: "/admin/activity",
              metadata: {
                productId: id,
                productName,
                price: typeof price === "number" ? price : null,
                ownerId,
                ownerName,
                tappedBy: userId || null,
                tappedByName: studentName,
                kind: "product",
              },
            });
          }
        } catch (notifyErr) {
          console.warn(
            "Admin notify for product tap failed (non-fatal):",
            notifyErr
          );
        }
      }
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("track-listing error:", err);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}