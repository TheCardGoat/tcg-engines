import { redirect, type LoaderFunctionArgs } from "react-router";

export function loader({ request }: LoaderFunctionArgs) {
  return redirect("/lorcana/simulator/bot-vs-bot" + new URL(request.url).search);
}
