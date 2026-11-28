import "server-only";
import {
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

const endpoint = process.env.B2_ENDPOINT;
const bucket = process.env.B2_BUCKET;
const keyId = process.env.B2_KEY_ID;
const appKey = process.env.B2_APP_KEY;
const publicBase = process.env.NEXT_PUBLIC_B2_URL;

/**
 * Backblaze B2 est activé uniquement si les 4 variables serveur sont présentes.
 * En local (dev), on continue d'écrire dans public/uploads : rien ne change.
 */
export const b2Enabled = Boolean(endpoint && bucket && keyId && appKey);

/** Région déduite de l'endpoint S3 (ex. s3.us-west-004.backblazeb2.com → us-west-004). */
function regionFromEndpoint(value: string): string {
  const match = /s3\.([a-z0-9-]+)\.backblazeb2\.com/i.exec(value);
  return match?.[1] ?? "us-west-004";
}

let client: S3Client | undefined;

function getClient(): S3Client {
  if (!b2Enabled) {
    throw new Error("Backblaze B2 n'est pas configuré");
  }
  client ??= new S3Client({
    endpoint,
    region: process.env.B2_REGION || regionFromEndpoint(endpoint as string),
    credentials: {
      accessKeyId: keyId as string,
      secretAccessKey: appKey as string,
    },
    forcePathStyle: true,
  });
  return client;
}

export async function putObject(
  key: string,
  body: Buffer,
  contentType: string
): Promise<void> {
  await getClient().send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable",
    })
  );
}

export async function deleteObject(key: string): Promise<void> {
  await getClient().send(
    new DeleteObjectCommand({ Bucket: bucket, Key: key })
  );
}

/** URL publique de lecture d'un fichier B2 (null si l'URL publique n'est pas définie). */
export function publicUrl(key: string): string | null {
  if (!publicBase) return null;
  return `${publicBase.replace(/\/+$/, "")}/${key}`;
}
