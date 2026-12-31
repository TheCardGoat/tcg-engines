# Archived self-improvement batch

The archived batch contains 150 match dumps for 15 decks, the original JSONL journal and its Markdown table. To recover the batch from a checkout with repository history, run this command from the repository root.

```sh
git archive --format=tar.gz -o ../cyberpunk-self-improve.tar.gz \
  0d863878436fd14c7b42bd0ef821430ab1f4cb0b:submodules/cyberpunk \
  reports/self-improve/dumps reports/self-improve/journal.jsonl reports/self-improve/iterations.md
```

Extract the archive into a Cyberpunk workspace to preserve the relative dump paths in the journal. Future runs write these files locally.
