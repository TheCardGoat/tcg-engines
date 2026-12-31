// The refresh checks the original snapshot digest before it can update the preview.
export default {
  fmt: {
    ignorePatterns: [
      "packages/cards/card-source-manifest.json",
      "packages/cards/community-card-source-snapshot.json",
      "packages/cards/preview-index.json",
    ],
  },
};
