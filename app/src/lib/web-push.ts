import { createECDH, createPrivateKey, createCipheriv, hkdfSync, randomBytes, sign } from "node:crypto";

export type PushKeys = { endpoint: string; p256dh: string; auth: string };
export type Vapid = { publicKey: string; privateKey: string; subject: string };
const b64 = (b: Buffer) => b.toString("base64url");
const unb64 = (s: string) => Buffer.from(s, "base64url");
const expand = (key: Buffer, salt: Buffer, info: Buffer, length: number) =>
  Buffer.from(hkdfSync("sha256", key, salt, info, length));

// Only known browser push services. Never forward credentials or follow redirects.
export function validPushEndpoint(value: string): boolean {
  try {
    const u = new URL(value);
    const host = u.hostname;
    return u.protocol === "https:" && !u.username && !u.password && !u.port && !u.hash &&
      (host === "fcm.googleapis.com" || host === "updates.push.services.mozilla.com" ||
       host === "push.services.mozilla.com" || host.endsWith(".push.services.mozilla.com") ||
       host === "web.push.apple.com" || host.endsWith(".push.apple.com") ||
       host.endsWith(".notify.windows.com") || host.endsWith(".wns.windows.com"));
  } catch { return false; }
}
export function validPushKeys(sub: PushKeys): boolean {
  try {
    const p = unb64(sub.p256dh);
    if (!validPushEndpoint(sub.endpoint) || p.length !== 65 || p[0] !== 4 || unb64(sub.auth).length !== 16) return false;
    // Verify that the supplied uncompressed point is valid on P-256.
    const ec = createECDH("prime256v1"); ec.generateKeys(); ec.computeSecret(p);
    return true;
  } catch { return false; }
}

// RFC 8291 / RFC 8188: a single aes128gcm encrypted record.
export function encryptPush(sub: PushKeys, payload: string): Buffer {
  const receiver = unb64(sub.p256dh);
  const ec = createECDH("prime256v1");
  const sender = ec.generateKeys();
  const shared = ec.computeSecret(receiver);
  const salt = randomBytes(16);
  const ikm = expand(shared, unb64(sub.auth), Buffer.concat([Buffer.from("WebPush: info\0"),receiver,sender]),32);
  const cek = expand(ikm,salt,Buffer.from("Content-Encoding: aes128gcm\0"),16);
  const nonce = expand(ikm,salt,Buffer.from("Content-Encoding: nonce\0"),12);
  const plain = Buffer.concat([Buffer.from(payload),Buffer.from([2])]);
  if (plain.length+16>4096) throw new Error("Push payload too large");
  const cipher = createCipheriv("aes-128-gcm",cek,nonce);
  const encrypted=Buffer.concat([cipher.update(plain),cipher.final(),cipher.getAuthTag()]);
  const header=Buffer.alloc(21);
  salt.copy(header); header.writeUInt32BE(4096,16); header[20]=sender.length;
  return Buffer.concat([header,sender,encrypted]);
}

// RFC 8292: VAPID ES256 JWT with raw, fixed-width signature.
export function vapidAuthorization(endpoint: string, keys: Vapid, now=Date.now()): string {
  const pub=unb64(keys.publicKey), priv=unb64(keys.privateKey);
  if(pub.length!==65 || pub[0]!==4 || priv.length!==32) throw new Error("Invalid VAPID keys");
  const key=createPrivateKey({key:{kty:"EC",crv:"P-256",x:b64(pub.subarray(1,33)),y:b64(pub.subarray(33)),d:b64(priv)},format:"jwk"});
  const token=b64(Buffer.from(JSON.stringify({typ:"JWT",alg:"ES256"})))+"."+b64(Buffer.from(JSON.stringify({aud:new URL(endpoint).origin,exp:Math.floor(now/1000)+3600,sub:keys.subject})));
  const signature=sign("sha256",Buffer.from(token),{key,dsaEncoding:"ieee-p1363"});
  return "vapid t="+token+"."+b64(signature)+", k="+keys.publicKey;
}
export async function sendPush(sub: PushKeys, keys: Vapid, payload: string, priority: boolean) {
  if(!validPushKeys(sub)) return 410;
  const body=encryptPush(sub,payload);
  const res=await fetch(sub.endpoint,{method:"POST",redirect:"error",signal:AbortSignal.timeout(10000),
    headers:{Authorization:vapidAuthorization(sub.endpoint,keys),"Content-Encoding":"aes128gcm","Content-Type":"application/octet-stream",TTL:"300",Urgency:priority?"high":"normal"},
    body:new Uint8Array(body)});
  return res.status;
}
