const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

// Prevent overlapping file operations for the same applicant

const locks = new Map();

async function withLock(userId, operation) {

    const previous = locks.get(userId) || Promise.resolve();

    const task = previous
        .catch(() => {})
        .then(operation);

    locks.set(userId, task);

    try {

        return await task;

    } finally {

        if (locks.get(userId) === task) {
            locks.delete(userId);
        }

    }
}

// Generate private storage paths

function getPaths(uploadDir, userId) {

    if (!Number.isSafeInteger(userId) || userId < 1) {
        throw new Error('Invalid user identifier');
    }

    const directory = path.join(
        uploadDir,
        String(userId)
    );

    return {

        directory,

        metadata: path.join(directory, 'current.json'),

        legacy: path.join(
            uploadDir,
            `resume-${userId}.pdf`
        )

    };

}

// Identify the current resume

async function getCurrentPath(paths) {

    try {

        const data = JSON.parse(
            await fs.readFile(paths.metadata, 'utf8')
        );

        const uuidPattern =
            /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.pdf$/i;

        if (
            typeof data.filename !== 'string' ||
            !uuidPattern.test(data.filename)
        ) {
            throw new Error('Invalid resume metadata');
        }

        return path.join(
            paths.directory,
            data.filename
        );

    } catch (error) {

        if (error.code === 'ENOENT') {

            // Preserve compatibility with existing resumes

            return paths.legacy;

        }

        throw error;

    }

}

// Save or replace the current resume

async function saveResume(uploadDir, userId, buffer) {

    return withLock(userId, async () => {

        const paths = getPaths(uploadDir, userId);

        await fs.mkdir(paths.directory, {
            recursive: true,
            mode: 0o700
        });

        const previousPath = await getCurrentPath(paths);

        const filename = `${crypto.randomUUID()}.pdf`;

        const newPath = path.join(
            paths.directory,
            filename
        );

        const tempMetadata = path.join(
            paths.directory,
            `${crypto.randomUUID()}.tmp`
        );

        try {

            // Save the new UUID-named PDF

            await fs.writeFile(newPath, buffer, {

                flag: 'wx',
                mode: 0o600

            });

            // Create owner-to-document metadata

            await fs.writeFile(
                tempMetadata,

                JSON.stringify({ filename }),

                {
                    flag: 'wx',
                    mode: 0o600
                }
            );

            // Update metadata after the new PDF is saved

            await fs.rename(
                tempMetadata,
                paths.metadata
            );

        } catch (error) {

            await fs.unlink(newPath).catch(() => {});

            await fs.unlink(tempMetadata).catch(() => {});

            throw error;

        }

        // Remove the previous resume

        try {

            await fs.unlink(previousPath);

        } catch (error) {

            if (error.code !== 'ENOENT') {

                console.error(
                    'Previous resume cleanup failed:',
                    error.code
                );

            }

        }

    });

}

// Retrieve resume information

async function getResumeInfo(uploadDir, userId) {

    return withLock(userId, async () => {

        const paths = getPaths(uploadDir, userId);

        const filePath = await getCurrentPath(paths);

        return fs.stat(filePath);

    });

}

// Read the current resume

async function readResume(uploadDir, userId) {

    return withLock(userId, async () => {

        const paths = getPaths(uploadDir, userId);

        const filePath = await getCurrentPath(paths);

        return fs.readFile(filePath);

    });

}

// Delete the applicant's resume and metadata

async function deleteResume(uploadDir, userId) {

    return withLock(userId, async () => {

        const paths = getPaths(uploadDir, userId);

        const filePath = await getCurrentPath(paths);

        // Confirm that the current resume exists

        await fs.stat(filePath);

        // Remove an older legacy resume, if present

        await fs.rm(paths.legacy, {
            force: true
        });

        // Remove the applicant's private storage directory

        await fs.rm(paths.directory, {
            recursive: true,
            force: true
        });

    });

}

module.exports = {

    saveResume,
    getResumeInfo,
    readResume,
    deleteResume

};