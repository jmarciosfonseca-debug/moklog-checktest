import { waUrl } from "./whatsLink";
test("sempre wa.me, em qualquer plataforma (o intent do Business quebrava os emojis)", () => {
  expect(waUrl("oi%20%F0%9F%93%8B", "Mozilla/5.0 (Linux; Android 14)")).toBe("https://wa.me/?text=oi%20%F0%9F%93%8B");
  expect(waUrl("oi", "Mozilla/5.0 (iPhone)")).toBe("https://wa.me/?text=oi");
});
