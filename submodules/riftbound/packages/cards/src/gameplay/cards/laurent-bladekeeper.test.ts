import { describe, it } from "vitest";
import { expectGankingMovement } from "../testing/ganking.ts";

describe("Laurent Bladekeeper", () => {
  it("moves between battlefields using Ganking", () => {
    expectGankingMovement("sfd-096-221");
  });
});
