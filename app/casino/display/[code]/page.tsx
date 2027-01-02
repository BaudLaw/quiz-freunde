"use client";

import { useParams } from "next/navigation";
import CasinoDisplay from "@/components/casino/Display";

export default function Page() {
  const code = String(useParams().code || "").toUpperCase();
  return <CasinoDisplay code={code} />;
}
