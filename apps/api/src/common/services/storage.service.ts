import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { v2 as cloudinary } from 'cloudinary';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { randomToken } from '../utils/helpers';

export interface UploadResult {
  url: string;
  key: string;
  provider: 's3' | 'cloudinary' | 'local';
  size: number;
  contentType: string;
}

export const ALLOWED_UPLOAD_FOLDERS = ['models', 'images', 'documents'] as const;
export type UploadFolder = (typeof ALLOWED_UPLOAD_FOLDERS)[number];

/**
 * Media storage for 3D models (GLB/glTF), product imagery and documents.
 * Priority: AWS S3 → Cloudinary → local `/uploads` (development fallback).
 */
@Injectable()
export class StorageService {
  private readonly logger = new Logger('StorageService');
  private readonly s3: S3Client | null = null;
  private readonly bucket: string;
  private readonly region: string;
  private readonly endpoint?: string;
  private readonly useCloudinary: boolean;

  constructor(private readonly config: ConfigService) {
    this.bucket = this.config.get<string>('AWS_S3_BUCKET') || '';
    this.region = this.config.get<string>('AWS_REGION') || 'eu-west-1';
    this.endpoint = this.config.get<string>('AWS_ENDPOINT_URL') || undefined;
    const accessKeyId = this.config.get<string>('AWS_ACCESS_KEY_ID');
    const secretAccessKey = this.config.get<string>('AWS_SECRET_ACCESS_KEY');
    if (this.bucket && accessKeyId && secretAccessKey) {
      this.s3 = new S3Client({
        region: this.region,
        endpoint: this.endpoint,
        forcePathStyle: Boolean(this.endpoint),
        credentials: { accessKeyId, secretAccessKey },
      });
    }
    const cloudinaryUrl = this.config.get<string>('CLOUDINARY_URL');
    this.useCloudinary = Boolean(cloudinaryUrl);
    if (cloudinaryUrl) cloudinary.config({ cloudinary_url: cloudinaryUrl });
  }

  private safeName(originalName: string): string {
    const base = path.basename(originalName).replace(/[^a-zA-Z0-9._-]/g, '-').slice(-90) || 'asset';
    return `${Date.now()}-${randomToken(4)}-${base}`;
  }

  private contentTypeFor(filename: string, provided?: string): string {
    const ext = path.extname(filename).toLowerCase();
    const map: Record<string, string> = {
      '.glb': 'model/gltf-binary',
      '.gltf': 'model/gltf+json',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.webp': 'image/webp',
      '.avif': 'image/avif',
      '.svg': 'image/svg+xml',
      '.pdf': 'application/pdf',
      '.ktx2': 'image/ktx2',
      '.hdr': 'image/vnd.radiance',
    };
    return map[ext] || provided || 'application/octet-stream';
  }

  async upload(file: Express.Multer.File, folder: UploadFolder = 'images'): Promise<UploadResult> {
    if (!ALLOWED_UPLOAD_FOLDERS.includes(folder)) folder = 'images';
    const filename = this.safeName(file.originalname);
    const contentType = this.contentTypeFor(filename, file.mimetype);
    const key = `${folder}/${filename}`;

    if (this.s3) {
      await this.s3.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: `atelier-zero/${key}`,
          Body: file.buffer,
          ContentType: contentType,
          CacheControl: 'public, max-age=31536000, immutable',
        }),
      );
      const url = this.endpoint
        ? `${this.endpoint.replace(/\/$/, '')}/${this.bucket}/atelier-zero/${key}`
        : `https://${this.bucket}.s3.${this.region}.amazonaws.com/atelier-zero/${key}`;
      return { url, key: `atelier-zero/${key}`, provider: 's3', size: file.size, contentType };
    }

    if (this.useCloudinary) {
      const result = await new Promise<{ secure_url: string; public_id: string }>((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          { folder: `atelier-zero/${folder}`, resource_type: 'auto', public_id: filename.replace(/\.[^.]+$/, '') },
          (error, uploaded) => {
            if (error || !uploaded) reject(error || new Error('Cloudinary upload failed'));
            else resolve({ secure_url: uploaded.secure_url, public_id: uploaded.public_id });
          },
        );
        stream.end(file.buffer);
      });
      return { url: result.secure_url, key: result.public_id, provider: 'cloudinary', size: file.size, contentType };
    }

    const root = path.join(process.cwd(), 'uploads', folder);
    await fs.mkdir(root, { recursive: true });
    await fs.writeFile(path.join(root, filename), file.buffer);
    this.logger.log(`Stored ${key} in local uploads (${file.size} bytes)`);
    return { url: `/uploads/${key}`, key, provider: 'local', size: file.size, contentType };
  }
}
