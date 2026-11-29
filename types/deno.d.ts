/**
 * The small part of the Deno runtime the functions in arianet/functions use, so `npm run typecheck`
 * checks them without installing Deno. At run time the platform provides the real `Deno` global.
 * This file is not part of any function bundle.
 */
declare namespace Deno {
  interface Env {
    get(name: string): string | undefined
  }
  const env: Env
  function serve(handler: (request: Request) => Response | Promise<Response>): unknown
}
