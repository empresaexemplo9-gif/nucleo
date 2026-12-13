/**
 * Criptografia do endpoint de WhatsApp Flows (padrão da Meta).
 * A Meta cifra uma chave AES-128 com a nossa chave pública RSA (OAEP/SHA-256) e os dados com AES-128-GCM.
 * A resposta volta cifrada com a mesma chave AES e o vetor de inicialização com os bits invertidos.
 * Sem dependência de banco: testável em `npm test`.
 */
import { constants, createCipheriv, createDecipheriv, generateKeyPairSync, privateDecrypt } from "crypto";

export type FlowEnvelope = { encrypted_aes_key?: string; encrypted_flow_data?: string; initial_vector?: string };

export class FlowDecryptError extends Error {}

export function generateFlowKeyPair() {
  const { publicKey, privateKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });
  return { publicKey, privateKey };
}

export function decryptFlowRequest(body: FlowEnvelope, privateKeyPem: string) {
  if (!body.encrypted_aes_key || !body.encrypted_flow_data || !body.initial_vector) throw new FlowDecryptError("Envelope incompleto");
  let aesKey: Buffer;
  try {
    aesKey = privateDecrypt({ key: privateKeyPem, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" }, Buffer.from(body.encrypted_aes_key, "base64"));
  } catch {
    // chave pública desatualizada na Meta: a resposta 421 faz a Meta buscar a chave de novo
    throw new FlowDecryptError("Não foi possível abrir a chave AES");
  }
  const iv = Buffer.from(body.initial_vector, "base64");
  const data = Buffer.from(body.encrypted_flow_data, "base64");
  const tag = data.subarray(-16);
  const decipher = createDecipheriv("aes-128-gcm", aesKey, iv);
  decipher.setAuthTag(tag);
  try {
    const json = Buffer.concat([decipher.update(data.subarray(0, -16)), decipher.final()]).toString("utf8");
    return { payload: JSON.parse(json) as Record<string, unknown>, aesKey, iv };
  } catch {
    throw new FlowDecryptError("Dados do Flow inválidos");
  }
}

export function encryptFlowResponse(response: unknown, aesKey: Buffer, iv: Buffer) {
  const flipped = Buffer.from(iv.map((b) => ~b & 0xff));
  const cipher = createCipheriv("aes-128-gcm", aesKey, flipped);
  return Buffer.concat([cipher.update(JSON.stringify(response), "utf8"), cipher.final(), cipher.getAuthTag()]).toString("base64");
}
