import { auth } from "../../../google.ts";
export default { fetch: auth(process.env) };
