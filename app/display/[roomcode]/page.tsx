"use client";

import { use } from "react";
import JeopardyDisplay from "@/components/jeopardy/Display";

export default function DisplayPage({ params }: { params: Promise<{ roomcode: string }> }) {
  const { roomcode } = use(params);
  return <JeopardyDisplay roomCode={roomcode} />;
}
