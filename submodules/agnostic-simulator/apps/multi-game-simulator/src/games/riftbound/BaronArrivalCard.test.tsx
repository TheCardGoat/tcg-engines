// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { createRoot, extend } from "@react-three/fiber";
import { Group, PerspectiveCamera, Scene, Texture } from "three";
import { createDragMotion } from "@tcg/simulator-ui";
import type { ScenePose } from "@tcg/simulator-presentation/three";
import { ArenaCard, type Placement } from "./RiftboundArena";
import { BaronRift } from "./BaronRift";
import type { BaronArrival } from "./baron-arrival";

const poseSpy = vi.hoisted(() => vi.fn());
vi.mock("@tcg/simulator-presentation/three", () => ({
  useCardPose: (pose: ScenePose, options: unknown) => {
    poseSpy(pose, options);
    return { current: null };
  },
  SceneCard: ({ texture }: { texture: Texture }) => (
    <group name="card-face" userData={{ texture }} />
  ),
  CardSelectionRim: () => null,
}));
vi.mock("./SceneCardMarkers", () => ({ SceneCardMarkers: () => null }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it("keeps the same single card face and texture from reveal through the exhausted landing", async ({
  onTestFinished,
}) => {
  const texture = new Texture();
  const p: Placement = {
    id: "baron",
    zoneId: "shared:battlefieldThree",
    card: {
      id: "baron",
      cardId: "unl-147-219",
      ownerId: "p1",
      zone: "battlefieldThree",
      face: "up",
      rotation: 90,
      position: { x: 0, y: 0 },
      counters: {},
    },
    entity: {
      id: "baron",
      title: "Baron Nashor",
      subtitle: "",
      kind: "card",
      ownerId: "p1",
      face: "public",
      states: [],
      stats: [],
      traits: [],
    },
    attachmentStep: 0,
    markers: [],
    x: -0.7,
    y: 0.08,
    z: 1,
    width: 0.8,
    aspect: 744 / 1039,
    turn: -Math.PI / 2,
    url: "/baron.webp",
    concealed: false,
    mightFrame: "",
    mightAdjustment: 0,
  };
  const field = { left: 100, top: 100, width: 200, height: 300 };
  const motion = createDragMotion<string>();
  // Three objects use the scene reconciler. Only the rift overlay belongs in the DOM.
  extend({ Group });
  const scene = new Scene();
  const root = createRoot(document.createElement("canvas"));
  const gl = { render: vi.fn(), setPixelRatio: vi.fn(), setSize: vi.fn() };
  await root.configure({ scene, frameloop: "never", gl });
  onTestFinished(async () => {
    await act(async () => root.unmount());
  });
  const { rerender } = render(<BaronRift bounds={field} />);
  const show = async (arrival?: BaronArrival) => {
    rerender(<BaronRift arrival={arrival} bounds={field} />);
    await act(async () => {
      const store = root.render(
        <ArenaCard
          placement={p}
          texture={texture}
          selected={false}
          raised={false}
          motion={motion}
          reduced={false}
          animationDuration={0.28}
          hidden={false}
          arrival={arrival}
          arrivalField={{ x: 0, z: 0, width: 3, depth: 2 }}
        />,
      );
      // The DOM and scene renderers must share Three's class identities.
      expect(store.getState().camera).toBeInstanceOf(PerspectiveCamera);
    });
  };
  const arrival: BaronArrival = {
    pitId: "pit",
    cardId: "baron",
    phase: "reveal",
    durationMs: 2400,
  };
  await show({ ...arrival, phase: "opening" });
  const card = scene.getObjectByName("riftbound-card:baron");
  expect(card?.visible).toBe(false);
  await show(arrival);
  expect(card?.visible).toBe(true);
  const face = scene.getObjectByName("card-face");
  expect(face?.userData.texture).toBe(texture);
  expect(screen.getByRole("status")).toBeTruthy();
  expect(document.querySelectorAll(".riftbound-baron-rift img")).toHaveLength(0);
  expect(poseSpy.mock.lastCall?.[0]).toMatchObject({ x: 0, turn: 0 });
  await show({ ...arrival, phase: "landing" });
  expect(scene.getObjectsByProperty("name", "card-face")).toEqual([face]);
  expect(face?.userData.texture).toBe(texture);
  expect(poseSpy.mock.lastCall?.[0]).toMatchObject({
    x: p.x,
    z: p.z,
    turn: p.turn,
    scale: p.width,
  });
  expect(poseSpy.mock.lastCall?.[1]).toMatchObject({
    transition: { duration: 0.864, turnDelay: 0.18 },
  });
  await show();
  expect(scene.getObjectsByProperty("name", "card-face")).toEqual([face]);
  expect(screen.queryByRole("status")).toBeNull();
  expect(face?.userData.texture).toBe(texture);
});
