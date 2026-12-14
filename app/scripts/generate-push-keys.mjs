import { createECDH,randomBytes } from "node:crypto";
const ec=createECDH("prime256v1");ec.generateKeys();
const privateKey=Buffer.alloc(32);const raw=ec.getPrivateKey();raw.copy(privateKey,32-raw.length);
console.log("NEXT_PUBLIC_VAPID_PUBLIC_KEY="+ec.getPublicKey().toString("base64url"));
console.log("VAPID_PRIVATE_KEY="+privateKey.toString("base64url"));
console.log("PUSH_CRON_SECRET="+randomBytes(32).toString("hex"));
