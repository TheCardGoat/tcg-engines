import { useState } from "react";
import inventory from "./component-inventory.json";
import { buildMountedHref } from "../../routes/router-paths";
import { riftboundFixtureFor } from "./riftbound-fixture-registry";
import { registeredFamily } from "./fixture-registry";
import classes from "./ComponentInventory.module.css";
export default function ComponentInventory({
  game,
  onPreview,
}: {
  game: string;
  onPreview: (game: string, family: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [pending, setPending] = useState(
    () => new URLSearchParams(location.search).get("missing") === "1",
  );
  const [includeShared, setIncludeShared] = useState(game !== "riftbound");
  const [directOnly, setDirectOnly] = useState(false);
  const hasFixture = (item: (typeof inventory)[number]) =>
    Boolean(
      registeredFamily(item.game, item.name, item.id) || riftboundFixtureFor(item.game, item.name),
    );
  const scope = inventory.filter((item) => {
    if (directOnly) return game === "all" ? item.usedBy?.length : item.usedBy?.includes(game);
    return (includeShared && item.game === "shared") || game === "all" || item.game === game;
  });
  const registered = scope.filter(hasFixture);
  const examples = registered.filter((item) => item.game === "shared").length;
  const rows = scope.filter(
    (item) =>
      (!pending || !hasFixture(item)) &&
      `${item.name} ${item.game} ${item.source} ${item.usedBy?.join(" ") ?? ""}`
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  return (
    <section className={classes.root} aria-label="Component inventory">
      <h2>Component inventory</h2>
      <p>
        {scope.length} exported components and compositions · {registered.length - examples} with
        game fixtures · {examples} with shared examples · {scope.length - registered.length} without
        a preview
      </p>
      <p>
        Direct use lists named imports rendered in game JSX. It excludes shared wrappers, tests and
        catalog examples. Fixture registration and source references do not verify live play.
      </p>
      <div className={classes.controls}>
        <label>
          Find component{" "}
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        {game !== "all" && !directOnly && (
          <label>
            <input
              type="checkbox"
              checked={includeShared}
              onChange={(e) => setIncludeShared(e.target.checked)}
            />{" "}
            Include shared components
          </label>
        )}
        <label>
          <input
            type="checkbox"
            checked={directOnly}
            onChange={(e) => setDirectOnly(e.target.checked)}
          />{" "}
          Show shared components used directly
        </label>
        <label>
          <input
            type="checkbox"
            checked={pending}
            onChange={(e) => {
              setPending(e.target.checked);
              const url = new URL(window.location.href);
              if (e.target.checked) url.searchParams.set("missing", "1");
              else url.searchParams.delete("missing");
              window.history.replaceState({}, "", url);
            }}
          />{" "}
          Show missing fixtures only
        </label>
      </div>
      <div className={classes.scroll}>
        <table>
          <thead>
            <tr>
              <th>Component</th>
              <th>Owner</th>
              <th>Kind</th>
              <th>Direct use</th>
              <th>Preview</th>
              <th>Source</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((item) => {
              const family = registeredFamily(item.game, item.name, item.id);
              const fixture = riftboundFixtureFor(item.game, item.name);
              return (
                <tr key={item.id}>
                  <td>{item.name}</td>
                  <td>{item.game === "shared" ? item.source.split("/")[1] : item.game}</td>
                  <td>{item.role}</td>
                  <td>{item.usedBy?.join(", ") ?? "—"}</td>
                  <td>
                    {fixture ? (
                      <a href={buildMountedHref(fixture.href)}>{fixture.label}</a>
                    ) : family ? (
                      <button
                        onClick={() => onPreview(item.game === "shared" ? game : item.game, family)}
                      >
                        {item.game === "shared" ? "Open shared example" : "Open live fixture"}
                      </button>
                    ) : (
                      "Needs fixture"
                    )}
                  </td>
                  <td>
                    <code>{item.source}</code>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p role="status">{rows.length} inventory entries shown.</p>
    </section>
  );
}
