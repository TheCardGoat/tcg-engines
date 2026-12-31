import { expect, test } from "vite-plus/test";
import { renderToStaticMarkup } from "react-dom/server";
import { CardImage } from "./CardImage";

test("DOM artwork requests use the same CORS mode and cache variant as textures", () => {
  const markup = renderToStaticMarkup(
    <CardImage src="https://cdn.tcg.online/public/card.webp" alt="Card" />,
  );
  expect(markup).toContain('crossorigin="anonymous"');
  expect(markup).toContain('src="https://cdn.tcg.online/public/card.webp?artwork-cors=1"');
});
