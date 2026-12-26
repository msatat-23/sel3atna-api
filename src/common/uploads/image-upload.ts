import { BadRequestException } from '@nestjs/common';
import type { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';
import { randomUUID } from 'crypto';
import { mkdirSync } from 'fs';
import { unlink } from 'fs/promises';
import { diskStorage } from 'multer';
import { join } from 'path';

export const UPLOADS_DIR = join(process.cwd(), 'uploads');

const EXTENSIONS: Record<string, string> = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
};

const MAX_SIZE = 2 * 1024 * 1024;

export const imageUpload = (folder: 'shops' | 'suppliers' | 'products'):
    MulterOptions => ({

        storage: diskStorage({
            destination: (_req, _file, cb) => cb(null, join(UPLOADS_DIR, folder)),
            filename: (_req, file, cb) =>
                cb(null, `${randomUUID()}${EXTENSIONS[file.mimetype]}`),
        }),

        fileFilter: (_req, file, cb) => {
            if (!(file.mimetype in EXTENSIONS)) {
                return cb(new BadRequestException('Only jpeg, png or webp images are allowed'), false);
            }
            cb(null, true);
        },

        limits: { fileSize: MAX_SIZE, files: 1 },

    });

export const deleteImage = async (imagePath: string | null) => {

    if (!imagePath) return;

    await unlink(join(UPLOADS_DIR, imagePath)).catch(() => { });

};

export const createUploadDirs = () => {
    for (const folder of ['shops', 'suppliers', 'products']) {
        mkdirSync(join(UPLOADS_DIR, folder), { recursive: true });
    }
};