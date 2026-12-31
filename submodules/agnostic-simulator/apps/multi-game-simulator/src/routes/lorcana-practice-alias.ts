import { redirect, type LoaderFunctionArgs } from "react-router";

export function practiceRedirect(request: Request, launch: boolean) {
  const url = new URL(request.url);
  if (launch) url.searchParams.set("start", "1");
  return redirect("/lorcana/simulator/practice" + url.search);
}

export function loader({ request, params }: LoaderFunctionArgs) {
  if (params.launch && params.launch !== "match") throw new Response(null, { status: 404 });
  return practiceRedirect(request, params.launch === "match");
}
