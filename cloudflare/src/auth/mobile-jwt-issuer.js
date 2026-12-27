const JWT_ENCODER = new TextEncoder();
const jwtBase64Url = (value) => {
 const bytes = typeof value === "string" ? JWT_ENCODER.encode(value) : value;
 let binary = "";
 for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
 return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
};
export async function issueMobileAccessToken(env,userId,tenantId,sessionId,surface) {
 const owner = surface === "owner";
 const issuer = owner ? "oq-owner-auth" : "oq-user-auth";
 const audience = owner ? "oq-owner-apps" : "oq-user-apps";
 const privateText = owner ? env.OWNER_JWT_PRIVATE_JWK : env.USER_JWT_PRIVATE_JWK;
 const publicText = owner ? env.OWNER_JWT_PUBLIC_JWKS : env.USER_JWT_PUBLIC_JWKS;
 if (typeof privateText !== "string" || !privateText || typeof publicText !== "string" || !publicText) throw new Error("jwt_signer_unconfigured");
 let privateJwk, jwks;
 try { privateJwk = JSON.parse(privateText); jwks = JSON.parse(publicText); }
 catch { throw new Error("jwt_signer_configuration_invalid"); }
 if (!privateJwk || typeof privateJwk !== "object" || Array.isArray(privateJwk) ||
     privateJwk.kty !== "EC" || privateJwk.crv !== "P-256" ||
     typeof privateJwk.d !== "string" || !privateJwk.d ||
     typeof privateJwk.x !== "string" || typeof privateJwk.y !== "string" ||
     typeof privateJwk.kid !== "string" || !/^[A-Za-z0-9._-]{1,128}$/.test(privateJwk.kid) ||
     (privateJwk.alg && privateJwk.alg !== "ES256") ||
     (privateJwk.use && privateJwk.use !== "sig") ||
     (Array.isArray(privateJwk.key_ops) && !privateJwk.key_ops.includes("sign"))) throw new Error("jwt_signer_private_key_invalid");
 if (!jwks || typeof jwks !== "object" || Array.isArray(jwks) || !Array.isArray(jwks.keys) || jwks.keys.length < 1 || jwks.keys.length > 50) throw new Error("jwt_signer_public_jwks_invalid");
 const kids = jwks.keys.map((key) => key?.kid).filter((kid) => typeof kid === "string" && kid.length > 0);
 if (new Set(kids).size !== kids.length) throw new Error("jwt_signer_public_jwks_ambiguous");
 const matches = jwks.keys.filter((key) => key && key.kid === privateJwk.kid);
 if (matches.length !== 1) throw new Error("jwt_signer_public_key_missing_or_ambiguous");
 const publicJwk = matches[0];
 if (publicJwk.kty !== "EC" || publicJwk.crv !== "P-256" ||
     publicJwk.x !== privateJwk.x || publicJwk.y !== privateJwk.y ||
     (publicJwk.alg && publicJwk.alg !== "ES256") ||
     (publicJwk.use && publicJwk.use !== "sig") ||
     (Array.isArray(publicJwk.key_ops) && !publicJwk.key_ops.includes("verify")) ||
     publicJwk.d || publicJwk.p || publicJwk.q || publicJwk.dp || publicJwk.dq || publicJwk.qi || publicJwk.oth || publicJwk.k) throw new Error("jwt_signer_public_private_key_mismatch");
 let signingKey;
 try { signingKey = await crypto.subtle.importKey("jwk", privateJwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]); }
 catch { throw new Error("jwt_signer_private_key_import_failed"); }
 const now = Math.floor(Date.now() / 1000);
 const header = jwtBase64Url(JSON.stringify({ alg: "ES256", typ: "JWT", kid: privateJwk.kid }));
 const payload = jwtBase64Url(JSON.stringify({ iss: issuer, aud: audience, sub: userId, tenant_id: tenantId, sid: sessionId, iat: now, exp: now + 900 }));
 const signingInput = header + "." + payload;
 let signature;
 try { signature = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, signingKey, JWT_ENCODER.encode(signingInput))); }
 catch { throw new Error("jwt_signing_failed"); }
 return { accessToken: signingInput + "." + jwtBase64Url(signature), issuer, audience, subject: userId, expiresAt: new Date((now + 900) * 1000).toISOString() };
}
