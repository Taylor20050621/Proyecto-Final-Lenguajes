package com.playtesting.platform.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;

class FileStorageServiceTest {

    private static final long MAX_PROTOTYPE_SIZE = 4L * 1024 * 1024 * 1024;
    private static final long MAX_COVER_SIZE = 10L * 1024 * 1024;

    @TempDir
    Path storageDirectory;

    @Test
    void acceptsOnlyListedPrototypeSuffixes() {
        FileStorageService storage = new FileStorageService(storageDirectory.toString());
        MockMultipartFile valid = new MockMultipartFile("file", "game.exe", "application/octet-stream", new byte[] {1});
        MockMultipartFile invalid = new MockMultipartFile(
                "file", "game.exe;unexpected", "application/octet-stream", new byte[] {1});

        assertEquals("EXE", storage.getFileExtension(storage.store(valid)));
        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(
                ResponseStatusException.class, () -> storage.store(invalid)).getStatusCode());
    }

    @Test
    void enforcesPrototypeSizeBoundaries() {
        FileStorageService storage = new FileStorageService(storageDirectory.toString());
        MockMultipartFile exactlyAtLimit = withReportedSize("game.zip", MAX_PROTOTYPE_SIZE);
        MockMultipartFile overLimit = withReportedSize("game.zip", MAX_PROTOTYPE_SIZE + 1);
        MockMultipartFile empty = new MockMultipartFile("file", "game.zip", "application/zip", new byte[0]);

        storage.store(exactlyAtLimit);
        assertEquals(HttpStatus.PAYLOAD_TOO_LARGE, assertThrows(
                ResponseStatusException.class, () -> storage.store(overLimit)).getStatusCode());
        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(
                ResponseStatusException.class, () -> storage.store(empty)).getStatusCode());
    }

    @Test
    void enforcesCoverExtensionsAndSize() {
        FileStorageService storage = new FileStorageService(storageDirectory.toString());
        MockMultipartFile validCover =
                withReportedCoverSize("cover.webp", MAX_COVER_SIZE);
        MockMultipartFile validJpeg =
                new MockMultipartFile("coverImage", "cover.jpeg", "image/jpeg", new byte[] {1});
        MockMultipartFile oversizedCover =
                withReportedCoverSize("cover.png", MAX_COVER_SIZE + 1);
        MockMultipartFile emptyCover =
                new MockMultipartFile("coverImage", "cover.png", "image/png", new byte[0]);
        MockMultipartFile unsupportedCover =
                new MockMultipartFile("coverImage", "cover.gif", "image/gif", new byte[] {1});

        storage.storeCoverImage(validCover);
        storage.storeCoverImage(validJpeg);
        assertEquals(HttpStatus.PAYLOAD_TOO_LARGE, assertThrows(
                ResponseStatusException.class, () -> storage.storeCoverImage(oversizedCover)).getStatusCode());
        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(
                ResponseStatusException.class, () -> storage.storeCoverImage(emptyCover)).getStatusCode());
        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(
                ResponseStatusException.class, () -> storage.storeCoverImage(unsupportedCover)).getStatusCode());
    }

    private MockMultipartFile withReportedSize(String filename, long size) {
        return new MockMultipartFile("file", filename, "application/zip", new byte[] {1}) {
            @Override
            public long getSize() {
                return size;
            }
        };
    }

    private MockMultipartFile withReportedCoverSize(String filename, long size) {
        String contentType = filename.endsWith(".webp") ? "image/webp" : "image/png";
        return new MockMultipartFile("coverImage", filename, contentType, new byte[] {1}) {
            @Override
            public long getSize() {
                return size;
            }
        };
    }
}
