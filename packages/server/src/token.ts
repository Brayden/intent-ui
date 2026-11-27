/*
 * @intent-ui/server/token — for the managed API: sign a user token on your own server, in any
 * runtime with Web Crypto (Workers, Node 18+, Deno, Bun). No Worker or Durable Object needed.
 *
 *   import { createUserToken } from "@intent-ui/server/token";
 *   app.post("/intent-ui-token", async (req, res) => {
 *     res.send(await createUserToken({ secretKey: process.env.INTENT_UI_SECRET_KEY, userId: req.user.id }));
 *   });
 */
export { createUserToken, verifyUserToken, type UserTokenOptions } from "../../../shared/auth/userToken";
