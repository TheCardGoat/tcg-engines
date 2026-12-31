import { tokenArtwork } from "@tcg/riftbound-tabletop";
import { riftboundTextureUrl, officialAssetName } from "../games/riftbound/card-art";

export async function loader({ request }: { request: Request }) {
  const params = new URL(request.url).searchParams;
  const asset = params.get("asset") ?? "";
  if (officialAssetName.test(asset)) {
    const legacy = `/riftbound/simulator/card-art?asset=${asset}`;
    return Response.redirect(riftboundTextureUrl(legacy), 307);
  }
  const url = tokenArtwork(params.get("token") ?? "");
  return url ? Response.redirect(url, 307) : new Response("Invalid card asset", { status: 400 });
}
