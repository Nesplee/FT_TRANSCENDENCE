import { NextFunction, Request, Response } from 'express'
import multer from 'multer'

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
})

export function avatarUpload(req: Request, res: Response, next: NextFunction) {
    upload.single('avatar')(req, res, (err) => {
        if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE')
            return res.status(413).json({ error: 'File too large' })
        if (err)
            return res.status(400).json({ error: 'Upload failed' })
        next()
    })
}
