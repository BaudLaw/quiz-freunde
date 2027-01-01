"use client";

import { useParams } from "next/navigation";
import BluffDisplay from "@/components/bluff/Display";

export default function Page() {
  const code = String(useParams().code || "").toUpperCase();
  return <BluffDisplay code={code} />;
}
