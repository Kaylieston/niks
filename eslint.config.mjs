import { FlatCompat } from "@eslint/eslintrc";
const compat = new FlatCompat({ baseDirectory: import.meta.dirname });
const eslintConfig = [
  { ignores: [".next/**", "next-env.d.ts", "node_modules/**", "playwright-report/**", "test-results/**", ".claude/**", ".playwright*/**", "lighthouse-results/**"] },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  { rules: { "@typescript-eslint/no-explicit-any": "warn", "@typescript-eslint/no-unused-vars": "warn", "@next/next/no-img-element": "warn" } },
];

export default eslintConfig;
