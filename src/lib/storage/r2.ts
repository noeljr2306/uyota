import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { nanoid } from "nanoid";

function getR2Client() {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;

  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error(
      "Cloudflare R2 credentials are missing in environment variables."
    );
  }

  return new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
  });
}

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/quicktime",
]);

export async function createProofUploadUrl(params: {
  orderId: string;
  contentType: string;
  fileExtension: string;
}) {
  if (!ALLOWED_MIME_TYPES.has(params.contentType)) {
    throw new Error(
      "Unsupported file type. Upload JPG, PNG, WebP, or MP4/MOV."
    );
  }

  const bucket = process.env.R2_BUCKET_NAME;
  const publicBaseUrl = process.env.NEXT_PUBLIC_R2_PUBLIC_URL;
  if (!bucket || !publicBaseUrl) {
    throw new Error(
      "R2_BUCKET_NAME or NEXT_PUBLIC_R2_PUBLIC_URL is not configured."
    );
  }

  const sanitizedExt = params.fileExtension
    .replace(/[^a-zA-Z0-9]/g, "")
    .toLowerCase();
  const objectKey = `orders/${params.orderId}/${Date.now()}-${nanoid(6)}.${sanitizedExt}`;

  const client = getR2Client();
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: objectKey,
    ContentType: params.contentType,
  });

  const uploadUrl = await getSignedUrl(client, command, { expiresIn: 300 }); // 5-minute window
  const publicUrl = `${publicBaseUrl.replace(/\/$/, "")}/${objectKey}`;

  return { uploadUrl, publicUrl, objectKey };
}
