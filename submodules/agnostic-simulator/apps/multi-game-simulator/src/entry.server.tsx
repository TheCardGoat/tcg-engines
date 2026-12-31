import { paraglideMiddleware } from "./paraglide/server.js";
import { defineCustomServerStrategy } from "./paraglide/runtime.js";
import { simulatorLocale } from "./i18n/locale";
import { PassThrough } from "node:stream";
import type { AppLoadContext, EntryContext } from "react-router";
import { createReadableStreamFromReadable } from "@react-router/node";
import { ServerRouter } from "react-router";
import { isbot } from "isbot";
import type { RenderToPipeableStreamOptions } from "react-dom/server";
import { renderToPipeableStream } from "react-dom/server";
import { applyDevAssetOrigin } from "./dev-asset-origin";

defineCustomServerStrategy("custom-demo", {
  getLocale: (request) => request && simulatorLocale(new URL(request.url)),
});

export const streamTimeout = 5_000;

export default function handleRequest(
  request: Request,
  responseStatusCode: number,
  responseHeaders: Headers,
  routerContext: EntryContext,
  _loadContext: AppLoadContext,
): Promise<Response> | Response {
  if (request.method.toUpperCase() === "HEAD") {
    return new Response(null, { status: responseStatusCode, headers: responseHeaders });
  }

  return paraglideMiddleware(
    request,
    () =>
      new Promise<Response>((resolve, reject) => {
        let shellRendered = false;
        const userAgent = request.headers.get("user-agent");
        const readyOption: keyof RenderToPipeableStreamOptions =
          (userAgent && isbot(userAgent)) || routerContext.isSpaMode
            ? "onAllReady"
            : "onShellReady";
        let timeoutId: ReturnType<typeof setTimeout> | undefined = setTimeout(
          () => abort(),
          streamTimeout + 1_000,
        );

        const { pipe, abort } = renderToPipeableStream(
          <ServerRouter context={routerContext} url={request.url} />,
          {
            [readyOption]() {
              shellRendered = true;
              const body = new PassThrough({
                final(callback) {
                  clearTimeout(timeoutId);
                  timeoutId = undefined;
                  callback();
                },
              });
              const stream = createReadableStreamFromReadable(body);
              responseHeaders.set("Content-Type", "text/html");
              pipe(body);

              const response = new Response(stream, {
                headers: responseHeaders,
                status: responseStatusCode,
              });
              const devAssetOrigin = process.env.VITE_DEV_ASSET_ORIGIN;
              if (!devAssetOrigin) {
                resolve(response);
                return;
              }
              void response
                .text()
                .then((html) =>
                  resolve(
                    new Response(applyDevAssetOrigin(html, devAssetOrigin), {
                      headers: responseHeaders,
                      status: responseStatusCode,
                    }),
                  ),
                )
                .catch(reject);
            },
            onShellError(error: unknown) {
              reject(error);
            },
            onError(error: unknown) {
              responseStatusCode = 500;
              if (shellRendered) console.error(error);
            },
          },
        );
      }),
  );
}
