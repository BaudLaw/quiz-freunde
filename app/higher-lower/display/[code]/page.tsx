"use client";

import { useParams } from "next/navigation";
import HigherLowerDisplay from "@/components/higherLower/Display";

export default function Page() {
  const code = String(useParams().code || "").toUpperCase();
  return <HigherLowerDisplay code={code} />;
}
