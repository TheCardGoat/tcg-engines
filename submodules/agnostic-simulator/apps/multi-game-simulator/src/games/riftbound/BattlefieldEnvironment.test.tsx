import { fireEvent, render, cleanup } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { BattlefieldEnvironment } from "./BattlefieldEnvironment";
import { battlefieldEnvironments } from "./battlefield-environments";
afterEach(cleanup);
it("keeps scenery hidden until loaded and removes a failed image without replacing the board", () => {
  const { container } = render(
    <BattlefieldEnvironment
      profile="wide"
      environment={battlefieldEnvironments[0]}
      mirrored={false}
      bounds={{ left: 0, top: 0, width: 500, height: 300 }}
    />,
  );
  const img = container.querySelector("img")!;
  expect(img.style.opacity).toBe("0");
  fireEvent.error(img);
  expect(container.querySelector("img")).toBeNull();
  expect(container.firstElementChild?.getAttribute("data-status")).toBe("failed");
});
it("centers proportional scenery over the full battlefield and mirrors the opponent art", () => {
  const { container } = render(
    <BattlefieldEnvironment
      profile="wide"
      environment={battlefieldEnvironments[0]}
      mirrored
      bounds={{ left: 0, top: 0, width: 500, height: 300 }}
    />,
  );
  const img = container.querySelector("img")!;
  fireEvent.load(img);
  expect(img.style.opacity).toBe("1");
  expect(img.style.transform).toBe("scaleX(-1)");
  const field = container.firstElementChild as HTMLElement;
  expect(field.style.width).toBe("500px");
  expect(field.style.height).toBe("300px");
  expect(img.style.width).toBe("600px");
  expect(img.style.height).toBe("300px");
  expect(img.parentElement?.style.left).toBe("-50px");
  expect(img.parentElement?.style.top).toBe("0px");
  expect(parseFloat(img.style.width) / parseFloat(img.style.height)).toBeCloseTo(2);
  expect(container.firstElementChild?.getAttribute("aria-hidden")).toBe("true");
});

it("selects profile-specific compositions and advertises their real resolutions", () => {
  const { container } = render(
    <BattlefieldEnvironment
      profile="portrait"
      environment={{
        ...battlefieldEnvironments[0],
        artwork: {
          ...battlefieldEnvironments[0]!.artwork,
          portrait: [
            { src: "/portrait-600.webp", width: 600, height: 900 },
            { src: "/portrait-1200.webp", width: 1200, height: 1800 },
          ],
        },
      }}
      mirrored={false}
      bounds={{ left: 0, top: 0, width: 180, height: 270 }}
    />,
  );
  const img = container.querySelector("img")!;
  expect(img.getAttribute("srcset")).toBe("/portrait-600.webp 600w, /portrait-1200.webp 1200w");
  expect(img.getAttribute("sizes")).toBe("180px");
  expect(img.style.width).toBe("180px");
  expect(img.style.height).toBe("270px");
  expect(img.style.left).toBe("0px");
  expect(img.style.top).toBe("0px");
});
