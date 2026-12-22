"use client";
import { motion, useReducedMotion } from "framer-motion";
export default function Count({ value }: { value: number }) {
  const reduced = useReducedMotion();
  return (
    <motion.span
      key={value}
      className="interview-count"
      initial={{ opacity: reduced ? 1 : 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
    >
      {value}
    </motion.span>
  );
}
