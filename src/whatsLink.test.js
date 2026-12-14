import { waUrl } from "./whatsLink";
test("android abre o WhatsApp Business com fallback", () => {
  const u = waUrl("oi%20a", "Mozilla/5.0 (Linux; Android 14)");
  expect(u.startsWith("intent://send?text=oi%20a#Intent;scheme=whatsapp;package=com.whatsapp.w4b;")).toBe(true);
  expect(u).toContain("S.browser_fallback_url=https%3A%2F%2Fwa.me%2F%3Ftext%3Doi%2520a");
});
test("iPhone/computador seguem no wa.me", () => {
  expect(waUrl("oi", "Mozilla/5.0 (iPhone)")).toBe("https://wa.me/?text=oi");
});
