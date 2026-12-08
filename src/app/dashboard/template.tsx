"use client";

import { motion } from "framer-motion";
import { viewEnter } from "@/lib/motion";

export default function DashboardTemplate({ children }: { children: React.ReactNode }) {
  return <motion.div {...viewEnter}>{children}</motion.div>;
}
