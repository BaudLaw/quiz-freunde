"use client";

import { createContext } from "react";
import type { Volumes } from "@/lib/volumes";

// Nur auf der TV-Seite gesetzt: Lautstaerken aus dem Zahnrad.
export const TvVolumes = createContext<Volumes | null>(null);
