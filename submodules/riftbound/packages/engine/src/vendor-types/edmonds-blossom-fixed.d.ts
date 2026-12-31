declare module "edmonds-blossom-fixed" {
  /** Each matched vertex maps to its partner, with -1 for unmatched vertices. */
  export default function matching(
    edges: [number, number, number][],
    maxCardinality: boolean,
  ): number[];
}
